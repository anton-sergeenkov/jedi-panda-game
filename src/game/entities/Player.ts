import Phaser from "phaser"
import { ASSETS } from "../constants"
import { Health } from "../logic/Health"
import { JumpAssist } from "../logic/JumpAssist"
import { approach, slideDirection } from "../logic/movement"
import { StateMachine } from "../logic/StateMachine"
import type { InputActions } from "../systems/InputActions"
import { healthTuning, playerTuning as tuning } from "../tuning"

/**
 * Совпадают с тегами анимаций в hero.aseprite. У jump и fall есть ещё runJump и runFall —
 * то же самое в прыжке с разбега
 */
export type PlayerState = "idle" | "run" | "jump" | "fall" | "hurt"

/**
 * Хитбокс уже спрайта 80×48 и стоит по центру кадра: наплечники и меч не цепляются
 * за края платформ, а при развороте влево хитбокс остаётся на месте. По высоте — от глаз
 * до стоп
 */
const BODY = { width: 14, height: 34, offsetX: 33, offsetY: 14 }

/** Скорость, на которую нарисован бег: стопа уходит назад на 7 px за кадр в 45 мс */
const RUN_ANIMATION_SPEED = 156

/** Вспышка при попадании: весь силуэт белый */
const HIT_FLASH_MS = 90
/** Период мигания во время неуязвимости */
const BLINK_MS = 70

export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body

  readonly health = new Health(healthTuning.maxHealth)

  private readonly actions: InputActions
  private readonly jumpAssist = new JumpAssist()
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
  private flashLeft = 0

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    actions: InputActions,
  ) {
    super(scene, x, y, ASSETS.hero)
    this.actions = actions
    // До первого приземления — точка появления
    this.ground = y
    scene.add.existing(this)
    scene.physics.add.existing(this)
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

  update(_time: number, delta: number): void {
    const body = this.body
    const grounded = body.blocked.down
    if (grounded) this.ground = body.bottom
    this.health.update(delta)
    this.stunLeft = Math.max(0, this.stunLeft - delta)
    // Отброшенный или побеждённый герой не слушается управления
    const controllable = this.stunLeft === 0 && !this.dead
    const direction = controllable ? this.actions.axisX() : 0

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
    if (direction !== 0) this.setFlipX(direction < 0)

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

    this.updateHitEffects(delta)
    this.fsm.update(delta / 1000)
  }

  /**
   * Попадание (сейчас — только кинжалом); fromX — откуда пришёл удар, туда герой и
   * смотрит, а отбрасывает его в другую сторону. Возвращает true, если попадание засчитано:
   * во время неуязвимости оно не считается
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
    this.flashLeft = HIT_FLASH_MS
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

  /** Белая вспышка в момент попадания, потом мигание, пока герой неуязвим */
  private updateHitEffects(delta: number): void {
    this.flashLeft = Math.max(0, this.flashLeft - delta)
    if (this.flashLeft > 0) {
      this.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)
    } else {
      this.clearTint()
    }
    const blinking =
      this.health.invulnerableMs > 0 &&
      Math.floor(this.health.invulnerableMs / BLINK_MS) % 2 === 1
    this.setAlpha(blinking ? 0.3 : 1)
  }
}
