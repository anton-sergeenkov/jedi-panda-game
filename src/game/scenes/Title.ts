import Phaser from "phaser"
import { ASSETS, GAME_HEIGHT, GAME_WIDTH, SCENES } from "../constants"
import { pingPong } from "../logic/pingPong"
import { createLevelMap } from "../systems/levelMap"
import { DUSK_LAYERS, Parallax } from "../systems/Parallax"

/** Скорость камеры заставки, пикселей в секунду */
const PAN_SPEED = 20

/** Заставка за главным меню React: камера медленно едет по первому уровню туда и обратно */
export class Title extends Phaser.Scene {
  private parallax!: Parallax
  private elapsed = 0
  private panLength = 0

  constructor() {
    super(SCENES.title)
  }

  create(): void {
    this.elapsed = 0
    this.parallax = new Parallax(this, DUSK_LAYERS)
    const { map, addFrontDecor } = createLevelMap(this, ASSETS.level01)
    addFrontDecor()
    this.panLength = Math.max(0, map.widthInPixels - GAME_WIDTH)
    this.cameras.main.scrollY = Math.max(0, map.heightInPixels - GAME_HEIGHT)
  }

  update(_time: number, delta: number): void {
    this.elapsed += delta
    const scrollX = Math.round(
      pingPong((this.elapsed / 1000) * PAN_SPEED, this.panLength),
    )
    this.cameras.main.scrollX = scrollX
    this.parallax.update(scrollX)
  }
}
