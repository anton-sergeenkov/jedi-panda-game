// Объём и суставы для фигур: тон по свету луны, круглая часть тела вдоль кости, локти и колени.
// Точка — [x, y], y вниз. Материал — пять тонов от глубокой тени до кромки на свету

/** Свет — от луны: справа, сверху и немного со стороны зрителя */
const LIGHT = [0.5, -0.62, 0.6]

/**
 * Ступень тона 0…4 для точки выпуклой поверхности. nx, ny — куда поверхность повёрнута:
 * 0, 0 — на зрителя, nx = 1 — вправо, ny = -1 — вверх. bias светлит (+) или темнит (-)
 */
export function toneLevel(nx, ny, bias = 0) {
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
  const light = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2] + bias
  return light < 0.02
    ? 0
    : light < 0.4
      ? 1
      : light < 0.78
        ? 2
        : light < 0.95
          ? 3
          : 4
}

export const add = (...points) =>
  points.reduce(([x, y], [dx, dy]) => [x + dx, y + dy])

export const mix = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
]

/** Конец кости длиной length из точки from; angle — градусы от вертикали вниз, + вперёд (вправо) */
export function bone(from, angle, length) {
  const a = (angle * Math.PI) / 180
  return [from[0] + Math.sin(a) * length, from[1] + Math.cos(a) * length]
}

/**
 * Сустав между точками a и b при длинах костей l1 и l2; side (1 или -1) — в какую сторону он
 * выгнут. Кости не растягиваются: если точки разнесены дальше, поза ошибочна
 */
export function joint(a, b, l1, l2, side) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const distance = Math.hypot(dx, dy)
  if (distance > l1 + l2 + 0.3)
    throw new Error(
      `конечность не достаёт: нужно ${distance.toFixed(1)} px, длина ${(l1 + l2).toFixed(1)} px`,
    )
  const d = Math.max(Math.min(distance, l1 + l2), Math.abs(l1 - l2) + 0.01)
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * side
  const [ux, uy] = [dx / distance, dy / distance]
  return [a[0] + ux * along + uy * out, a[1] + uy * along - ux * out]
}

/**
 * Круглая часть тела вдоль ломаной points с радиусами radii в её точках, тени — по объёму.
 * cutStart, cutEnd — конец срезан ровно, а не скруглён: край рукава, штанины, обмотки
 */
export function limb(
  layer,
  points,
  radii,
  tones,
  { bias = 0, cutStart = false, cutEnd = false } = {},
) {
  const reach = Math.max(...radii) + 1
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const last = points.length - 2
  for (
    let y = Math.floor(Math.min(...ys) - reach);
    y <= Math.max(...ys) + reach;
    y++
  ) {
    for (
      let x = Math.floor(Math.min(...xs) - reach);
      x <= Math.max(...xs) + reach;
      x++
    ) {
      let best = null
      for (let i = 0; i <= last; i++) {
        const [ax, ay] = points[i]
        const [bx, by] = points[i + 1]
        const length = Math.hypot(bx - ax, by - ay)
        // насколько точка продвинута вдоль отрезка, px
        const k = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length
        if (cutStart && i === 0 && k < -0.35) continue
        if (cutEnd && i === last && k > length + 0.35) continue
        const t = Math.min(1, Math.max(0, k / length))
        const [cx, cy] = mix(points[i], points[i + 1], t)
        const r = radii[i] + (radii[i + 1] - radii[i]) * t
        const nx = (x - cx) / r
        const ny = (y - cy) / r
        const d = Math.hypot(nx, ny)
        if (!best || d < best.d) best = { d, nx, ny }
      }
      if (best && best.d <= 1)
        layer.set(x, y, tones[toneLevel(best.nx, best.ny, bias)])
    }
  }
  return layer
}

export const ball = (layer, [x, y], r, tones, options) =>
  limb(
    layer,
    [
      [x, y],
      [x + 0.01, y],
    ],
    [r, r],
    tones,
    options,
  )

/** Рисунок по пикселям: rows — строки, colors — цвет на каждую букву, точка — пусто */
export function drawRows(layer, rows, x, y, colors) {
  rows.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c !== ".") layer.set(x + i, y + j, colors[c])
    }),
  )
  return layer
}
