/**
 * Здоровье: сколько попаданий ещё выдержит герой. После попадания — короткая
 * неуязвимость: герой успевает прийти в себя, а удары, пришедшие почти одновременно,
 * не снимают всё здоровье разом.
 */
export class Health {
  readonly max: number
  private value: number
  private invulnerableLeft = 0

  constructor(max: number) {
    this.max = max
    this.value = max
  }

  get current(): number {
    return this.value
  }

  get dead(): boolean {
    return this.value <= 0
  }

  /** Сколько мс ещё длится неуязвимость; 0 — уязвим */
  get invulnerableMs(): number {
    return this.invulnerableLeft
  }

  /** Попадание. Возвращает true, если оно засчитано: герой жив и не неуязвим */
  hit(invulnerableMs: number): boolean {
    if (this.dead || this.invulnerableLeft > 0) return false
    this.value -= 1
    this.invulnerableLeft = this.dead ? 0 : invulnerableMs
    return true
  }

  update(deltaMs: number): void {
    this.invulnerableLeft = Math.max(0, this.invulnerableLeft - deltaMs)
  }
}
