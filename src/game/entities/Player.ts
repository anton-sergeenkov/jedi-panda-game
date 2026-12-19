import Phaser from "phaser"
import { ASSETS } from "../constants"
import { JumpAssist } from "../logic/JumpAssist"
import { approach } from "../logic/movement"
import { StateMachine } from "../logic/StateMachine"
import type { InputActions } from "../systems/InputActions"
import { playerTuning as tuning } from "../tuning"

/** Совпадают с тегами анимаций в hero.aseprite */
export type PlayerState = "idle" | "run" | "jump" | "fall"

/**
 * Хитбокс уже спрайта 64×48 и стоит по центру кадра: поля шляпы и меч не цепляются
 * за края платформ, а при развороте влево хитбокс остаётся на месте
 */
const BODY = { width: 14, height: 38, offsetX: 25, offsetY: 10 }

export class Player extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body

  private readonly actions: InputActions
  private readonly jumpAssist = new JumpAssist()
  private readonly fsm: StateMachine<PlayerState>

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    actions: InputActions,
  ) {
    super(scene, x, y, ASSETS.hero)
    this.actions = actions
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
          enter: () => this.play({ key: "idle", repeat: -1 }),
          update: () => {
            if (!grounded()) return airborne()
            if (this.actions.axisX() !== 0) return "run"
          },
        },
        run: {
          enter: () => this.play({ key: "run", repeat: -1 }),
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
          enter: () => this.play("jump"),
          update: () => {
            if (grounded()) return landed()
            if (this.body.velocity.y >= 0) return "fall"
          },
        },
        fall: {
          enter: () => this.play("fall"),
          update: () => {
            if (grounded()) return landed()
          },
        },
      },
      "idle",
    )
  }

  get currentState(): PlayerState {
    return this.fsm.state
  }

  update(_time: number, delta: number): void {
    const body = this.body
    const grounded = body.blocked.down
    const direction = this.actions.axisX()

    // Бег: разгон и торможение с ускорением, в воздухе управление слабее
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
    if (direction !== 0) this.setFlipX(direction < 0)

    // Прыжок с coyote time и буфером; отпустил кнопку раньше — прыжок ниже
    const jumpPressed = this.actions.justPressed("jump")
    if (this.jumpAssist.update(delta, grounded, jumpPressed, tuning)) {
      body.setVelocityY(-tuning.jumpVelocity)
    }
    if (this.actions.justReleased("jump") && body.velocity.y < 0) {
      body.setVelocityY(body.velocity.y * tuning.jumpCutMultiplier)
    }

    // Падение быстрее взлёта
    body.setGravityY(
      body.velocity.y > 0
        ? tuning.gravity * (tuning.fallGravityMultiplier - 1)
        : 0,
    )
    body.setMaxVelocityY(tuning.maxFallSpeed)

    this.fsm.update(delta / 1000)
  }

  /** Вернуть на точку появления (после падения в пропасть) */
  respawn(x: number, y: number): void {
    this.body.reset(x, y)
    this.fsm.transition("fall")
  }
}
