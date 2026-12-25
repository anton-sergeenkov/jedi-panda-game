import type Phaser from "phaser"
import { ASSETS } from "../constants"
import { Projectile } from "./Projectile"

/** Хитбокс внутри картинки 13×13: задевает середина звезды, а не кончики лезвий */
const BODY = { width: 9, height: 7 }

/** Сюрикен героя: ранит разбойника и разбивает ящик */
export class Shuriken extends Projectile {
  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, ASSETS.shuriken)
    this.anims.createFromAseprite(ASSETS.shuriken)
  }

  fire(
    x: number,
    y: number,
    direction: number,
    speed: number,
    range: number,
  ): void {
    super.fire(x, y, direction, speed, range)
    this.body.setSize(BODY.width, BODY.height)
    this.play({ key: "spin", repeat: -1 })
  }
}
