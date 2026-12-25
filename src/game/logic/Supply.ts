/** Запас с пределом: сюрикены героя. Сверх предела в него ничего не положить */
export class Supply {
  readonly max: number
  private value: number

  /** В начале запас полный */
  constructor(max: number) {
    this.max = max
    this.value = max
  }

  get current(): number {
    return this.value
  }

  get empty(): boolean {
    return this.value <= 0
  }

  /** Потратить одну штуку. Возвращает false, если запас пуст */
  take(): boolean {
    if (this.empty) return false
    this.value -= 1
    return true
  }

  /** Добавить одну штуку. Возвращает false, если запас полон: предмет остаётся лежать */
  add(): boolean {
    if (this.value >= this.max) return false
    this.value += 1
    return true
  }
}
