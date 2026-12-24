import Phaser from "phaser"
import { ASSETS } from "../constants"

/** За сколько пикселей до героя загорается фонарь: вспышку видно, пока герой не закрыл его собой */
const REACH = 48

/**
 * Контрольная точка — фонарь. Загорается, когда герой подошёл к нему, и больше не гаснет:
 * после падения в пропасть герой возвращается к последнему горящему фонарю. Точка привязки — низ
 * кадра по центру, как у разбойника. Не препятствие: герой проходит перед фонарём.
 */
export class Checkpoint extends Phaser.GameObjects.Sprite {
  private lit = false

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, ASSETS.checkpoint)
    scene.add.existing(this)
    this.setOrigin(0.5, 1)
    // Теги checkpoint.json: off — погашен, light — вспышка, lit — горит
    this.anims.createFromAseprite(ASSETS.checkpoint)
    this.play("off")
  }

  /** Герой подошёл к фонарю или уже прошёл мимо. Возвращает true один раз — когда фонарь загорелся */
  reach(heroX: number): boolean {
    if (this.lit || heroX < this.x - REACH) return false
    this.lit = true
    this.play("light").chain({ key: "lit", repeat: -1 })
    return true
  }
}
