import Phaser from "phaser"
import { SCENES } from "../constants"

/**
 * HUD поверх уровня: здоровье, жизни, счёт. Работает параллельно с Level
 * и не двигается вместе с камерой. Пока — только название уровня;
 * текст заменится на bitmap-шрифт, когда появится пиксельный шрифт.
 */
export class Hud extends Phaser.Scene {
  constructor() {
    super(SCENES.hud)
  }

  create(): void {
    this.add.text(8, 6, "Уровень 1 · Бамбуковый храм", {
      fontFamily: "monospace",
      fontSize: "10px",
      color: "#e8e4dc",
    })
  }
}
