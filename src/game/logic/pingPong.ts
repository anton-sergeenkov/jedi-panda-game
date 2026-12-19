/**
 * Значение, которое ходит туда и обратно между 0 и length:
 * 0 → length → 0 → … при росте distance. Для камеры заставки.
 */
export function pingPong(distance: number, length: number): number {
  if (length <= 0) return 0
  const t = ((distance % (2 * length)) + 2 * length) % (2 * length)
  return t <= length ? t : 2 * length - t
}
