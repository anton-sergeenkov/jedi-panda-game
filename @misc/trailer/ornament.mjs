// Резьба на доспехе: завитки облаков. Узор задан ломаными в координатах пластины (u, v),
// из них строится поле «расстояние до линии минус её полутолщина»

/** Спираль от внешнего радиуса r0 к внутреннему r1 вокруг (cx, cy); углы — градусы */
const spiral = (cx, cy, r0, r1, from, to, w0, w1, steps = 44) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    const a = ((from + (to - from) * t) * Math.PI) / 180
    const r = r0 + (r1 - r0) * t ** 0.85
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, w0 + (w1 - w0) * t]
  })

/** Плавная линия через точки [x, y, полутолщина] */
const curve = (points, steps = 10) => {
  const out = []
  for (let i = 0; i < points.length - 1; i++) {
    const p = [
      points[i - 1] ?? points[i],
      points[i],
      points[i + 1],
      points[i + 2] ?? points[i + 1],
    ]
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      out.push(
        [0, 1, 2].map((c) => {
          const [a, b, d, e] = p.map((q) => q[c])
          return (
            0.5 *
            (2 * b +
              (d - a) * t +
              (2 * a - 5 * b + 4 * d - e) * t * t +
              (3 * b - a - 3 * d + e) * t ** 3)
          )
        }),
      )
    }
  }
  out.push(points.at(-1))
  return out
}

/** Наплечник: большая волна с завитком, малая навстречу и хвост к ободу */
const PAULDRON = [
  spiral(-6.4, 8.4, 5, 0.9, -160, 400, 0.95, 0.45),
  curve([
    [-23, 3.4, 0.25],
    [-18.5, 4.4, 0.8],
    [-14.6, 6.4, 1.05],
    [-11.1, 6.7, 0.95],
  ]),
  spiral(-15.8, 11, 2.9, 0.6, -70, -470, 0.75, 0.4),
  curve([
    [-11.6, 5.6, 0.85],
    [-7, 2.9, 0.75],
    [-1.8, 3.2, 0.7],
    [1.8, 5.6, 0.55],
    [3.4, 9, 0.25],
  ]),
  curve([
    [-3.6, 14.4, 0.25],
    [-0.4, 13.4, 0.6],
    [1.6, 11.2, 0.3],
  ]),
]

/** Наруч: ветка бамбука, листья — от стебля к запястью. u — вокруг руки, v — вдоль неё */
const leaf = (u, v, deg, length, fat) => {
  const q = (deg * Math.PI) / 180
  return Array.from({ length: 13 }, (_, i) => {
    const t = i / 12
    const bend = Math.sin(t * Math.PI) * length * 0.07
    return [
      u + Math.cos(q) * length * t - Math.sin(q) * bend,
      v + Math.sin(q) * length * t + Math.cos(q) * bend,
      fat *
        Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.75 *
        (1 - t * 0.35),
    ]
  })
}
const BRACER = [
  curve([
    [-1.2, -5.2, 0.42],
    [-0.4, -1.6, 0.36],
    [0.4, 1.6, 0.3],
    [0.8, 4, 0.12],
  ]),
  leaf(-0.9, -3.4, 158, 6.4, 0.95),
  leaf(-0.7, -2.8, 24, 6.8, 1),
  leaf(-0.2, -0.6, 136, 6.6, 1),
  leaf(0.1, 0.2, 40, 6.2, 0.95),
  leaf(0.6, 2.2, 112, 4.2, 0.75),
  leaf(0.7, 2.4, 64, 4.4, 0.75),
]

/** Насколько точка внутри линии узора: > 0 — внутри */
function inside(lines, u, v) {
  let best = -9
  for (const line of lines) {
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, ay, aw] = line[i]
      const [bx, by, bw] = line[i + 1]
      if (Math.abs(ax - u) > 4 || Math.abs(ay - v) > 4) continue
      const dx = bx - ax
      const dy = by - ay
      const l2 = dx * dx + dy * dy || 1e-9
      const t = Math.min(1, Math.max(0, ((u - ax) * dx + (v - ay) * dy) / l2))
      const d = Math.hypot(u - ax - dx * t, v - ay - dy * t)
      best = Math.max(best, aw + (bw - aw) * t - d)
    }
  }
  return best
}

export const ornamentAt = (panel, u, v) =>
  panel === 1 ? inside(PAULDRON, u, v) : panel === 2 ? inside(BRACER, u, v) : -9
