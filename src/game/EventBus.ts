import Phaser from "phaser"

/**
 * События между игрой (Phaser) и интерфейсом (React).
 *
 * Интерфейс шлёт команды, а экран меняет только по событиям игры о том,
 * что уже произошло. Phaser применяет паузу и смену сцен в следующем кадре,
 * и если бы интерфейс менял экран сразу, он мог бы разойтись с игрой.
 */
export type GameEvents = {
  // Игра → UI: что произошло
  /** Ассеты загружены, можно показывать меню */
  ready: []
  levelStarted: []
  /** Пауза по Esc или при сворачивании вкладки */
  levelPaused: []
  levelResumed: []
  /** Уровень закрыт, игрок в главном меню */
  levelStopped: []
  /** Поражение: герой пропустил последнее попадание, игра замерла */
  levelFailed: []
  /** Победа: герой одолел босса или дошёл до финиша */
  levelCompleted: []

  // UI → игра: команды
  startLevel: []
  resumeLevel: []
  /** Начать уровень заново после поражения или победы */
  restartLevel: []
  quitLevel: []
}

class TypedEventBus<Events extends Record<string, unknown[]>> {
  private readonly emitter = new Phaser.Events.EventEmitter()

  /** Подписка на событие. Возвращает функцию отписки */
  on<K extends keyof Events & string>(
    event: K,
    listener: (...args: Events[K]) => void,
  ): () => void {
    this.emitter.on(event, listener)
    return () => {
      this.emitter.off(event, listener)
    }
  }

  emit<K extends keyof Events & string>(event: K, ...args: Events[K]): void {
    this.emitter.emit(event, ...args)
  }
}

/** Единственный канал связи React ↔ Phaser */
export const EventBus = new TypedEventBus<GameEvents>()
