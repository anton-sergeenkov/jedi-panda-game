export interface StrikeTiming {
  windUpMs: number
  hitMs: number
  recoverMs: number
  intervalMs: number
  bufferMs: number
}

/** Замах, удар и возврат меча в стойку. Ранит клинок только в фазе hit */
export type StrikePhase = "windUp" | "hit" | "recover"

/** Куда рубит: сверху вниз или снизу вверх */
export type Cut = "down" | "up"

/**
 * Удары мечом. Если нажимать снова, они идут серией: следующий прерывает возврат меча и рубит
 * в другую сторону — оттуда, где кончился прошлый. Нажатие чуть раньше срока не теряется.
 */
export class SwordStrike {
  /** Сколько длится удар; null — удара нет */
  private elapsed: number | null = null
  private sincePressed = Infinity
  private currentCut: Cut = "down"
  private currentPhase: StrikePhase = "windUp"
  /** Какая доля фазы прошла, 0…1 */
  private progress = 0
  private dangerous = false

  get striking(): boolean {
    return this.elapsed !== null
  }

  get cut(): Cut {
    return this.currentCut
  }

  get phase(): StrikePhase {
    return this.currentPhase
  }

  /** Клинок ранит в этом кадре */
  get harmful(): boolean {
    return this.dangerous
  }

  /**
   * Вызывать каждый кадр. firstCut — с какого удара начать серию. free — руки свободны: пока
   * нет, нажатие только помнится. Возвращает true, если в этом кадре начался удар: первый
   * или следующий в серии
   */
  update(
    deltaMs: number,
    pressed: boolean,
    firstCut: Cut,
    timing: StrikeTiming,
    free = true,
  ): boolean {
    this.sincePressed = pressed ? 0 : this.sincePressed + deltaMs

    const hitEnd = timing.windUpMs + timing.hitMs
    const total = hitEnd + timing.recoverMs
    const before = this.elapsed
    const now = before === null ? null : before + deltaMs
    // Если кадр длинный, фаза удара могла целиком пройти между двумя вызовами: она тоже ранит
    this.dangerous =
      before !== null &&
      now !== null &&
      now >= timing.windUpMs &&
      before < hitEnd

    const ready =
      free && (now === null || now >= Math.min(timing.intervalMs, total))
    if (ready && this.sincePressed <= timing.bufferMs) {
      this.sincePressed = Infinity
      this.dangerous = false
      this.currentCut =
        now === null ? firstCut : this.currentCut === "down" ? "up" : "down"
      this.show(0, timing)
      return true
    }

    if (now === null || now >= total) this.elapsed = null
    else this.show(now, timing)
    return false
  }

  /** Прервать удар: героя ранили. Запомненное нажатие тоже забывается */
  cancel(): void {
    this.elapsed = null
    this.sincePressed = Infinity
    this.dangerous = false
  }

  /** Номер кадра анимации, с нуля. counts — сколько кадров в каждой фазе */
  frame(counts: Record<StrikePhase, number>): number {
    const first = {
      windUp: 0,
      hit: counts.windUp,
      recover: counts.windUp + counts.hit,
    }[this.currentPhase]
    return first + Math.floor(this.progress * counts[this.currentPhase])
  }

  private show(elapsed: number, timing: StrikeTiming): void {
    this.elapsed = elapsed
    const hitEnd = timing.windUpMs + timing.hitMs
    if (elapsed < timing.windUpMs) {
      this.currentPhase = "windUp"
      this.progress = elapsed / timing.windUpMs
    } else if (elapsed < hitEnd) {
      this.currentPhase = "hit"
      this.progress = (elapsed - timing.windUpMs) / timing.hitMs
    } else {
      this.currentPhase = "recover"
      this.progress = (elapsed - hitEnd) / timing.recoverMs
    }
  }
}
