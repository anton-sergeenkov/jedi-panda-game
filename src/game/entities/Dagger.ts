import type Phaser from "phaser"
import { ASSETS } from "../constants"
import { Projectile } from "./Projectile"

/** Хитбокс уже картинки 17×7: задевают клинок и рукоять, а не кольцо и контур */
const BODY = { width: 10, height: 3 }

/** Отбитый кинжал отлетает от героя по дуге: скорость назад и вверх, px/с, и вращение, °/с */
const DEFLECTED = { speedX: 150, speedY: 250, spin: 1080 }

/**
 * Кинжал разбойника. Его может отбить меч, а под щитом он отскакивает сам: тогда кинжал отлетает,
 * крутясь, и больше не ранит.
 */
export class Dagger extends Projectile {
  private deflected = false

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, ASSETS.dagger)
  }

  /** Летит и может ранить: не в пуле и не отбит */
  get harmful(): boolean {
    return this.active && !this.deflected
  }

  fire(
    x: number,
    y: number,
    direction: number,
    speed: number,
    range: number,
  ): void {
    // В прошлый раз кинжал могли отбить: он крутился и падал за спинами. Угол вернуть
    // до включения тела — по нему считается место хитбокса
    this.deflected = false
    this.setAngle(0).setToTop()
    super.fire(x, y, direction, speed, range)
    this.body.setSize(BODY.width, BODY.height)
  }

  /** Отбит: отлетает в сторону direction (1 — вправо, −1 — влево) и больше не ранит */
  deflect(direction: number): void {
    this.deflected = true
    this.body.setAllowGravity(true)
    this.setVelocity(direction * DEFLECTED.speedX, -DEFLECTED.speedY)
    this.setAngularVelocity(direction * DEFLECTED.spin)
  }
}
