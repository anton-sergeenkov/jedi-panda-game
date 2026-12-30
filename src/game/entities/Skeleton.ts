import type Phaser from "phaser"
import { ASSETS } from "../constants"
import { StateMachine } from "../logic/StateMachine"
import { strikeArea, type Box } from "../logic/strikeArea"
import { skeletonTuning as tuning } from "../tuning"
import { Enemy, type EnemyState, type EnemyTarget } from "./Enemy"

/** Совпадают с тегами анимаций skeleton.json, кроме rise: это die задом наперёд */
type SkeletonAction = "walk" | "windup" | "strike" | "rise"

/** Хитбокс в кадре 112×64 — фигура без нагинаты, такой же, как у разбойника */
const BODY = { width: 22, height: 42, offsetX: 45, offsetY: 22 }

/** Скорость, на которую нарисован шаг: стопа уходит назад на 4 px за кадр в 90 мс */
const WALK_ANIMATION_SPEED = 44

/**
 * Удар идёт на высоте шеи: от 24 до 38 px над землёй. Присевший герой (22 px) ниже его,
 * а прыгнувший — выше
 */
const STRIKE = { bottom: 24, height: 14 }

/** Насколько вперёд, px, скелет смотрит, куда ступить */
const STEP_AHEAD = 3

/** Можно ли ступить в место area: оно свободно, и под ним есть земля */
export type CanWalk = (area: Box, walker: Skeleton) => boolean

/**
 * Скелет-воин. Увидев героя, идёт к нему, останавливается на расстоянии удара и бьёт нагинатой:
 * замах (огонь в глазницах вспыхивает) → широкий удар → пауза. С края не сходит, в стены
 * не упирается. Убитый рассыпается на кости
 */
export class Skeleton extends Enemy {
  protected readonly fsm = new StateMachine<SkeletonAction | EnemyState>(
    {
      ...this.commonStates<SkeletonAction>(),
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
      windup: { enter: () => this.play("windup") },
      strike: {
        enter: () => this.play("strike"),
        exit: () => {
          this.hitLeft = 0
        },
        update: () => (this.anims.isPlaying ? undefined : "idle"),
      },
      rise: {
        enter: () => {
          this.body.enable = false
          this.anims.playReverse("die")
        },
        exit: () => {
          this.body.enable = true
        },
        update: () => (this.anims.isPlaying ? undefined : "idle"),
      },
    },
    "idle",
  )
  private readonly canWalk: CanWalk
  /** Сколько мс ещё ранит клинок */
  private hitLeft = 0

  constructor(scene: Phaser.Scene, x: number, y: number, canWalk: CanWalk) {
    super(scene, x, y, ASSETS.skeleton, BODY, tuning)
    this.canWalk = canWalk
  }

  /** Подняться из костей. Пока он встаёт, до него не дотронуться */
  rise(): void {
    this.fsm.transition("rise")
  }

  get strikeArea(): Box | null {
    if (this.hitLeft <= 0) return null
    return strikeArea(
      {
        x: this.x,
        feetY: this.body.bottom - STRIKE.bottom,
        facing: this.facing,
      },
      tuning.reach,
      STRIKE.height,
    )
  }

  spendStrike(): void {
    this.hitLeft = 0
  }

  protected act(delta: number, target: EnemyTarget | null): void {
    this.hitLeft -= delta
    const { state } = this.fsm
    if (state === "rise") return
    const free = state === "idle" || state === "walk"
    if (target && free) this.faceTowards(target.x)

    const distance = target ? Math.abs(target.x - this.x) : Infinity
    const inReach = distance <= tuning.strikeDistance
    const step =
      state === "strike" ? null : this.timer.update(delta, inReach, tuning)
    if (step === "windUp") this.fsm.transition("windup")
    if (step === "release") {
      this.hitLeft = tuning.hitMs
      this.fsm.transition("strike")
    }

    const walks = free && !step && target !== null && !inReach && this.canStep()
    this.setVelocityX(walks ? this.facing * tuning.walkSpeed : 0)
    if (free && !step) {
      const next = walks ? "walk" : "idle"
      if (next !== state) this.fsm.transition(next)
    }
  }

  /** Впереди свободно, и там есть на чём стоять */
  private canStep(): boolean {
    const { left, right, top, bottom } = this.body
    const ahead =
      this.facing > 0
        ? { left: right, right: right + STEP_AHEAD }
        : { left: left - STEP_AHEAD, right: left }
    return this.canWalk({ ...ahead, top, bottom }, this)
  }
}
