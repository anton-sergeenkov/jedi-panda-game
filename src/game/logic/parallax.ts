/**
 * Сдвиг слоя параллакса в целых пикселях. factor — доля движения камеры:
 * 0 — слой стоит на месте (небо), 1 — движется вместе с миром.
 * Дробный сдвиг у пиксель-арта даёт дрожание, поэтому округляем.
 */
export function parallaxOffset(scrollX: number, factor: number): number {
  return Math.round(scrollX * factor)
}
