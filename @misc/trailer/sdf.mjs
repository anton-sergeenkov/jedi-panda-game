// Поля расстояний: примитивы, плавное объединение, системы координат частей тела.
// Мир: x — вправо, y — вверх, z — к зрителю. Единица — 1/100 роста панды

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
export const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
export const smax = (a, b, k) => -smin(-a, -b, k)

export function ellipsoid(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx
  const py = (y - cy) / ry
  const pz = (z - cz) / rz
  const k0 = Math.sqrt(px * px + py * py + pz * pz)
  const qx = px / rx
  const qy = py / ry
  const qz = pz / rz
  const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz)
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
}

export function sphere(x, y, z, cx, cy, cz, r) {
  const dx = x - cx
  const dy = y - cy
  const dz = z - cz
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - r
}

/** Капсула от a к b, радиус меняется от ra к rb */
export function capsule(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
  const vx = bx - ax
  const vy = by - ay
  const vz = bz - az
  const wx = x - ax
  const wy = y - ay
  const wz = z - az
  const t = clamp(
    (wx * vx + wy * vy + wz * vz) / (vx * vx + vy * vy + vz * vz),
    0,
    1,
  )
  const dx = wx - vx * t
  const dy = wy - vy * t
  const dz = wz - vz * t
  return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t)
}

/** Доля пути вдоль отрезка a → b, без обрезки */
export function along(x, y, z, a, b) {
  const vx = b[0] - a[0]
  const vy = b[1] - a[1]
  const vz = b[2] - a[2]
  return (
    ((x - a[0]) * vx + (y - a[1]) * vy + (z - a[2]) * vz) /
    (vx * vx + vy * vy + vz * vz)
  )
}

export const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k]
export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const len3 = (a) => Math.sqrt(dot3(a, a))
export const norm3 = (a) => mul3(a, 1 / (len3(a) || 1))
export const mix3 = (a, b, t) => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
]
export const cross3 = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]

const RAD = Math.PI / 180

/** Система координат: origin и три оси (мировые векторы локальных x, y, z) */
export class Frame {
  constructor(origin, ax, ay, az) {
    this.o = origin
    this.ax = ax
    this.ay = ay
    this.az = az
  }
  lx(x, y, z) {
    const { o, ax } = this
    return (x - o[0]) * ax[0] + (y - o[1]) * ax[1] + (z - o[2]) * ax[2]
  }
  ly(x, y, z) {
    const { o, ay } = this
    return (x - o[0]) * ay[0] + (y - o[1]) * ay[1] + (z - o[2]) * ay[2]
  }
  lz(x, y, z) {
    const { o, az } = this
    return (x - o[0]) * az[0] + (y - o[1]) * az[1] + (z - o[2]) * az[2]
  }
  /** Точка из локальных координат в мировые */
  at(x, y, z) {
    const { o, ax, ay, az } = this
    return [
      o[0] + ax[0] * x + ay[0] * y + az[0] * z,
      o[1] + ax[1] * x + ay[1] * y + az[1] * z,
      o[2] + ax[2] * x + ay[2] * y + az[2] * z,
    ]
  }
  /** Направление из локальных координат в мировые */
  dir(x, y, z) {
    const { ax, ay, az } = this
    return [
      ax[0] * x + ay[0] * y + az[0] * z,
      ax[1] * x + ay[1] * y + az[1] * z,
      ax[2] * x + ay[2] * y + az[2] * z,
    ]
  }
}

/** yaw — разворот вправо, pitch — наклон вниз (+), roll — наклон к правому плечу зрителя; градусы */
export function frame(origin, yaw = 0, pitch = 0, roll = 0) {
  const [cy, sy] = [Math.cos(yaw * RAD), Math.sin(yaw * RAD)]
  const [cp, sp] = [Math.cos(pitch * RAD), Math.sin(pitch * RAD)]
  const [cr, sr] = [Math.cos(roll * RAD), Math.sin(roll * RAD)]
  // сначала roll вокруг z, потом pitch вокруг x, потом yaw вокруг y
  const turn = ([x, y, z]) => {
    const x1 = x * cr + y * sr
    const y1 = -x * sr + y * cr
    const y2 = y1 * cp - z * sp
    const z2 = y1 * sp + z * cp
    return [x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy]
  }
  return new Frame(origin, turn([1, 0, 0]), turn([0, 1, 0]), turn([0, 0, 1]))
}

/** Система вдоль оси: y — по dir, z — как можно ближе к front */
export function frameAlong(origin, dir, front) {
  const ay = norm3(dir)
  const ax = norm3(cross3(ay, front))
  return new Frame(origin, ax, ay, cross3(ax, ay))
}

/** Локоть: плечо s, кисть h, длины костей, pole — куда он отведён */
export function elbowAt(s, h, l1, l2, pole) {
  const v = sub3(h, s)
  const d = len3(v)
  if (d > l1 + l2)
    throw new Error(`рука не достаёт: ${d.toFixed(1)} > ${l1 + l2}`)
  const n = mul3(v, 1 / d)
  const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
  const out = Math.sqrt(Math.max(0, l1 * l1 - k * k))
  const p = sub3(pole, mul3(n, dot3(pole, n)))
  return add3(add3(s, mul3(n, k)), mul3(norm3(p), out))
}

/** Гладкий шум −1..1 по решётке: для меха, ткани, неровностей */
export function hash3(x, y, z) {
  let h =
    (Math.imul(x, 374761393) +
      Math.imul(y, 668265263) +
      Math.imul(z, 2147483647)) |
    0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
export function noise3(x, y, z) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const xf = x - xi
  const yf = y - yi
  const zf = z - zi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const w = zf * zf * (3 - 2 * zf)
  const c = (i, j, k) => hash3(xi + i, yi + j, zi + k)
  return (
    lerp(
      lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v),
      lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v),
      w,
    ) *
      2 -
    1
  )
}
