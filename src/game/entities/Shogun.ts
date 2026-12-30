import type Phaser from "phaser"
import { ASSETS } from "../constants"
import {
  BossBrain,
  bossPhase,
  type BossMove,
  type BossPause,
} from "../logic/BossBrain"
import { StateMachine } from "../logic/StateMachine"
import type { Box } from "../logic/strikeArea"
import { bossTuning as tuning } from "../tuning"
import { Enemy, type EnemyState, type EnemyTarget } from "./Enemy"

/**
 * Чаще всего совпадают с тегами анимаций shogun.json. Замахи (…Windup) показывают ещё и теги
 * …Charge, огни — highWindup, high, lowWindup и low, fade и appear — vanish, а в seek и aim сёгуна
 * на арене нет: видна только метка
 */
type ShogunAction =
  | "sit"
  | "wake"
  | "walk"
  | "sweepWindup"
  | "sweep"
  | "slamWindup"
  | "slam"
  | "stuck"
  | "recover"
  | "fireWindup"
  | "fire"
  | "guard"
  | "fade"
  | "appear"
  | "vanish"
  | "seek"
  | "aim"
  | "plunge"
  | "land"

/** Хитбокс в кадре 176×128 — фигура без меча и рогов шлема: её можно перепрыгнуть */
const BODY = { width: 34, height: 58, offsetX: 71, offsetY: 70 }

/** Скорость, на которую нарисован шаг: стопа уходит назад на 4,5 px за кадр в 110 мс */
const WALK_ANIMATION_SPEED = 41

/** Где ранит меч: bottom и height — от земли, back — насколько достаёт за спину, px */
interface Blow {
  bottom: number
  height: number
  back: number
  reach: () => number
}
/** Взмах проходит над присевшим героем (22 px), удар сверху и падение накрывают всё до земли */
const BLOWS = {
  sweep: { bottom: 26, height: 20, back: 0, reach: () => tuning.sweepReach },
  slam: { bottom: 0, height: 62, back: 0, reach: () => tuning.slamReach },
  land: {
    bottom: 0,
    height: 62,
    get back() {
      return tuning.landReach
    },
    reach: () => tuning.landReach,
  },
} satisfies Record<string, Blow>

/** Где клинок врезается в землю, px от сёгуна: оттуда бежит волна */
const IMPACT = { slam: 58, land: 18 }

/**
 * Высоты, на которых летят огни, px над землёй: high задевает стоящего и проходит над присевшим,
 * low достаёт обоих. hand — ладонь, из которой огонь вылетает
 */
const LANES = {
  high: { height: 33, hand: { x: 38, y: -42 } },
  low: { height: 9, hand: { x: 37, y: -20 } },
}
type Lane = keyof typeof LANES
/** Как часто следующий огонь летит на другой высоте */
const LANE_CHANGE = 0.7

/** Падает с такой высоты и с такой скоростью, px и px/с */
const PLUNGE = { height: 260, speed: 1100 }
/** Ближе к краю арены не падает и не появляется: сёгуну нужно место */
const EDGE_MARGIN = 30

/** Мигает, пока его не ранить */
const BLINK_MS = 70

/** Что нужно сёгуну от боя */
export interface ShogunWorld {
  /** Призрачный огонь из точки x, y; direction: 1 — вправо, −1 — влево, laneY — высота полёта */
  castFire: (x: number, y: number, direction: number, laneY: number) => void
  /** Волна огня по земле от точки x */
  sendWave: (x: number, direction: number) => void
  /** Поднять щит. Кончившись, он вызовет dropShield */
  raiseShield: () => void
  /** Удар отскочил от неуязвимого сёгуна */
  blocked: () => void
}

/**
 * Босс — Сёгун Кровавой Луны. До боя стоит на колене: пустые доспехи. Проснувшись (wake), подходит
 * к герою и бьёт мечом, а издали колдует. Начатый приём доводит до конца: ударом его не сбить.
 * Потеряв сердце, может исчезнуть, появиться поодаль (fade, appear) и сразу пустить огни. Каждая
 * новая фаза начинается так же, только вместо огней — щит (guard): пока он горит, сёгун неуязвим,
 * а когда гаснет — не защищается (hurt)
 */
export class Shogun extends Enemy {
  private readonly world: ShogunWorld
  private readonly brain = new BossBrain()
  /** Метка на земле: сюда он упадёт с неба */
  private readonly mark: Phaser.GameObjects.Sprite
  /** Земля арены: пол на ней ровный */
  private readonly groundY: number
  private phaseNumber = 1
  /** Фаза только что началась: появившись поодаль, поднимет щит */
  private newPhase = false
  private target: EnemyTarget | null = null
  /** Сколько мс ещё длится состояние, у которого есть время */
  private wait = 0
  /** Сколько мс ещё ранит клинок и куда он достаёт */
  private hitLeft = 0
  private blow: Blow = BLOWS.sweep
  /** Сколько огней ещё выпустит и на какой высоте следующий */
  private shots = 0
  private lane: Lane = "high"
  /** Упал с неба, и герой может оказаться внутри: пока он не вышел, сквозь сёгуна можно пройти */
  private passable = false

  protected readonly fsm = new StateMachine<ShogunAction | EnemyState>(
    {
      ...this.commonStates<ShogunAction>(),
      sit: { enter: () => this.play({ key: "sit", repeat: -1 }) },
      wake: {
        enter: () => this.play("wake"),
        update: () => this.finished("idle"),
      },
      idle: {
        enter: (from) => {
          // Приём закончен: пауза. Шаг паузу не прерывает
          if (from !== "walk") this.brain.rest(this.rest)
          this.play({ key: "idle", repeat: -1 })
        },
      },
      walk: {
        // Темп шагов — под скорость, иначе стопы скользят по земле
        enter: () =>
          this.play({
            key: "walk",
            repeat: -1,
            timeScale: tuning.walkSpeed / WALK_ANIMATION_SPEED,
          }),
        exit: () => {
          this.anims.timeScale = 1
        },
      },

      sweepWindup: {
        enter: () => this.windUp("sweep", tuning.sweepWindUpMs),
        exit: () => this.chain(),
        update: () => this.waited("sweep"),
      },
      sweep: {
        enter: () => {
          this.play("sweep")
          this.strike(BLOWS.sweep)
        },
        update: () => this.finished("recover"),
      },

      slamWindup: {
        enter: () => this.windUp("slam", tuning.slamWindUpMs),
        exit: () => this.chain(),
        update: () => this.waited("slam"),
      },
      slam: {
        enter: () => {
          this.play("slam")
          this.strike(BLOWS.slam)
        },
        update: () => this.finished("stuck"),
      },
      // Клинок врезался в землю и застрял
      stuck: {
        enter: () => {
          this.playThen("impact", "stuck")
          this.wait = tuning.stuckMs
          this.shakeGround()
          this.world.sendWave(this.x + IMPACT.slam * this.facing, this.facing)
        },
        exit: () => this.chain(),
        update: () => this.waited("recover"),
      },
      recover: {
        enter: () => this.play("recover"),
        update: () => this.finished("idle"),
      },

      // Огни по одному: по руке видно, высоко или низко полетит следующий
      fireWindup: {
        enter: (from) => {
          if (from === "fire") {
            this.wait = tuning.fireNextMs
            if (Math.random() < LANE_CHANGE)
              this.lane = this.lane === "high" ? "low" : "high"
          } else {
            this.wait = tuning.fireWindUpMs
            this.shots = this.phase
            this.lane = Math.random() < 0.5 ? "high" : "low"
          }
          if (this.target) this.faceTowards(this.target.x)
          this.play(`${this.lane}Windup`)
        },
        update: () => this.waited("fire"),
      },
      fire: {
        enter: () => {
          const { height, hand } = LANES[this.lane]
          this.shots -= 1
          this.play(this.lane)
          this.world.castFire(
            this.x + hand.x * this.facing,
            this.groundY + hand.y,
            this.facing,
            this.groundY - height,
          )
        },
        update: () => this.finished(this.shots > 0 ? "fireWindup" : "idle"),
      },

      // Щит держит бой (BossFight), он же вызовет dropShield
      guard: {
        enter: () => {
          this.newPhase = false
          this.play({ key: "guard", repeat: -1 })
          this.world.raiseShield()
        },
      },

      // Призрачный шаг: тает в огне и собирается из него поодаль от героя
      fade: {
        enter: () => {
          this.hitLeft = 0
          this.disableBody()
          this.play("vanish")
        },
        update: () => this.finished("appear"),
      },
      appear: {
        enter: () => {
          this.enableBody(true, this.retreatX(), this.groundY, true, true)
          if (this.target) this.faceTowards(this.target.x)
          this.playReverse("vanish")
        },
        update: () => this.finished(this.newPhase ? "guard" : "fireWindup"),
      },

      // Сгорает в призрачном огне и падает с неба туда, где замерла метка
      vanish: {
        enter: () => {
          this.disableBody()
          this.play("vanish")
        },
        update: () => this.finished("seek"),
      },
      seek: {
        enter: () => {
          this.setVisible(false)
          this.wait = tuning.seekMs
          this.mark
            .setPosition(this.landingX(), this.groundY)
            .setVisible(true)
            .play({ key: "mark", repeat: -1 })
        },
        update: () => {
          this.mark.x = this.landingX()
          return this.waited("aim")
        },
      },
      aim: {
        enter: () => {
          this.wait = tuning.aimMs
          this.mark.play({ key: "lock", repeat: -1 })
        },
        update: () => this.waited("plunge"),
      },
      plunge: {
        enter: () => {
          this.setPosition(this.mark.x, this.groundY - PLUNGE.height)
            .setVisible(true)
            .play({ key: "plunge", repeat: -1 })
        },
        update: (dt) => {
          this.y += PLUNGE.speed * dt
          if (this.y >= this.groundY) return "land"
        },
      },
      land: {
        enter: () => {
          this.mark.setVisible(false)
          this.passable = true
          this.enableBody(true, this.mark.x, this.groundY, true, true)
          this.play("land")
          this.wait = tuning.landMs
          this.strike(BLOWS.land)
          this.shakeGround()
          for (const direction of [-1, 1])
            this.world.sendWave(this.x + IMPACT.land * direction, direction)
        },
        update: () => this.waited("recover"),
      },
    },
    "sit",
  )

  constructor(scene: Phaser.Scene, x: number, y: number, world: ShogunWorld) {
    super(scene, x, y, ASSETS.shogun, BODY, {
      maxHealth: tuning.maxHealth,
      // Удар его не оглушает, а героя на арене он видит всегда
      hitStunMs: 0,
      sightRangeX: Infinity,
      sightRangeY: Infinity,
    })
    this.world = world
    this.groundY = y
    this.mark = scene.add.sprite(x, y, ASSETS.ghostMark).setOrigin(0.5, 1)
    this.mark.anims.createFromAseprite(ASSETS.ghostMark)
    this.mark.setVisible(false)
  }

  get currentHealth(): number {
    return this.health.current
  }

  /** Для dev-панели */
  get currentState(): string {
    return this.fsm.state
  }

  get phase(): number {
    return this.phaseNumber
  }

  get solid(): boolean {
    return !this.passable
  }

  get guarded(): boolean {
    const { state } = this.fsm
    return state === "sit" || state === "wake" || state === "guard"
  }

  get strikeArea(): Box | null {
    if (this.hitLeft <= 0) return null
    const { bottom, height, back, reach } = this.blow
    const [ahead, behind] = [reach(), back]
    return {
      left: this.x - (this.facing > 0 ? behind : ahead),
      right: this.x + (this.facing > 0 ? ahead : behind),
      top: this.groundY - bottom - height,
      bottom: this.groundY - bottom,
    }
  }

  spendStrike(): void {
    this.hitLeft = 0
  }

  /** Герой вошёл на арену */
  wake(): void {
    this.fsm.transition("wake")
  }

  /** Щит погас: сёгун на колене и какое-то время не защищается */
  dropShield(): void {
    if (this.fsm.state === "guard") this.stun(tuning.shieldDownMs)
  }

  /** Герой вышел из-под упавшего с неба сёгуна: теперь сквозь него не пройти */
  becomeSolid(): void {
    this.passable = false
  }

  /** Удар ранит, но не сбивает и не разворачивает. Дошёл до порога — начинается новая фаза */
  hurt(): boolean {
    if (this.guarded) {
      this.world.blocked()
      return false
    }
    if (!this.health.hit(tuning.invulnerableMs)) return false
    this.hitFlash.start()
    if (this.dead) {
      this.die()
      return true
    }
    const phase = bossPhase(this.health.current, [
      tuning.shieldAt1,
      tuning.shieldAt2,
    ])
    if (phase > this.phaseNumber) {
      this.phaseNumber = phase
      this.newPhase = true
      // Когда щит погаснет, сразу покажет приём, которого в первой фазе не было
      this.brain.plan("plunge")
      this.fsm.transition("fade")
    } else this.brain.wounded(tuning.stepChance)
    return true
  }

  protected die(): void {
    super.die()
    this.setAlpha(1)
  }

  protected act(delta: number, target: EnemyTarget | null): void {
    this.target = target
    this.wait -= delta
    this.hitLeft -= delta
    this.health.update(delta)
    this.setAlpha(this.blinking ? 0.55 : 1)

    const { state } = this.fsm
    if (state !== "idle" && state !== "walk") {
      this.setVelocityX(0)
      return
    }
    const distance = target ? Math.abs(target.x - this.x) : 0
    const near = distance <= tuning.strikeDistance
    if (target) {
      this.faceTowards(target.x)
      const move = this.brain.update(delta, { near, phase: this.phase })
      if (move) {
        this.setVelocityX(0)
        this.fsm.transition(FIRST_STATE[move])
        return
      }
    }
    const walks = target !== null && !near
    this.setVelocityX(walks ? this.facing * tuning.walkSpeed : 0)
    const next = walks ? "walk" : "idle"
    if (next !== state) this.fsm.transition(next)
  }

  /** Пауза между приёмами: с каждой фазой короче */
  private get rest(): BossPause {
    const shrink = tuning.restShrink ** (this.phase - 1)
    return { near: tuning.restNearMs * shrink, far: tuning.restMs * shrink }
  }

  private get blinking(): boolean {
    const left = this.health.invulnerableMs
    return left > 0 && Math.floor(left / BLINK_MS) % 2 === 1
  }

  /** Замах: пока длится, на клинке горит огонь */
  private windUp(blow: "sweep" | "slam", ms: number): void {
    this.wait = ms
    this.playThen(`${blow}Windup`, `${blow}Charge`)
  }

  /**
   * Проиграть first, а потом loop — по кругу. Продолжение Phaser помнит, даже если first прервали,
   * и включил бы его после любой другой анимации: на выходе из состояния его сбрасывает chain()
   */
  private playThen(first: string, loop: string): void {
    this.play(first).chain({ key: loop, repeat: -1 })
  }

  /** Клинок начинает ранить */
  private strike(blow: Blow): void {
    this.blow = blow
    this.hitLeft = tuning.hitMs
  }

  /** Следующее состояние, когда время этого вышло */
  private waited<S>(next: S): S | undefined {
    return this.wait <= 0 ? next : undefined
  }

  /** Следующее состояние, когда анимация доиграла */
  private finished<S>(next: S): S | undefined {
    return this.anims.isPlaying ? undefined : next
  }

  /** Куда упасть: на героя */
  private landingX(): number {
    return this.awayFromEdge(this.target?.x ?? this.mark.x)
  }

  /** Где появиться: на расстоянии stepDistance от героя, с той стороны, где больше места */
  private retreatX(): number {
    const { left, right } = this.scene.physics.world.bounds
    const hero = this.target?.x ?? this.x
    const side = hero - left > right - hero ? -1 : 1
    return this.awayFromEdge(hero + side * tuning.stepDistance)
  }

  /** Ближайшее к x место, где сёгуну не тесно */
  private awayFromEdge(x: number): number {
    const { left, right } = this.scene.physics.world.bounds
    const margin = EDGE_MARGIN
    return Math.round(Math.max(left + margin, Math.min(right - margin, x)))
  }

  private shakeGround(): void {
    this.scene.cameras.main.shake(140, 0.005)
  }
}

/** С какого состояния начинается каждый приём */
const FIRST_STATE: Record<BossMove, ShogunAction> = {
  sweep: "sweepWindup",
  slam: "slamWindup",
  fires: "fireWindup",
  plunge: "vanish",
  step: "fade",
}
