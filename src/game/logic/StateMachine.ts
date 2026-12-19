/** Одно состояние автомата. update возвращает имя следующего состояния, если нужен переход */
export interface State<S extends string> {
  enter?: (from: S | null) => void
  update?: (dt: number) => S | void
  exit?: (to: S) => void
}

/**
 * Конечный автомат для игрока и врагов: idle, run, jump, attack, hurt…
 * Каждое состояние само решает, когда из него выходить.
 */
export class StateMachine<S extends string> {
  private readonly states: Record<S, State<S>>
  private current: S

  constructor(states: Record<S, State<S>>, initial: S) {
    this.states = states
    this.current = initial
    this.states[initial].enter?.(null)
  }

  get state(): S {
    return this.current
  }

  update(dt: number): void {
    const next = this.states[this.current].update?.(dt)
    if (next && next !== this.current) this.transition(next)
  }

  transition(to: S): void {
    const from = this.current
    this.states[from].exit?.(to)
    this.current = to
    this.states[to].enter?.(from)
  }
}
