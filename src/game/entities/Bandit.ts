import Phaser from "phaser"
import { ASSETS } from "../constants"
import { StateMachine } from "../logic/StateMachine"
import { ThrowTimer } from "../logic/ThrowTimer"
import { banditTuning as tuning } from "../tuning"

/** Совпадают с тегами анимаций bandit.json */
export type BanditState = "idle" | "windup" | "throw"

/**
 * Спрайт 48×48, точка привязки — ноги (низ кадра по центру): так разбойника удобно ставить
 * точкой на поверхность земли в Tiled. Хитбокс 22×42 — вся фигура: по ширине плаща, от капюшона
 * до ног. Разбойник твёрдый: герой упирается в плащ и соскальзывает с капюшона, а не стоит внутри
 */
const BODY = { width: 22, height: 42, offsetX: 13, offsetY: 6 }

/** Кисть выброшенной вперёд руки в кадре броска, от ног: отсюда вылетает кинжал */
const HAND = { x: 15, y: -25 }

/** Куда смотрит и где стоит цель — герой */
export interface BanditTarget {
  x: number
  /** Высота поверхности, на которой стоит герой; в прыжке — той, с которой он прыгнул */
  groundY: number
}

/** Бросок кинжала: из точки x, y в сторону direction (1 — вправо, −1 — влево) */
export type ThrowDagger = (x: number, y: number, direction: number) => void

/**
 * Разбойник стоит на месте, поворачивается к герою и иногда кидает в него кинжал:
 * замах (глаза вспыхивают) → бросок → снова стойка. Героя видит, только если тот на его уровне.
 * Разбойник твёрдый: пройти сквозь него нельзя, только перепрыгнуть. Убить его пока нельзя.
 */
export class Bandit extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body

  private readonly timer = new ThrowTimer()
  private readonly fsm: StateMachine<BanditState>
  private readonly throwDagger: ThrowDagger

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    throwDagger: ThrowDagger,
  ) {
    super(scene, x, y, ASSETS.bandit)
    this.throwDagger = throwDagger
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setOrigin(0.5, 1)
    this.body
      .setSize(BODY.width, BODY.height)
      .setOffset(BODY.offsetX, BODY.offsetY)
    // Препятствие: герой его не сдвигает и не проходит сквозь него (collider в Level)
    this.body.setImmovable(true)

    this.anims.createFromAseprite(ASSETS.bandit)
    this.fsm = new StateMachine<BanditState>(
      {
        idle: { enter: () => this.play({ key: "idle", repeat: -1 }) },
        windup: { enter: () => this.play("windup") },
        throw: {
          enter: () => this.play("throw"),
          update: () => (this.anims.isPlaying ? undefined : "idle"),
        },
      },
      "idle",
    )
  }

  /** Направление взгляда: 1 — вправо, −1 — влево */
  get facing(): number {
    return this.flipX ? -1 : 1
  }

  /** Смотреть в сторону точки x */
  faceTowards(x: number): void {
    this.setFlipX(x < this.x)
  }

  /** target — герой или null, если на него больше не смотрим (поражение) */
  update(_time: number, delta: number, target: BanditTarget | null): void {
    // Приземлился — дальше стоит неподвижно. Если оставить тяжесть, Phaser считает его
    // прижатым к земле и выталкивает героя, упавшего ему на голову, дважды: тот подскакивает
    if (this.body.blocked.down) this.body.setAllowGravity(false)

    // Видит героя рядом и только на своём уровне: на платформе выше или ниже — нет
    const visible =
      target !== null &&
      Math.abs(target.x - this.x) <= tuning.sightRangeX &&
      Math.abs(target.groundY - this.body.bottom) <= tuning.sightRangeY
    // Пока замахивается, не вертится: бросок летит туда, куда начат замах
    if (target && visible && !this.timer.windingUp) this.faceTowards(target.x)

    const step = this.timer.update(delta, visible, tuning)
    if (step === "windUp") this.fsm.transition("windup")
    if (step === "release") {
      this.fsm.transition("throw")
      this.throwDagger(
        this.x + HAND.x * this.facing,
        this.y + HAND.y,
        this.facing,
      )
    }
    this.fsm.update(delta / 1000)
  }
}
