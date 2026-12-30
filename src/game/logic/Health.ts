/**
 * Здоровье героя и противников: сколько попаданий ещё выдержит. У героя после потери сердца —
 * короткая неуязвимость: он успевает прийти в себя, а удары, пришедшие почти одновременно,
 * не снимают всё здоровье разом. Противнику она не нужна: каждый взмах меча ранит его один раз.
 * У босса она есть: серия ударов подряд снимает одно сердце.
 * Герой ещё находит в ящиках сердца (heal) и щит, который на время защищает от оружия (protect).
 */
export class Health {
  readonly max: number
  private value: number
  private invulnerableLeft = 0
  private protectedLeft = 0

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

  /** Сколько мс ещё длится неуязвимость после потери сердца; 0 — кончилась */
  get invulnerableMs(): number {
    return this.invulnerableLeft
  }

  /** Сколько мс ещё защищает щит; 0 — не защищает */
  get protectedMs(): number {
    return this.protectedLeft
  }

  /**
   * Попадание, после него — неуязвимость на invulnerableMs (0 — без неё). Возвращает true,
   * если оно засчитано: до него здоровье было, неуязвимость кончилась и щит не защищал
   */
  hit(invulnerableMs: number): boolean {
    if (this.dead || this.invulnerableLeft > 0 || this.protectedLeft > 0)
      return false
    this.lose(invulnerableMs)
    return true
  }

  /** Вернуть одно сердце. Возвращает false, если здоровье и так полное или уже кончилось */
  heal(): boolean {
    if (this.dead || this.value >= this.max) return false
    this.value += 1
    return true
  }

  /** Защитить от оружия на ms. Второй щит подряд время не складывает, а начинает заново */
  protect(ms: number): void {
    this.protectedLeft = Math.max(this.protectedLeft, ms)
  }

  /** Потерять сердце в любом случае, даже неуязвимым: так ранит падение в пропасть */
  lose(invulnerableMs: number): void {
    if (this.dead) return
    this.value -= 1
    this.invulnerableLeft = this.dead ? 0 : invulnerableMs
  }

  /** Потерять всё здоровье сразу */
  exhaust(): void {
    this.value = 0
    this.invulnerableLeft = 0
  }

  update(deltaMs: number): void {
    this.invulnerableLeft = Math.max(0, this.invulnerableLeft - deltaMs)
    this.protectedLeft = Math.max(0, this.protectedLeft - deltaMs)
  }
}
