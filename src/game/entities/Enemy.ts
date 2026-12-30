import Phaser from "phaser"
import { AttackTimer } from "../logic/AttackTimer"
import { Health } from "../logic/Health"
import type { State } from "../logic/StateMachine"
import type { Box } from "../logic/strikeArea"
import { HitFlash } from "./HitFlash"

/** Состояния, общие для всех противников. Совпадают с тегами анимаций */
export type EnemyState = "idle" | "hurt" | "die"

/** Кого ищет противник — героя */
export interface EnemyTarget {
  x: number
  /** Высота поверхности, на которой стоит герой; в прыжке — той, с которой он прыгнул */
  groundY: number
}

/** Числа из tuning.ts, которые есть у каждого противника */
export interface EnemyTuning {
  maxHealth: number
  hitStunMs: number
  sightRangeX: number
  sightRangeY: number
}

export interface EnemyBody {
  width: number
  height: number
  offsetX: number
  offsetY: number
}

/**
 * Противник: стоит на земле и видит героя, только если тот рядом и на том же уровне. Он твёрдый:
 * сквозь живого не пройти, можно только перепрыгнуть. Удар меча или попадание сюрикена сбивает
 * замах, последнее — убивает: тело остаётся лежать до конца уровня, и герой проходит по нему.
 * Как противник нападает, решают наследники.
 *
 * Точка привязки спрайта — ноги (низ кадра по центру): так противника удобно ставить точкой
 * на поверхность земли в Tiled
 */
export abstract class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body

  /** Автомат наследника: общие состояния и его собственные */
  protected abstract readonly fsm: {
    transition: (to: EnemyState) => void
    update: (dt: number) => void
  }
  protected readonly timer = new AttackTimer()

  protected readonly health: Health
  protected readonly hitFlash = new HitFlash(this)

  private readonly tuning: EnemyTuning
  /** Сколько мс ещё приходит в себя после удара */
  private stunLeft = 0

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    texture: string,
    hitbox: EnemyBody,
    tuning: EnemyTuning,
  ) {
    super(scene, x, y, texture)
    this.tuning = tuning
    this.health = new Health(tuning.maxHealth)
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setOrigin(0.5, 1)
    this.body
      .setSize(hitbox.width, hitbox.height)
      .setOffset(hitbox.offsetX, hitbox.offsetY)
    // Препятствие: герой его не сдвигает и не проходит сквозь него (collider в Level)
    this.body.setImmovable(true)
    this.anims.createFromAseprite(texture)
  }

  get dead(): boolean {
    return this.health.dead
  }

  /** Сквозь него не пройти. false — герой проходит насквозь */
  get solid(): boolean {
    return true
  }

  /** Сейчас его не ранить: удары отскакивают */
  get guarded(): boolean {
    return false
  }

  /** Куда достаёт его оружие в этом кадре; null — оно не ранит */
  get strikeArea(): Box | null {
    return null
  }

  /** Оружие достало героя: больше этот удар не ранит */
  spendStrike(): void {}

  /** Направление взгляда: 1 — вправо, −1 — влево */
  get facing(): number {
    return this.flipX ? -1 : 1
  }

  /** Смотреть в сторону точки x */
  faceTowards(x: number): void {
    this.setFlipX(x < this.x)
  }

  /**
   * Удар меча или попадание сюрикена; fromX — откуда оно пришло: туда противник повернётся,
   * а упадёт в другую сторону. Возвращает true, если оно ранило
   */
  hurt(fromX: number): boolean {
    if (!this.health.hit(0)) return false
    this.faceTowards(fromX)
    this.hitFlash.start()
    if (this.dead) this.die()
    else this.stun(this.tuning.hitStunMs)
    return true
  }

  /** Погибнуть сразу, без удара */
  perish(): void {
    if (this.dead) return
    this.health.exhaust()
    this.die()
  }

  /** target — герой или null, если на него больше не смотрим (поражение) */
  update(_time: number, delta: number, target: EnemyTarget | null): void {
    this.hitFlash.update(delta)
    if (this.dead) return
    this.stunLeft = Math.max(0, this.stunLeft - delta)

    // Приземлился — тяжесть больше не нужна. Если её оставить, Phaser считает противника
    // прижатым к земле и выталкивает героя, упавшего ему на голову, дважды: тот подскакивает
    if (this.body.blocked.down) this.body.setAllowGravity(false)

    this.act(delta, target && this.sees(target) ? target : null)
    this.fsm.update(delta / 1000)
  }

  /** Тело остаётся без хитбокса: герой проходит по нему, меч и кинжалы его не задевают */
  protected die(): void {
    this.disableBody()
    this.fsm.transition("die")
  }

  /** Выбить из колеи на ms: замах сбит, противник приходит в себя */
  protected stun(ms: number): void {
    this.stunLeft = ms
    this.timer.interrupt(ms)
    this.fsm.transition("hurt")
  }

  /** Общие состояния. Наследник добавляет к ним свои: их имена — S */
  protected commonStates<S extends string>(): Record<
    EnemyState,
    State<S | EnemyState>
  > {
    return {
      idle: { enter: () => this.play({ key: "idle", repeat: -1 }) },
      hurt: {
        enter: () => this.play("hurt"),
        update: () => (this.stunned ? undefined : "idle"),
      },
      // Падает и остаётся лежать: последний кадр держится до конца уровня
      die: { enter: () => this.play("die") },
    }
  }

  /** Ход противника. target — герой, если его видно */
  protected abstract act(delta: number, target: EnemyTarget | null): void

  /** Приходит в себя после удара */
  protected get stunned(): boolean {
    return this.stunLeft > 0
  }

  /** Видит рядом и только на своём уровне: на платформе выше или ниже — нет */
  private sees({ x, groundY }: EnemyTarget): boolean {
    return (
      Math.abs(x - this.x) <= this.tuning.sightRangeX &&
      Math.abs(groundY - this.body.bottom) <= this.tuning.sightRangeY
    )
  }
}
