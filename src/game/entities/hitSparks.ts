import type Phaser from "phaser"
import { ASSETS } from "../constants"

/**
 * Искры там, где меч достал врага или отбил кинжал. Проигрываются один раз и исчезают.
 * block — холодные: удар отбил призрачный щит
 */
export function showHitSparks(
  scene: Phaser.Scene,
  x: number,
  y: number,
  tag: "hit" | "block" = "hit",
): void {
  const sparks = scene.add.sprite(x, y, ASSETS.hit)
  sparks.anims.createFromAseprite(ASSETS.hit)
  sparks.play(tag).once("animationcomplete", () => sparks.destroy())
}
