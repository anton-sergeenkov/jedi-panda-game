import Phaser from "phaser"
import { SCENES } from "../constants"

/**
 * Первая сцена. Здесь будет загрузка того, что нужно самому экрану загрузки
 * (логотип, пиксельный шрифт). Пока сразу передаёт управление Preload.
 */
export class Boot extends Phaser.Scene {
  constructor() {
    super(SCENES.boot)
  }

  create(): void {
    this.scene.start(SCENES.preload)
  }
}
