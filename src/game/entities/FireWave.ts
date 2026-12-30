import type Phaser from "phaser"
import { ASSETS } from "../constants"
import { Projectile } from "./Projectile"

/** Хитбокс внутри кадра 40×32, низ кадра — земля: гребень ниже прыжка и выше присевшего героя */
const BODY = { width: 16, height: 15, offsetX: 14, offsetY: 17 }

/**
 * Волна призрачного огня: бежит по земле до края арены или до первого ящика. Её можно только
 * перепрыгнуть
 */
export class FireWave extends Projectile {
  private fading = false

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, ASSETS.ghostWave)
    this.anims.createFromAseprite(ASSETS.ghostWave)
    this.setOrigin(0.5, 1)
  }

  get harmful(): boolean {
    return this.active && !this.fading
  }

  /** Побежать из точки x по земле на высоте groundY */
  roll(x: number, groundY: number, direction: number, speed: number): void {
    this.off("animationcomplete")
    this.fading = false
    this.fire(x, groundY, direction, speed, Infinity)
    this.body
      .setSize(BODY.width, BODY.height)
      .setOffset(BODY.offsetX, BODY.offsetY)
    this.play({ key: "roll", repeat: -1 })
  }

  /** Угаснуть на месте */
  fade(): void {
    if (!this.harmful) return
    this.fading = true
    this.body.stop()
    this.play("fade").once("animationcomplete", () => this.recycle())
  }
}
