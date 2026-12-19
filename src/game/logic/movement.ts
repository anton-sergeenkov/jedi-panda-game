/** Сдвигает value к target не больше чем на maxDelta: разгон и торможение с постоянным ускорением */
export function approach(
  value: number,
  target: number,
  maxDelta: number,
): number {
  if (value < target) return Math.min(value + maxDelta, target)
  return Math.max(value - maxDelta, target)
}
