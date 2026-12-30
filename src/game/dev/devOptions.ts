const START_AT_BOSS = "dev:start-at-boss"

/**
 * Галочки dev-панели: панель пишет, игра читает. Помнятся до закрытия вкладки, чтобы пережить
 * перезагрузку страницы. В production-сборке всегда выключены
 */
export const devOptions = {
  /** Начинать уровень сразу на арене босса */
  startAtBoss:
    import.meta.env.DEV && sessionStorage.getItem(START_AT_BOSS) !== null,
}

export function saveDevOptions(): void {
  if (devOptions.startAtBoss) sessionStorage.setItem(START_AT_BOSS, "1")
  else sessionStorage.removeItem(START_AT_BOSS)
}
