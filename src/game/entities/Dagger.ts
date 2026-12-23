import Phaser from "phaser"
import { ASSETS } from "../constants"

/** Хитбокс уже картинки 14×7: задевают клинок и рукоять, а не кольцо и контур */
const BODY = { width: 10, height: 3 }

/**
 * Летящий кинжал разбойника. Кинжалы живут в пуле (Arcade Group): после попадания,
 * удара о стену или на пределе дальности кинжал выключается и ждёт следующего броска.
 */
export class Dagger extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.Body

  private startX = 0
  private range = 0

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, ASSETS.dagger)
  }

  /** Бросок из точки x, y; direction: 1 — вправо, −1 — влево */
  fire(
    x: number,
    y: number,
    direction: number,
    speed: number,
    range: number,
  ): void {
    this.enableBody(true, x, y, true, true)
    this.body.setAllowGravity(false)
    this.body.setSize(BODY.width, BODY.height)
    this.setFlipX(direction < 0)
    this.setVelocity(direction * speed, 0)
    this.startX = x
    this.range = range
  }

  /** Убрать кинжал в пул */
  stop(): void {
    this.disableBody(true, true)
  }

  /** Вызывает группа (runChildUpdate) */
  update(): void {
    if (this.active && Math.abs(this.x - this.startX) > this.range) this.stop()
  }
}
