/** Прямоугольник в координатах мира, y вниз. Подходит и тело Arcade Physics */
export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

export interface Striker {
  /** Середина героя */
  x: number
  /** Высота стоп */
  feetY: number
  /** Куда смотрит: 1 — вправо, −1 — влево */
  facing: number
}

/** Куда достаёт клинок: перед героем на reach px от его середины и на height px вверх от стоп */
export function strikeArea(
  { x, feetY, facing }: Striker,
  reach: number,
  height: number,
): Box {
  return {
    left: facing > 0 ? x : x - reach,
    right: facing > 0 ? x + reach : x,
    top: feetY - height,
    bottom: feetY,
  }
}

export function overlaps(a: Box, b: Box): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  )
}
