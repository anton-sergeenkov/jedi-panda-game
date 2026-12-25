import Phaser from "phaser"
import { ASSETS } from "../constants"
import { Health } from "../logic/Health"
import { JumpAssist } from "../logic/JumpAssist"
import { approach, slideDirection } from "../logic/movement"
import { ShurikenThrow } from "../logic/ShurikenThrow"
import { StateMachine } from "../logic/StateMachine"
import { strikeArea, type Box } from "../logic/strikeArea"
import { Supply } from "../logic/Supply"
import { SwordStrike } from "../logic/SwordStrike"
import type { InputActions } from "../systems/InputActions"
import {
  healthTuning,
  playerTuning as tuning,
  shurikenTuning,
  swordTuning,
} from "../tuning"
import { HitFlash } from "./HitFlash"
import { ShieldAura } from "./ShieldAura"

/**
 * Совпадают с тегами анимаций в hero.json. У jump и fall есть ещё runJump и runFall —
 * то же самое в прыжке с разбега. У attack тегов шесть, у throw — четыре, см. showStrike
 * и showThrow
 */
export type PlayerState =
  "idle" | "run" | "jump" | "fall" | "attack" | "throw" | "hurt"

/**
 * Хитбокс уже спрайта 96×64 и стоит по центру кадра: наплечники и меч не цепляются
 * за края платформ, а при развороте влево хитбокс остаётся на месте. По высоте — от глаз
 * до стоп
 */
const BODY = { width: 14, height: 34, offsetX: 41, offsetY: 30 }

/** Точка привязки — середина фигуры, 24 px над стопами. Выше в кадре — запас под взмах меча */
const ORIGIN = { x: 0.5, y: 40 / 64 }

/** Скорость, на которую нарисован бег: стопа уходит назад на 7 px за кадр в 45 мс */
const RUN_ANIMATION_SPEED = 156

/** Сколько кадров удара приходится на каждую его фазу (CUTS в tools/art/hero.mjs) */
const STRIKE_FRAMES = { windUp: 2, hit: 2, recover: 3 }
/** Быстрее этого вперёд, px/с, герой бьёт и бросает на бегу, медленнее — с места, выпадом */
const RUN_ATTACK_SPEED = 60
/** Насколько высоко от стоп достаёт клинок, px: чуть выше головы */
const STRIKE_HEIGHT = 46

/** Сколько кадров броска приходится на каждую его фазу (THROW в tools/art/hero.mjs) */
const THROW_FRAMES = { windUp: 2, recover: 3 }
/**
 * Откуда вылетает сюрикен: от середины героя вперёд и от стоп вверх, px. По высоте это вытянутая
 * рука, а по ширине — сам герой: за вытянутой рукой уже может быть стена
 */
const THROW_FROM = { x: 8, y: -24 }

/** Период мигания во время неуязвимости */
const BLINK_MS = 70

/** Бросок сюрикена: из точки x, y в сторону direction (1 — вправо, −1 — влево) */
export type ThrowShuriken = (x: number, y: number, direction: number) => void

export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body

  readonly health = new Health(healthTuning.maxHealth)
  readonly shurikens = new Supply(shurikenTuning.max)

  private readonly actions: InputActions
  private readonly throwShuriken: ThrowShuriken
  private readonly jumpAssist = new JumpAssist()
  private readonly sword = new SwordStrike()
  /** Кого этот взмах уже задел: одного врага он ранит один раз */
  private readonly struck = new Set<object>()
  private readonly shurikenThrow = new ShurikenThrow()
  private readonly hitFlash = new HitFlash(this)
  private readonly fsm: StateMachine<PlayerState>
  /** Высота поверхности, на которой стоит герой; в прыжке — той, с которой он оторвался */
  private ground: number
  /**
   * true — меч позади, как в беге, false — впереди, как в стойке. В воздухе он остаётся там же,
   * где был на земле: от этого зависит, какую анимацию играют jump и fall
   */
  private swordBehind = false
  /** Сколько мс ещё не слушается управления после попадания */
  private stunLeft = 0

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    actions: InputActions,
    throwShuriken: ThrowShuriken,
  ) {
    super(scene, x, y, ASSETS.hero)
    this.actions = actions
    this.throwShuriken = throwShuriken
    // До первого приземления — точка появления
    this.ground = y
    // Контур щита — до самого героя, чтобы оказаться под ним
    new ShieldAura(this, () => this.health.protectedMs)
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setOrigin(ORIGIN.x, ORIGIN.y)
    this.body
      .setSize(BODY.width, BODY.height)
      .setOffset(BODY.offsetX, BODY.offsetY)
    this.setCollideWorldBounds(true)

    // Анимации из тегов Aseprite — локальные для этого спрайта,
    // поэтому одноимённые теги врагов («idle», «run») с ними не конфликтуют
    this.anims.createFromAseprite(ASSETS.hero)

    const grounded = () => this.body.blocked.down
    const airborne = (): PlayerState =>
      this.body.velocity.y < 0 ? "jump" : "fall"
    const landed = (): PlayerState =>
      this.actions.axisX() !== 0 ? "run" : "idle"

    this.fsm = new StateMachine<PlayerState>(
      {
        idle: {
          enter: () => {
            this.swordBehind = false
            this.play({ key: "idle", repeat: -1 })
          },
          update: () => {
            if (!grounded()) return airborne()
            if (this.actions.axisX() !== 0) return "run"
          },
        },
        run: {
          enter: () => {
            this.swordBehind = true
            // Темп шагов — под скорость бега, иначе стопы скользят по земле
            this.play({
              key: "run",
              repeat: -1,
              timeScale: tuning.runSpeed / RUN_ANIMATION_SPEED,
            })
          },
          // Phaser переносит темп на следующую анимацию, поэтому возвращаем обычный
          exit: () => {
            this.anims.timeScale = 1
          },
          update: () => {
            if (!grounded()) return airborne()
            if (
              this.actions.axisX() === 0 &&
              Math.abs(this.body.velocity.x) < 10
            ) {
              return "idle"
            }
          },
        },
        jump: {
          enter: () => this.play(this.swordBehind ? "runJump" : "jump"),
          update: () => {
            if (grounded()) return landed()
            if (this.body.velocity.y >= 0) return "fall"
          },
        },
        fall: {
          enter: () => this.play(this.swordBehind ? "runFall" : "fall"),
          update: () => {
            if (grounded()) return landed()
            // Прыгнул сразу после схода с края (coyote time)
            if (this.body.velocity.y < 0) return "jump"
          },
        },
        // Удар мечом на месте, на бегу или в воздухе: движение он не прерывает
        attack: {
          enter: () => {
            // Кадр выбирает showStrike
            this.anims.stop()
            // Чем бы удар ни начался, кончается он мечом впереди
            this.swordBehind = false
          },
          exit: () => this.sword.cancel(),
          update: () => {
            if (this.sword.striking) this.showStrike()
            else return grounded() ? landed() : airborne()
          },
        },
        // Бросок сюрикена. Движение он тоже не прерывает, а меч остаётся там же, где был
        throw: {
          // Кадр выбирает showThrow
          enter: () => this.anims.stop(),
          exit: () => this.shurikenThrow.cancel(),
          update: () => {
            if (this.shurikenThrow.throwing) this.showThrow()
            else return grounded() ? landed() : airborne()
          },
        },
        // Отброшен попаданием. Побеждённый герой так и остаётся в этой позе
        hurt: {
          enter: () => {
            this.swordBehind = false
            this.play("hurt")
          },
          update: () => {
            if (this.stunLeft > 0 || this.dead) return
            if (!grounded()) return airborne()
            return landed()
          },
        },
      },
      "idle",
    )
  }

  get currentState(): PlayerState {
    return this.fsm.state
  }

  get dead(): boolean {
    return this.health.dead
  }

  /** По ней противники решают, на одном ли уровне с ними герой */
  get groundY(): number {
    return this.ground
  }

  /** Направление взгляда: 1 — вправо, −1 — влево */
  get facing(): number {
    return this.flipX ? -1 : 1
  }

  /** Куда достаёт клинок в этом кадре; null — он не ранит */
  get strikeArea(): Box | null {
    if (!this.sword.harmful) return null
    const { center, bottom } = this.body
    return strikeArea(
      { x: center.x, feetY: bottom, facing: this.facing },
      swordTuning.reach,
      STRIKE_HEIGHT,
    )
  }

  /** Клинок достал врага. Возвращает false, если этот взмах его уже ранил */
  strike(target: object): boolean {
    if (this.struck.has(target)) return false
    this.struck.add(target)
    return true
  }

  update(_time: number, delta: number): void {
    const body = this.body
    const grounded = body.blocked.down
    if (grounded) this.ground = body.bottom
    this.health.update(delta)
    this.stunLeft = Math.max(0, this.stunLeft - delta)
    // Отброшенный или побеждённый герой не слушается управления
    const controllable = this.stunLeft === 0 && !this.dead
    // Замах ещё можно развернуть, а начатый удар идёт, куда начат. Пятиться в нём герой
    // не умеет: на земле шаг назад его только останавливает
    const canTurn = !this.sword.striking || this.sword.phase === "windUp"
    let direction = controllable ? this.actions.axisX() : 0
    if (!canTurn && grounded && direction === -this.facing) direction = 0

    // Бег: разгон и торможение с ускорением, в воздухе управление слабее.
    // Пока герой отброшен, скорость отброса не гасится
    if (this.stunLeft === 0) {
      const acceleration = grounded
        ? tuning.groundAcceleration
        : tuning.airAcceleration
      body.setVelocityX(
        approach(
          body.velocity.x,
          direction * tuning.runSpeed,
          (acceleration * delta) / 1000,
        ),
      )
    }
    if (direction !== 0 && canTurn && direction !== this.facing) {
      this.setFlipX(direction < 0)
      // Рука вытянута вслед сюрикену, а он улетел в другую сторону
      this.shurikenThrow.lowerHand()
    }

    // Прыжок с coyote time и буфером; отпустил кнопку раньше — прыжок ниже
    const jumpPressed = controllable && this.actions.justPressed("jump")
    if (this.jumpAssist.update(delta, grounded, jumpPressed, tuning)) {
      body.setVelocityY(-tuning.jumpVelocity)
    }
    if (
      controllable &&
      this.actions.justReleased("jump") &&
      body.velocity.y < 0
    ) {
      body.setVelocityY(body.velocity.y * tuning.jumpCutMultiplier)
    }

    // Падение быстрее взлёта
    body.setGravityY(
      body.velocity.y > 0
        ? tuning.gravity * (tuning.fallGravityMultiplier - 1)
        : 0,
    )
    body.setMaxVelocityY(tuning.maxFallSpeed)

    this.updateAttacks(delta, controllable)
    this.updateHitEffects(delta)
    this.fsm.update(delta / 1000)
  }

  /**
   * Попадание (сейчас — только кинжалом); fromX — откуда пришёл удар, туда герой и
   * смотрит, а отбрасывает его в другую сторону. Возвращает true, если попадание засчитано:
   * во время неуязвимости и под щитом оно не считается
   */
  hurt(fromX: number): boolean {
    if (!this.health.hit(healthTuning.invulnerableMs)) return false
    const away = fromX > this.x ? -1 : 1
    this.setFlipX(away > 0)
    this.body.setVelocity(
      away * healthTuning.knockbackX,
      -healthTuning.knockbackY,
    )
    this.stunLeft = healthTuning.stunMs
    this.hitFlash.start()
    this.fsm.transition("hurt")
    return true
  }

  /**
   * Герой попал на голову врага: она не опора, он с неё соскальзывает. Вызывать в каждом
   * шаге физики, пока герой касается головы; enemyX — центр врага
   */
  slideOff(enemyX: number): void {
    const { center, velocity, blocked } = this.body
    const direction = slideDirection({
      offset: center.x - enemyX,
      velocityX: velocity.x,
      blockedLeft: blocked.left,
      blockedRight: blocked.right,
    })
    // Летел быстрее — скорость не гасим
    const speed = Math.max(Math.abs(velocity.x), tuning.slideOffSpeed)
    this.body.setVelocityX(direction * speed)
    // Phaser счёл голову опорой. Снимаем отметку, иначе герой встанет в стойку
    // и сможет оттолкнуться
    blocked.down = false
  }

  /** Вернуть на старт или к контрольной точке (после падения в пропасть) */
  respawn(x: number, y: number): void {
    this.body.reset(x, y)
    this.ground = y
    this.stunLeft = 0
    this.fsm.transition("fall")
  }

  /**
   * Удар мечом и бросок сюрикена. Одновременно они не идут: начатый замах доводится до конца,
   * а нажатие другой кнопки ждёт. Возврат руки или меча следующее действие прерывает
   */
  private updateAttacks(delta: number, controllable: boolean): void {
    const pressed = (action: "attack" | "throw") =>
      controllable && this.actions.justPressed(action)

    // Удар начинается оттуда, где меч: из-за спины, как в беге, — снизу вверх, спереди —
    // сверху вниз
    const strikeStarted = this.sword.update(
      delta,
      pressed("attack"),
      this.swordBehind ? "up" : "down",
      swordTuning,
      !this.shurikenThrow.windingUp,
    )
    if (strikeStarted) {
      this.struck.clear()
      if (this.fsm.state !== "attack") this.fsm.transition("attack")
    }

    const handFree = !this.sword.striking || this.sword.phase === "recover"
    const step = this.shurikenThrow.update(
      delta,
      pressed("throw"),
      handFree && !this.shurikens.empty,
      shurikenTuning,
    )
    if (step === "windUp" && this.fsm.state !== "throw") {
      this.fsm.transition("throw")
    }
    if (step === "release" && this.shurikens.take()) {
      this.throwShuriken(
        this.body.center.x + THROW_FROM.x * this.facing,
        this.body.bottom + THROW_FROM.y,
        this.facing,
      )
    }
  }

  /** Герой бежит туда, куда смотрит: ноги в ударе и броске — как в беге */
  private get runningForward(): boolean {
    return this.body.velocity.x * this.facing > RUN_ATTACK_SPEED
  }

  /**
   * Кадр удара: рука и меч — по фазе взмаха, ноги — по движению. Теги: strike — с места,
   * runStrike — на бегу, airStrike — в воздухе, у каждого Down (сверху вниз) и Up (снизу вверх).
   * Кадры у всех шести совпадают, поэтому посреди взмаха ноги могут смениться
   */
  private showStrike(): void {
    const legs = !this.body.blocked.down
      ? "airStrike"
      : this.runningForward
        ? "runStrike"
        : "strike"
    const { frames } = this.anims.get(
      legs + (this.sword.cut === "down" ? "Down" : "Up"),
    )
    this.anims.setCurrentFrame(frames[this.sword.frame(STRIKE_FRAMES)])
  }

  /**
   * Кадр броска: рука — по фазе, ноги — по движению, меч — там, где был. Теги: throw — с места,
   * runThrow — на бегу, airThrow и runAirThrow — в воздухе с мечом впереди и позади
   */
  private showThrow(): void {
    const grounded = this.body.blocked.down
    if (grounded) this.swordBehind = this.runningForward
    const legs = grounded
      ? this.swordBehind
        ? "runThrow"
        : "throw"
      : this.swordBehind
        ? "runAirThrow"
        : "airThrow"
    const { frames } = this.anims.get(legs)
    this.anims.setCurrentFrame(frames[this.shurikenThrow.frame(THROW_FRAMES)])
  }

  /** Белая вспышка в момент попадания, потом мигание, пока герой неуязвим */
  private updateHitEffects(delta: number): void {
    this.hitFlash.update(delta)
    const blinking =
      this.health.invulnerableMs > 0 &&
      Math.floor(this.health.invulnerableMs / BLINK_MS) % 2 === 1
    this.setAlpha(blinking ? 0.3 : 1)
  }
}
