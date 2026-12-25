import type Phaser from "phaser"
import { ASSETS } from "../constants"

/** Искры там, где меч достал врага или отбил кинжал. Проигрываются один раз и исчезают */
export function showHitSparks(scene: Phaser.Scene, x: number, y: number): void {
  const sparks = scene.add.sprite(x, y, ASSETS.hit)
  sparks.anims.createFromAseprite(ASSETS.hit)
  sparks.play("hit").once("animationcomplete", () => sparks.destroy())
}
