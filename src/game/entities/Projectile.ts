import Phaser from "phaser"

/**
 * Летящее оружие: кинжал разбойника, сюрикен героя. Летит прямо и живёт в пуле (Arcade Group):
 * попав куда-нибудь или пролетев свою дальность, выключается и ждёт следующего броска.
 */
export class Projectile extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body

  private startX = 0
  private range = 0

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
    this.setFlipX(direction < 0)
    this.setVelocity(direction * speed, 0)
    this.startX = x
    this.range = range
  }

  /** Куда брошено: 1 — вправо, −1 — влево */
  get direction(): number {
    return this.flipX ? -1 : 1
  }

  /** Убрать в пул */
  recycle(): void {
    this.disableBody(true, true)
  }

  /**
   * Вызывает группа (runChildUpdate). Улетевшее далеко, упавшее в пропасть или вылетевшее за край
   * мира — в пул. Во время боя с боссом мир — это арена: снаружи в неё ничего не залетит
   */
  update(): void {
    if (!this.active) return
    const { left, right, bottom } = this.scene.physics.world.bounds
    if (
      Math.abs(this.x - this.startX) > this.range ||
      this.x < left ||
      this.x > right ||
      this.y > bottom
    )
      this.recycle()
  }
}
