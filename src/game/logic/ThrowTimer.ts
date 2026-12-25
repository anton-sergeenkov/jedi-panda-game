export interface ThrowTiming {
  firstThrowDelayMs: number
  cooldownMinMs: number
  cooldownMaxMs: number
  windUpMs: number
}

/** Что делать в этом кадре: начать замах, бросить кинжал или ничего */
export type ThrowStep = "windUp" | "release" | null

/**
 * Когда противник кидает кинжал. Заметив героя, ждёт firstThrowDelayMs, затем замах
 * windUpMs и бросок; следующий замах — через случайную паузу cooldownMinMs…cooldownMaxMs.
 * Если герой скрылся, начатый замах всё равно доводится до броска, а пауза продолжает идти.
 * Сбить замах может только удар (interrupt).
 */
export class ThrowTimer {
  private readonly random: () => number
  /** Сколько ещё ждать до замаха */
  private wait = 0
  /** Сколько осталось замаха; null — замаха нет */
  private windUpLeft: number | null = null
  private sawTarget = false

  /** random — генератор 0…1, в тестах подменяется */
  constructor(random: () => number = Math.random) {
    this.random = random
  }

  get windingUp(): boolean {
    return this.windUpLeft !== null
  }

  /** Сбить замах: кинжал не полетит, следующий замах — не раньше чем через delayMs */
  interrupt(delayMs: number): void {
    this.windUpLeft = null
    this.wait = Math.max(this.wait, delayMs)
  }

  /** Вызывать каждый кадр. targetVisible — герой в зоне видимости */
  update(
    deltaMs: number,
    targetVisible: boolean,
    timing: ThrowTiming,
  ): ThrowStep {
    if (this.windUpLeft !== null) {
      this.windUpLeft -= deltaMs
      if (this.windUpLeft > 0) return null
      this.windUpLeft = null
      this.wait =
        timing.cooldownMinMs +
        (timing.cooldownMaxMs - timing.cooldownMinMs) * this.random()
      return "release"
    }

    if (!targetVisible) {
      this.sawTarget = false
      // Пауза идёт и без героя: иначе при новой встрече пришлось бы ждать её остаток
      this.wait -= deltaMs
      return null
    }
    // Только что заметил: сразу не бросает, даже если пауза после прошлого броска прошла
    if (!this.sawTarget) {
      this.sawTarget = true
      this.wait = Math.max(this.wait, timing.firstThrowDelayMs)
    }
    this.wait -= deltaMs
    if (this.wait > 0) return null
    this.windUpLeft = timing.windUpMs
    return "windUp"
  }
}
