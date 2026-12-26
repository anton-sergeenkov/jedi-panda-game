import type Phaser from "phaser"
import { ASSETS } from "../constants"
import { StateMachine } from "../logic/StateMachine"
import { banditTuning as tuning } from "../tuning"
import { Enemy, type EnemyState, type EnemyTarget } from "./Enemy"

/** Совпадают с тегами анимаций bandit.json */
type BanditAttack = "windup" | "throw"

/**
 * В кадре 80×48 хитбокс — вся фигура: по ширине плаща, от капюшона до ног. Герой упирается в плащ
 * и соскальзывает с капюшона, а не стоит внутри
 */
const BODY = { width: 22, height: 42, offsetX: 29, offsetY: 6 }

/** Кисть выброшенной вперёд руки в кадре броска, от ног: отсюда вылетает кинжал */
const HAND = { x: 15, y: -25 }

/** Бросок кинжала: из точки x, y в сторону direction (1 — вправо, −1 — влево) */
export type ThrowDagger = (x: number, y: number, direction: number) => void

/**
 * Разбойник стоит на месте, поворачивается к герою и иногда кидает в него кинжал:
 * замах (глаза вспыхивают) → бросок → снова стойка
 */
export class Bandit extends Enemy {
  protected readonly fsm = new StateMachine<BanditAttack | EnemyState>(
    {
      ...this.commonStates<BanditAttack>(),
      windup: { enter: () => this.play("windup") },
      throw: {
        enter: () => this.play("throw"),
        update: () => (this.anims.isPlaying ? undefined : "idle"),
      },
    },
    "idle",
  )
  private readonly throwDagger: ThrowDagger

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    throwDagger: ThrowDagger,
  ) {
    super(scene, x, y, ASSETS.bandit, BODY, tuning)
    this.throwDagger = throwDagger
  }

  protected act(delta: number, target: EnemyTarget | null): void {
    // Пока замахивается, не вертится: бросок летит туда, куда начат замах
    const busy = this.timer.windingUp || this.stunned
    if (target && !busy) this.faceTowards(target.x)

    const step = this.timer.update(delta, target !== null, tuning)
    if (step === "windUp") this.fsm.transition("windup")
    if (step === "release") {
      this.fsm.transition("throw")
      this.throwDagger(
        this.x + HAND.x * this.facing,
        this.y + HAND.y,
        this.facing,
      )
    }
  }
}
