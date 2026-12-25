/**
 * Здоровье героя и противников: сколько попаданий ещё выдержит. У героя после потери сердца —
 * короткая неуязвимость: он успевает прийти в себя, а удары, пришедшие почти одновременно,
 * не снимают всё здоровье разом. Противнику она не нужна: каждый взмах меча ранит его один раз.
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

  /**
   * Попадание, после него — неуязвимость на invulnerableMs (0 — без неё). Возвращает true,
   * если оно засчитано: до него здоровье было и неуязвимость кончилась
   */
  hit(invulnerableMs: number): boolean {
    if (this.dead || this.invulnerableLeft > 0) return false
    this.lose(invulnerableMs)
    return true
  }

  /** Потерять сердце в любом случае, даже неуязвимым: так ранит падение в пропасть */
  lose(invulnerableMs: number): void {
    if (this.dead) return
    this.value -= 1
    this.invulnerableLeft = this.dead ? 0 : invulnerableMs
  }

  update(deltaMs: number): void {
    this.invulnerableLeft = Math.max(0, this.invulnerableLeft - deltaMs)
  }
}
