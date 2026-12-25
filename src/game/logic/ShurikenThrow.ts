export interface ShurikenThrowTiming {
  windUpMs: number
  recoverMs: number
  bufferMs: number
}

/** Замах и возврат руки. Сюрикен вылетает между ними */
export type ThrowPhase = "windUp" | "recover"

/** Что случилось в этом кадре: начался замах, сюрикен вылетел или ничего */
export type ShurikenStep = "windUp" | "release" | null

/**
 * Бросок сюрикена: короткий замах, сюрикен вылетает, рука возвращается. Следующий бросок —
 * когда она вернулась. Нажатие чуть раньше срока не теряется.
 */
export class ShurikenThrow {
  /** Сколько длится бросок; null — броска нет */
  private elapsed: number | null = null
  private released = false
  private sincePressed = Infinity
  /** Какая доля фазы прошла, 0…1 */
  private progress = 0

  get throwing(): boolean {
    return this.elapsed !== null
  }

  get phase(): ThrowPhase {
    return this.released ? "recover" : "windUp"
  }

  /** Рука занесена, сюрикен ещё в ней */
  get windingUp(): boolean {
    return this.throwing && !this.released
  }

  /**
   * Вызывать каждый кадр. ready — бросить можно: рука свободна и сюрикены есть. Пока нельзя,
   * нажатие помнится bufferMs
   */
  update(
    deltaMs: number,
    pressed: boolean,
    ready: boolean,
    timing: ShurikenThrowTiming,
  ): ShurikenStep {
    this.sincePressed = pressed ? 0 : this.sincePressed + deltaMs

    if (this.elapsed !== null) {
      this.elapsed += deltaMs
      if (!this.released) {
        this.progress = Math.min(1, this.elapsed / timing.windUpMs)
        if (this.elapsed < timing.windUpMs) return null
        this.released = true
        this.progress = 0
        return "release"
      }
      this.progress = (this.elapsed - timing.windUpMs) / timing.recoverMs
      if (this.progress < 1) return null
      this.elapsed = null
    }

    if (!ready || this.sincePressed > timing.bufferMs) return null
    this.elapsed = 0
    this.released = false
    this.progress = 0
    this.sincePressed = Infinity
    return "windUp"
  }

  /** Опустить руку раньше времени, если сюрикен уже вылетел. Запомненное нажатие остаётся */
  lowerHand(): void {
    if (this.released) this.elapsed = null
  }

  /** Прервать бросок: героя ранили или он ударил мечом. Запомненное нажатие тоже забывается */
  cancel(): void {
    this.elapsed = null
    this.sincePressed = Infinity
  }

  /** Номер кадра анимации, с нуля. counts — сколько кадров в каждой фазе */
  frame(counts: Record<ThrowPhase, number>): number {
    const first = this.released ? counts.windUp : 0
    const count = counts[this.phase]
    return first + Math.min(count - 1, Math.floor(this.progress * count))
  }
}
