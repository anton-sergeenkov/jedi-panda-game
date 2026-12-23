import type Phaser from "phaser"
import { SCENES } from "./constants"
import { EventBus } from "./EventBus"
import { Level } from "./scenes/Level"

/**
 * Выполняет команды интерфейса. Команда, которая сейчас неприменима
 * (например, «продолжить», пока пауза ещё не встала), просто ничего не делает:
 * интерфейс всё равно узнает настоящее состояние из событий игры.
 * Возвращает функцию отписки.
 */
export function bindGameFlow(game: Phaser.Game): () => void {
  const unsubscribe = [
    EventBus.on("startLevel", () => {
      game.scene.stop(SCENES.title)
      game.scene.start(SCENES.level)
    }),
    EventBus.on("resumeLevel", () => game.scene.resume(SCENES.level)),
    EventBus.on("restartLevel", () => {
      const level = game.scene.getScene(SCENES.level)
      if (level instanceof Level) level.restart()
    }),
    EventBus.on("quitLevel", () => {
      game.scene.stop(SCENES.level)
      game.scene.start(SCENES.title)
    }),
  ]
  return () => unsubscribe.forEach((off) => off())
}
