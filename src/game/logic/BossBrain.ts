/** Чем босс нападает: широкий взмах, удар сверху, призрачные огни издали и удар с неба */
type Attack = "sweep" | "slam" | "fires" | "plunge"
/** step — отступить: исчезнуть и появиться поодаль от героя */
export type BossMove = Attack | "step"

export interface BossSituation {
  /** Мечом до героя можно достать */
  near: boolean
  /** Фаза боя, с 1: чем дальше, тем больше приёмов */
  phase: number
}

/** Пауза между приёмами, мс: пока герой рядом и пока он далеко */
export interface BossPause {
  near: number
  far: number
}

/** Как часто босс выбирает приём. Важно только отношение чисел; 0 — не выбирает */
type Weights = Record<Attack, number>

const NEAR: Weights = { sweep: 4, slam: 3, fires: 0, plunge: 2 }
const FAR: Weights = { sweep: 0, slam: 0, fires: 4, plunge: 3 }

const ATTACKS: readonly Attack[] = ["sweep", "slam", "fires", "plunge"]

/** С какой фазы доступен приём */
const FROM_PHASE: Partial<Record<Attack, number>> = { plunge: 2 }

/** Столько раз подряд приём может повториться */
const MAX_REPEATS = 2

/**
 * Выбирает, что босс сделает дальше: вблизи бьёт мечом, издали колдует. Между приёмами — пауза,
 * в ней он подходит к герою. Рядом она короче: подошедшего босс встречает ударом
 */
export class BossBrain {
  private readonly random: () => number
  private pause: BossPause = { near: 0, far: 0 }
  /** Сколько мс уже длится пауза */
  private rested = 0
  private last: Attack | null = null
  private repeats = 0
  /** Что сделает, как только освободится, без паузы и выбора */
  private planned: BossMove | null = null

  /** random — генератор 0…1, в тестах подменяется */
  constructor(random: () => number = Math.random) {
    this.random = random
  }

  /** Приём закончен: следующий — после паузы */
  rest(pause: BossPause): void {
    this.pause = pause
    this.rested = 0
  }

  /** Следующим будет этот приём */
  plan(move: BossMove): void {
    this.planned = move
  }

  /** Босс потерял сердце: chance — вероятность, 0…1, что он отступит. Задуманное раньше важнее */
  wounded(chance: number): void {
    if (!this.planned && this.random() < chance) this.plan("step")
  }

  /** Вызывать каждый кадр, пока босс свободен. Возвращает приём, который пора начать */
  update(deltaMs: number, situation: BossSituation): BossMove | null {
    const { planned, pause } = this
    if (planned) {
      this.planned = null
      return planned
    }
    this.rested += deltaMs
    const ready = this.rested >= (situation.near ? pause.near : pause.far)
    return ready ? this.choose(situation) : null
  }

  private choose({ near, phase }: BossSituation): Attack {
    const weights = near ? NEAR : FAR
    const weight = (move: Attack) => {
      if (phase < (FROM_PHASE[move] ?? 1)) return 0
      return weights[move]
    }
    // Повторяется приём, только если больше выбрать нечего: в первой фазе издали он один
    const possible = ATTACKS.filter((move) => weight(move) > 0)
    const fresh = possible.filter(
      (move) => move !== this.last || this.repeats < MAX_REPEATS,
    )
    const options = fresh.length > 0 ? fresh : possible

    const total = options.reduce((sum, move) => sum + weight(move), 0)
    let roll = this.random() * total
    const move =
      options.find((option) => (roll -= weight(option)) < 0) ?? options[0]

    this.repeats = move === this.last ? this.repeats + 1 : 1
    this.last = move
    return move
  }
}

/**
 * Фаза боя: первая, пока здоровья больше всех порогов, и на одну больше за каждый пройденный.
 * С новой фазой босс поднимает щит
 */
export function bossPhase(
  health: number,
  thresholds: readonly number[],
): number {
  return 1 + thresholds.filter((threshold) => health <= threshold).length
}
