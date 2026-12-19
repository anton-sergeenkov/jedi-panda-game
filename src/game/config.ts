import Phaser from "phaser"
import { GAME_HEIGHT, GAME_WIDTH } from "./constants"
import { pixelZoom } from "./logic/pixelZoom"
import { Boot } from "./scenes/Boot"
import { Hud } from "./scenes/Hud"
import { Level } from "./scenes/Level"
import { Preload } from "./scenes/Preload"
import { Title } from "./scenes/Title"
import { playerTuning } from "./tuning"

/** Хитбоксы Arcade Physics: открыть игру с ?debug в адресе */
const debug = new URLSearchParams(window.location.search).has("debug")

/** Целый масштаб под текущее окно (см. pixelZoom) */
export function currentZoom(): number {
  return pixelZoom(
    window.innerWidth,
    window.innerHeight,
    window.devicePixelRatio,
    GAME_WIDTH,
    GAME_HEIGHT,
  )
}

export function createGameConfig(
  parent: HTMLElement,
): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    backgroundColor: "#16132a",
    // Пиксель-арт: текстуры без сглаживания, координаты округляются до целых пикселей
    pixelArt: true,
    scale: {
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
      // Без автоподгонки: масштаб — целый множитель, его обновляет startGame при resize
      mode: Phaser.Scale.NONE,
      zoom: currentZoom(),
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: "arcade",
      arcade: { gravity: { x: 0, y: playerTuning.gravity }, debug },
    },
    input: { gamepad: true },
    scene: [Boot, Preload, Title, Level, Hud],
  }
}
