/**
 * Масштаб для пиксель-арта: наибольший целый множитель в физических пикселях
 * экрана, при котором игра целиком помещается в окно. Целый множитель нужен,
 * чтобы все игровые пиксели были одного размера и не дрожали при прокрутке.
 *
 * Результат — в CSS-пикселях. Например, на Retina (devicePixelRatio = 2)
 * масштаб 2.5 означает 5 физических пикселей на игровой пиксель.
 */
export function pixelZoom(
  viewWidth: number,
  viewHeight: number,
  devicePixelRatio: number,
  gameWidth: number,
  gameHeight: number,
): number {
  const fit = Math.min(
    (viewWidth * devicePixelRatio) / gameWidth,
    (viewHeight * devicePixelRatio) / gameHeight,
  )
  // Погрешность float не должна превращать ровные 3.0 в 2.999… → 2
  const devicePixels = Math.max(1, Math.floor(fit + 1e-6))
  return devicePixels / devicePixelRatio
}
