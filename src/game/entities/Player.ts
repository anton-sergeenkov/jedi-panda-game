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
 * Совпадают с тегами анимаций в hero.json: crouch — присел, sneak — крадётся вприсядку. У jump
 * и fall есть ещё runJump и runFall — то же самое в прыжке с разбега, у hurt — crouchHurt.
 * У attack тегов восемь, у throw — пять, см. showStrike и showThrow
 */
export type PlayerState =
  | "idle"
  | "run"
  | "crouch"
  | "sneak"
  | "jump"
  | "fall"
  | "attack"
  | "throw"
  | "hurt"

/**
 * Хитбокс уже спрайта 96×64 и стоит по центру кадра: наплечники и меч не цепляются
 * за края платформ, а при развороте влево хитбокс остаётся на месте. Высота зависит от стойки
 */
const BODY = { width: 14, offsetX: 41 }

/** Стойка: хитбокс по высоте (от глаз до стоп), докуда достаёт клинок и откуда летит сюрикен */
interface Stance {
  height: number
  offsetY: number
  /** Насколько высоко от стоп достаёт клинок, px */
  strikeHeight: number
  /** На какой высоте от стоп вылетает сюрикен, px: там вытянутая рука */
  throwHeight: number
}
/** Во весь рост. Клинок достаёт чуть выше головы */
const STANDING: Stance = {
  height: 34,
  offsetY: 30,
  strikeHeight: 46,
  throwHeight: 24,
}
/**
 * Вприсядку. Ниже двух тайлов: герой пролезает в низкий проход, а кинжал разбойника
 * (23–27 px над землёй) пролетает над головой
 */
const CROUCHED: Stance = {
  height: 22,
  offsetY: 42,
  strikeHeight: 26,
  throwHeight: 14,
}

/** Точка привязки — середина фигуры, 24 px над стопами. Выше в кадре — запас под взмах меча */
const ORIGIN = { x: 0.5, y: 40 / 64 }

/** Скорость, на которую нарисован бег: стопа уходит назад на 7 px за кадр в 45 мс */
const RUN_ANIMATION_SPEED = 156
/** То же вприсядку: 5 px за кадр в 65 мс */
const SNEAK_ANIMATION_SPEED = 77

/** Сколько кадров удара приходится на каждую его фазу (CUTS в tools/art/hero.mjs) */
const STRIKE_FRAMES = { windUp: 2, hit: 2, recover: 3 }
/** Быстрее этого вперёд, px/с, герой бьёт и бросает на бегу, медленнее — с места, выпадом */
const RUN_ATTACK_SPEED = 60

/** Сколько кадров броска приходится на каждую его фазу (THROW в tools/art/hero.mjs) */
const THROW_FRAMES = { windUp: 2, recover: 3 }
/** Насколько впереди середины героя вылетает сюрикен, px: за вытянутой рукой уже может быть стена */
const THROW_FROM_X = 8

/** Период мигания во время неуязвимости */
const BLINK_MS = 70

/** Запас при проверке места над головой, px: стена, к которой герой прижался, ему не мешает */
const HEADROOM_GAP = 1

/** Что нужно герою от уровня */
export interface PlayerWorld {
  /** Бросить сюрикен из точки x, y в сторону direction (1 — вправо, −1 — влево) */
  throwShuriken: (x: number, y: number, direction: number) => void
  /** Свободно ли место: нет ни стен, ни ящиков */
  isFree: (area: Box) => boolean
}

export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body

  readonly health = new Health(healthTuning.maxHealth)
  readonly shurikens = new Supply(shurikenTuning.max)

  private readonly actions: InputActions
  private readonly world: PlayerWorld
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
  private stance = STANDING
  /** Сколько мс ещё не слушается управления после попадания */
  private stunLeft = 0

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    actions: InputActions,
    world: PlayerWorld,
  ) {
    super(scene, x, y, ASSETS.hero)
    this.actions = actions
    this.world = world
    // До первого приземления — точка появления
    this.ground = y
    // Контур щита — до самого героя, чтобы оказаться под ним
    new ShieldAura(this, () => this.health.protectedMs)
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setOrigin(ORIGIN.x, ORIGIN.y)
    this.takeStance(STANDING)
    this.setCollideWorldBounds(true)

    // Анимации из тегов Aseprite — локальные для этого спрайта,
    // поэтому одноимённые теги врагов («idle», «run») с ними не конфликтуют
    this.anims.createFromAseprite(ASSETS.hero)

    const grounded = () => this.body.blocked.down
    const airborne = (): PlayerState =>
      this.body.velocity.y < 0 ? "jump" : "fall"
    const onFoot = (): PlayerState => {
      const moving = this.actions.axisX() !== 0
      if (this.crouching) return moving ? "sneak" : "crouch"
      return moving ? "run" : "idle"
    }
    // Кнопку отпустил — ещё тормозит: шаг доигрывается до остановки
    const stopped = () =>
      this.actions.axisX() === 0 && Math.abs(this.body.velocity.x) < 10

    this.fsm = new StateMachine<PlayerState>(
      {
        idle: {
          enter: () => {
            this.swordBehind = false
            this.play({ key: "idle", repeat: -1 })
          },
          update: () => (grounded() ? onFoot() : airborne()),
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
            if (this.crouching || stopped()) return onFoot()
          },
        },
        // Присел: меч позади, как в беге
        crouch: {
          enter: () => {
            this.swordBehind = true
            this.play({ key: "crouch", repeat: -1 })
          },
          update: () => (grounded() ? onFoot() : airborne()),
        },
        // Крадётся. Темп шагов — тоже под скорость
        sneak: {
          enter: () => {
            this.swordBehind = true
            this.play({
              key: "sneak",
              repeat: -1,
              timeScale: tuning.crouchSpeed / SNEAK_ANIMATION_SPEED,
            })
          },
          exit: () => {
            this.anims.timeScale = 1
          },
          update: () => {
            if (!grounded()) return airborne()
            if (!this.crouching || stopped()) return onFoot()
          },
        },
        jump: {
          enter: () => this.play(this.swordBehind ? "runJump" : "jump"),
          update: () => {
            if (grounded()) return onFoot()
            if (this.body.velocity.y >= 0) return "fall"
          },
        },
        fall: {
          enter: () => this.play(this.swordBehind ? "runFall" : "fall"),
          update: () => {
            if (grounded()) return onFoot()
            // Прыгнул сразу после схода с края (coyote time)
            if (this.body.velocity.y < 0) return "jump"
          },
        },
        // Удар мечом на месте, на бегу, в воздухе или вприсядку. Движение он не прерывает,
        // только крадущийся герой останавливается
        attack: {
          enter: () => {
            // Кадр выбирает showStrike
            this.anims.stop()
            // Чем бы удар ни начался, кончается он мечом впереди. Вприсядку меч уходит
            // за спину, но это сделает уже crouch
            this.swordBehind = false
          },
          exit: () => this.sword.cancel(),
          update: () => {
            if (this.sword.striking) this.showStrike()
            else return grounded() ? onFoot() : airborne()
          },
        },
        // Бросок сюрикена. Движение он тоже не прерывает, а меч остаётся там же, где был
        throw: {
          // Кадр выбирает showThrow
          enter: () => this.anims.stop(),
          exit: () => this.shurikenThrow.cancel(),
          update: () => {
            if (this.shurikenThrow.throwing) this.showThrow()
            else return grounded() ? onFoot() : airborne()
          },
        },
        // Отброшен попаданием. Побеждённый герой так и остаётся в этой позе
        hurt: {
          enter: () => {
            this.swordBehind = this.crouching
            this.play(this.crouching ? "crouchHurt" : "hurt")
          },
          update: () => {
            if (this.stunLeft > 0 || this.dead) return
            return grounded() ? onFoot() : airborne()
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

  get crouching(): boolean {
    return this.stance === CROUCHED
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
      this.stance.strikeHeight,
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
    // Присесть можно только на земле, а встать — только если над головой есть место
    const ducks = grounded && controllable && this.actions.isDown("down")
    if (ducks) this.takeStance(CROUCHED)
    else if (this.crouching && this.hasHeadroom()) this.takeStance(STANDING)

    // Замах ещё можно развернуть, а начатый удар идёт, куда начат. Пятиться в нём герой
    // не умеет: на земле шаг назад его только останавливает
    const canTurn = !this.sword.striking || this.sword.phase === "windUp"
    let direction = controllable ? this.actions.axisX() : 0
    if (!canTurn && grounded && direction === -this.facing) direction = 0

    // Вприсядку герой идёт медленнее, а на время удара и броска останавливается
    const attacking = this.sword.striking || this.shurikenThrow.throwing
    const crouchSpeed = attacking ? 0 : tuning.crouchSpeed
    const speed = this.crouching ? crouchSpeed : tuning.runSpeed

    // Бег: разгон и торможение с ускорением, в воздухе управление слабее.
    // Пока герой отброшен, скорость отброса не гасится
    if (this.stunLeft === 0) {
      const acceleration = grounded
        ? tuning.groundAcceleration
        : tuning.airAcceleration
      body.setVelocityX(
        approach(
          body.velocity.x,
          direction * speed,
          (acceleration * delta) / 1000,
        ),
      )
    }
    if (direction !== 0 && canTurn && direction !== this.facing) {
      this.setFlipX(direction < 0)
      // Рука вытянута вслед сюрикену, а он улетел в другую сторону
      this.shurikenThrow.lowerHand()
    }

    // Прыжок с coyote time и буфером; отпустил кнопку раньше — прыжок ниже.
    // Из-под низкого потолка не прыгнуть
    const jumpPressed =
      controllable &&
      this.actions.justPressed("jump") &&
      (!this.crouching || this.hasHeadroom())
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
   * Попадание кинжала или нагинаты; fromX — откуда пришёл удар, туда герой и смотрит,
   * а отбрасывает его в другую сторону. Возвращает true, если попадание засчитано:
   * во время неуязвимости и под щитом оно не считается
   */
  hurt(fromX: number): boolean {
    if (!this.health.hit(healthTuning.invulnerableMs)) return false
    const away = fromX > this.x ? -1 : 1
    this.setFlipX(away > 0)
    // Присевшего удар поднимает на ноги. Под низким потолком подбросить некуда — только назад
    if (this.crouching && this.hasHeadroom()) this.takeStance(STANDING)
    this.body.setVelocity(
      away * healthTuning.knockbackX,
      this.crouching ? 0 : -healthTuning.knockbackY,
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
    this.takeStance(STANDING)
    this.body.reset(x, y)
    this.ground = y
    this.stunLeft = 0
    this.fsm.transition("fall")
  }

  /**
   * Встать или присесть: меняется высота хитбокса, стопы остаются на месте. Сам Phaser сдвинет
   * тело под новый отступ только в следующем кадре, а его низ нужен уже в этом
   */
  private takeStance(stance: Stance): void {
    const { body } = this
    const shift = stance.offsetY - body.offset.y
    this.stance = stance
    body
      .setSize(BODY.width, stance.height)
      .setOffset(BODY.offsetX, stance.offsetY)
    body.position.y += shift
    body.prevFrame.y += shift
    body.updateCenter()
  }

  /** Над присевшим героем хватает места, чтобы встать */
  private hasHeadroom(): boolean {
    const { left, right, top, bottom } = this.body
    return this.world.isFree({
      left: left + HEADROOM_GAP,
      right: right - HEADROOM_GAP,
      top: bottom - STANDING.height + HEADROOM_GAP,
      bottom: top,
    })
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
      this.world.throwShuriken(
        this.body.center.x + THROW_FROM_X * this.facing,
        this.body.bottom - this.stance.throwHeight,
        this.facing,
      )
    }
  }

  /** Что делают ноги в ударе и броске: крадущийся остановился, бегущий вперёд — бежит */
  private get legs(): "crouch" | "air" | "run" | "stand" {
    if (this.crouching) return "crouch"
    if (!this.body.blocked.down) return "air"
    const runs = this.body.velocity.x * this.facing > RUN_ATTACK_SPEED
    return runs ? "run" : "stand"
  }

  /**
   * Кадр удара: рука и меч — по фазе взмаха, ноги — по движению. Теги: strike — с места,
   * runStrike — на бегу, airStrike — в воздухе, crouchStrike — вприсядку, у каждого Down (сверху
   * вниз) и Up (снизу вверх). Кадры у всех восьми совпадают, поэтому посреди взмаха ноги могут
   * смениться
   */
  private showStrike(): void {
    const tag = {
      stand: "strike",
      run: "runStrike",
      air: "airStrike",
      crouch: "crouchStrike",
    }[this.legs]
    const { frames } = this.anims.get(
      tag + (this.sword.cut === "down" ? "Down" : "Up"),
    )
    this.anims.setCurrentFrame(frames[this.sword.frame(STRIKE_FRAMES)])
  }

  /**
   * Кадр броска: рука — по фазе, ноги — по движению, меч — там, где был. Теги: throw — с места,
   * runThrow — на бегу, crouchThrow — вприсядку, airThrow и runAirThrow — в воздухе с мечом
   * впереди и позади
   */
  private showThrow(): void {
    const { legs } = this
    if (legs !== "air") this.swordBehind = legs !== "stand"
    const tag = {
      stand: "throw",
      run: "runThrow",
      air: this.swordBehind ? "runAirThrow" : "airThrow",
      crouch: "crouchThrow",
    }[legs]
    const { frames } = this.anims.get(tag)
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
