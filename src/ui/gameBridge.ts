import { EventBus } from "../game/EventBus"
import { useGameStore, type Screen } from "../store/gameStore"

// Команды интерфейса игре. Экран здесь не меняется: его переключат события игры

export function startLevel(): void {
  EventBus.emit("startLevel")
}

export function resumeLevel(): void {
  EventBus.emit("resumeLevel")
}

export function restartLevel(): void {
  EventBus.emit("restartLevel")
}

export function quitToMenu(): void {
  EventBus.emit("quitLevel")
}

/** События игры → экран интерфейса. Возвращает функцию отписки */
export function listenToGame(): () => void {
  const show = (screen: Screen) => () =>
    useGameStore.getState().setScreen(screen)
  const unsubscribe = [
    EventBus.on("ready", show("menu")),
    EventBus.on("levelStarted", show("playing")),
    EventBus.on("levelPaused", show("paused")),
    EventBus.on("levelResumed", show("playing")),
    EventBus.on("levelStopped", show("menu")),
    EventBus.on("levelFailed", show("gameOver")),
    EventBus.on("levelCompleted", show("victory")),
  ]
  return () => unsubscribe.forEach((off) => off())
}
