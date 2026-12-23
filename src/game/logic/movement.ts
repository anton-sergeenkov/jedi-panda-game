/** Сдвигает value к target не больше чем на maxDelta: разгон и торможение с постоянным ускорением */
export function approach(
  value: number,
  target: number,
  maxDelta: number,
): number {
  if (value < target) return Math.min(value + maxDelta, target)
  return Math.max(value - maxDelta, target)
}

/** Как герой попал на голову врага и что рядом с ним */
export interface HeadContact {
  /** Насколько герой правее центра врага; отрицательное — левее */
  offset: number
  velocityX: number
  /** Герой упёрся в стену слева или справа */
  blockedLeft: boolean
  blockedRight: boolean
}

/** Медленнее этого по горизонтали — считаем, что герой падал прямо */
const STRAIGHT_FALL_SPEED = 30

/**
 * В какую сторону соскальзывать с головы врага: 1 — вправо, −1 — влево. Туда, куда герой
 * летел, а если падал прямо — в ближнюю. Если там стена — в другую, иначе он застрянет
 */
export function slideDirection(contact: HeadContact): 1 | -1 {
  if (contact.blockedRight) return -1
  if (contact.blockedLeft) return 1
  if (Math.abs(contact.velocityX) > STRAIGHT_FALL_SPEED) {
    return contact.velocityX > 0 ? 1 : -1
  }
  return contact.offset < 0 ? -1 : 1
}
