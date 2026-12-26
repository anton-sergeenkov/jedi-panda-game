export interface AttackTiming {
  firstAttackDelayMs: number
  cooldownMinMs: number
  cooldownMaxMs: number
  windUpMs: number
}

/** Что делать в этом кадре: начать замах, ударить (бросить кинжал) или ничего */
export type AttackStep = "windUp" | "release" | null

/**
 * Когда противник бьёт или кидает кинжал. Как только герой оказался в досягаемости, ждёт
 * firstAttackDelayMs, затем замах windUpMs и удар; следующий замах — через случайную паузу
 * cooldownMinMs…cooldownMaxMs. Если герой ушёл, начатый замах всё равно доводится до удара,
 * а пауза продолжает идти. Сбить замах может только удар героя (interrupt).
 */
export class AttackTimer {
  private readonly random: () => number
  /** Сколько ещё ждать до замаха */
  private wait = 0
  /** Сколько осталось замаха; null — замаха нет */
  private windUpLeft: number | null = null
  private hadTarget = false

  /** random — генератор 0…1, в тестах подменяется */
  constructor(random: () => number = Math.random) {
    this.random = random
  }

  get windingUp(): boolean {
    return this.windUpLeft !== null
  }

  /** Сбить замах: удара не будет, следующий замах — не раньше чем через delayMs */
  interrupt(delayMs: number): void {
    this.windUpLeft = null
    this.wait = Math.max(this.wait, delayMs)
  }

  /** Вызывать каждый кадр. inReach — героя видно и до него можно достать */
  update(deltaMs: number, inReach: boolean, timing: AttackTiming): AttackStep {
    if (this.windUpLeft !== null) {
      this.windUpLeft -= deltaMs
      if (this.windUpLeft > 0) return null
      this.windUpLeft = null
      this.wait =
        timing.cooldownMinMs +
        (timing.cooldownMaxMs - timing.cooldownMinMs) * this.random()
      return "release"
    }

    if (!inReach) {
      this.hadTarget = false
      // Пауза идёт и без героя: иначе при новой встрече пришлось бы ждать её остаток
      this.wait -= deltaMs
      return null
    }
    // Только что заметил: сразу не бьёт, даже если пауза после прошлого удара прошла
    if (!this.hadTarget) {
      this.hadTarget = true
      this.wait = Math.max(this.wait, timing.firstAttackDelayMs)
    }
    this.wait -= deltaMs
    if (this.wait > 0) return null
    this.windUpLeft = timing.windUpMs
    return "windUp"
  }
}
