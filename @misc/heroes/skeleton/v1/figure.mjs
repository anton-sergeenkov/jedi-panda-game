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

/**
 * Лента на ветру (конец шарфа): от точки from к краю бежит волна (wave — её фаза, amp — размах).
 * angle — куда лента летит: 180 — назад, 270 — вниз; widths — полуширина в начале и на конце.
 * Складки светлеют и темнеют вместе с волной
 */
export function ribbon(
  layer,
  [x0, y0],
  { angle, wave, amp, length },
  widths,
  tones,
) {
  const a = (angle * Math.PI) / 180
  const dir = [Math.cos(a), -Math.sin(a)]
  const across = [-dir[1], dir[0]]
  for (let k = 0; k <= length; k += 0.25) {
    const s = k / length
    const phase = wave - s * 4.2
    const half = widths[0] + (widths[1] - widths[0]) * s
    for (let j = -half; j <= half; j += 0.25) {
      if (length - k < 1.6 && Math.abs(j) < 0.4) continue // вырез на конце
      const shift = Math.sin(phase) * amp * s + j
      const fold =
        Math.cos(phase) * 0.9 - (j / half) * 0.35 * Math.sign(across[1] || 1)
      layer.set(
        x0 + dir[0] * k + across[0] * shift,
        y0 + dir[1] * k + across[1] * shift + s * s * 1.5,
        tones[fold > 0.7 ? 3 : fold > -0.45 ? 2 : 1],
      )
    }
  }
  return layer
}

/** Лохмотья свисают ниже края ткани не больше чем на столько */
const RAG_MAX = 4
/** Насколько свисает рваный край rags на доле ширины u */
function ragAt(rags, u) {
  const i = Math.max(
    1,
    rags.findIndex(([at]) => at >= u),
  )
  const [[u0, v0], [u1, v1]] = [rags[i - 1], rags[i]]
  return v0 + ((v1 - v0) * (u - u0)) / (u1 - u0)
}

/**
 * Свисающая ткань (плащ, полы, ряса) от строки top до bottom и ниже — рваный край
 * rags: [доля ширины, на сколько px свисает ткань]. edges(t) — левый и правый край на доле
 * высоты t. folds — сколько складок, phase — их сдвиг, depth — глубина (книзу растёт);
 * up — насколько верх ткани повёрнут к небу: на плечах он светлее
 */
export function drape(
  layer,
  { top, bottom, edges, folds, phase = 0, depth, up = 0, rags },
  tones,
) {
  for (let y = top; y <= bottom + RAG_MAX; y++) {
    const t = Math.min(1, (y - top) / (bottom - top))
    const [from, to] = edges(t).map(Math.round)
    for (let x = from; x <= to; x++) {
      const u = (x - from) / (to - from)
      if (y > bottom + ragAt(rags, u)) continue
      const fold = Math.sin((u * folds + phase) * Math.PI * 2) * depth * t
      const nx = Math.max(-0.97, Math.min(0.97, (u * 2 - 1) * 0.86 + fold))
      const ny = -up * (1 - t) * Math.sqrt(1 - nx * nx)
      const level = toneLevel(nx, ny)
      // луна справа за спиной: правая кромка ткани светится
      const rim = u > 0.93 ? 4 : u > 0.85 ? 3 : 0
      layer.set(x, y, tones[Math.max(rim, level)])
    }
  }
  return layer
}

/**
 * След удара — серп вдоль дуги, по которой прошёл клинок: у клинка он толщиной width, к хвосту
 * сходит на нет. tip — кончик клинка сейчас, angle — куда он смотрит, градусы; radius — радиус
 * дуги, sweep — её длина в градусах: + клинок пришёл сверху, − снизу. squash сжимает дугу
 * по высоте, fade — на сколько ступеней след уже погас. bands — цвета от клинка к хвосту:
 * from — с какой доли дуги, colors — внешний край, середина, внутренний край
 */
export function bladeTrail(
  layer,
  [tx, ty],
  angle,
  { radius, sweep, width, squash = 1, fade = 0 },
  bands,
) {
  const a = (angle * Math.PI) / 180
  const [cx, cy] = [
    tx - Math.cos(a) * radius,
    ty + Math.sin(a) * radius * squash,
  ]
  const start = (Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI
  for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
    for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
      const [ex, ey] = [x - cx, (cy - y) / squash]
      const passed = (Math.atan2(ey, ex) * 180) / Math.PI - start
      const t = 1 - passed / sweep // 1 у клинка, 0 на конце хвоста
      if (t < 0 || t > 1) continue
      const depth = radius - Math.hypot(ex, ey)
      const thick = width * Math.sin((Math.min(1, t * 1.15) * Math.PI) / 2)
      if (depth < 0 || depth > thick) continue
      const band = bands[bands.findIndex(({ from }) => t >= from) + fade]
      if (band)
        layer.set(
          x,
          y,
          band.colors[depth < 1.1 ? 0 : depth < thick * 0.55 ? 1 : 2],
        )
    }
  }
  return layer
}

/** Рисунок по пикселям: rows — строки, colors — цвет на каждую букву, точка — пусто */
export function drawRows(layer, rows, x, y, colors) {
  rows.forEach((row, j) =>
    [...row].forEach((c, i) => {
      if (c !== ".") layer.set(x + i, y + j, colors[c])
    }),
  )
  return layer
}
