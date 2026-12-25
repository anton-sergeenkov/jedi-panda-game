import Phaser from "phaser"
import { ASSETS } from "../constants"

/** Хитбокс уже картинки 17×7: задевают клинок и рукоять, а не кольцо и контур */
const BODY = { width: 10, height: 3 }

/**
 * Отбитый кинжал отлетает от героя по дуге: скорость назад и вверх, px/с, и вращение, °/с.
 * lifeMs — предел на случай, если под ним пропасть и упасть ему некуда
 */
const DEFLECTED = { speedX: 150, speedY: 250, spin: 1080, lifeMs: 1500 }

/**
 * Летящий кинжал разбойника. Меч может его отбить: тогда кинжал отлетает, крутясь, и больше
 * не ранит. Кинжалы живут в пуле (Arcade Group): после попадания, удара о землю или стену
 * и на пределе дальности кинжал выключается и ждёт следующего броска.
 */
export class Dagger extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body

  private startX = 0
  private range = 0
  /** Сколько мс ещё лететь отбитому; null — кинжал не отбит */
  private deflectedLeft: number | null = null

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, ASSETS.dagger)
  }

  /** Летит и может ранить: не в пуле и не отбит */
  get harmful(): boolean {
    return this.active && this.deflectedLeft === null
  }

  /** Бросок из точки x, y; direction: 1 — вправо, −1 — влево */
  fire(
    x: number,
    y: number,
    direction: number,
    speed: number,
    range: number,
  ): void {
    // В прошлый раз кинжал могли отбить: он крутился и падал за спинами. Угол вернуть
    // до enableBody — по нему считается место хитбокса
    this.deflectedLeft = null
    this.setAngle(0).setToTop()
    this.enableBody(true, x, y, true, true)
    this.body.setAllowGravity(false)
    this.body.setSize(BODY.width, BODY.height)
    this.setFlipX(direction < 0)
    this.setVelocity(direction * speed, 0)
    this.startX = x
    this.range = range
  }

  /** Отбит мечом: отлетает в сторону direction (1 — вправо, −1 — влево) и больше не ранит */
  deflect(direction: number): void {
    this.deflectedLeft = DEFLECTED.lifeMs
    this.body.setAllowGravity(true)
    this.setVelocity(direction * DEFLECTED.speedX, -DEFLECTED.speedY)
    this.setAngularVelocity(direction * DEFLECTED.spin)
  }

  /** Убрать кинжал в пул */
  stop(): void {
    this.disableBody(true, true)
  }

  /** Вызывает группа (runChildUpdate) */
  update(_time: number, delta: number): void {
    if (!this.active) return
    if (this.deflectedLeft === null) {
      if (Math.abs(this.x - this.startX) > this.range) this.stop()
      return
    }
    this.deflectedLeft -= delta
    if (this.deflectedLeft <= 0) this.stop()
  }
}
