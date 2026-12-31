// Всё вокруг панды: ночное небо с луной, горы и роща, клинок со свечением, листья и трава.
// Пиксель и цвета — те же, что в игре.
//
// time — секунды от начала сцены: по ним качаются трава и листва, плывут облака, мерцают звёзды.
// При time = 0 всё стоит как в пробном кадре. power — сила света меча, 0 — не горит
import { Img, dither, hash, rng } from "../../tools/art/lib.mjs"
import { BAMBOO, MOON, SKY, STAR } from "../../tools/art/palette.mjs"
import { buildBackgrounds } from "../../tools/art/backgrounds.mjs"
import { toLinear, toSrgb } from "./paint.mjs"

const parse = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const mixHex = (a, b, t) => {
  const [x, y] = [parse(a), parse(b)]
  return `#${x
    .map((v, i) =>
      Math.round(v + (y[i] - v) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`
}

// ---------- небо ----------

/**
 * Ровные полосы, дизеринг только на переходах; к горизонту — багровый закат.
 * dy — на сколько пикселей картинка сдвинута вниз, когда камера смотрит выше
 */
export function sky(img, horizon, dy = 0) {
  const bands = ["#0f0d20", ...SKY]
  for (let y = 0; y < img.h; y++) {
    const at = Math.min(Math.max(0, y - dy) / horizon, 0.9999)
    const f = at ** 1.25 * (bands.length - 1)
    const band = Math.floor(f)
    const t = f - band
    for (let x = 0; x < img.w; x++) {
      const next = t > 0.55 && dither(x, y, (t - 0.55) / 0.45)
      img.set(x, y, bands[Math.min(band + (next ? 1 : 0), bands.length - 1)])
    }
  }
}

const STAR_TONES = ["#3d3560", "#5b5080", STAR.dim, STAR.bright, "#ffffff"]

/** Звёзды в полосе высотой bottom. Мерцают вразнобой: на миг тускнеют или вспыхивают */
export function stars(
  img,
  count,
  bottom,
  { dy = 0, time = 0, seed = 41 } = {},
) {
  const random = rng(seed)
  const cross = (x, y, r, color) =>
    img
      .set(x + r, y, color)
      .set(x - r, y, color)
      .set(x, y + r, color)
      .set(x, y - r, color)
  for (let i = 0; i < count; i++) {
    const x = Math.floor(random() * img.w)
    const y = Math.floor(random() ** 1.6 * bottom) + dy
    const kind = random()
    const phase = hash(i, 1, seed) * 7
    const pulse = Math.sin(time * (1.5 + 3 * hash(i, 2, seed)) + phase)
    const swing = pulse - Math.sin(phase)
    const step = swing > 1.1 ? 1 : swing < -1.1 ? -1 : 0
    if (kind > 0.965) {
      img.set(x, y, "#ffffff")
      if (step >= 0) cross(x, y, 1, STAR.bright)
      if (step >= 0) cross(x, y, 2, step ? STAR.dim : "#6d6296")
      else cross(x, y, 1, "#6d6296")
    } else {
      const tone = kind > 0.8 ? 3 : kind > 0.4 ? 2 : 1
      img.set(x, y, STAR_TONES[tone + step])
    }
  }
}

/** Кратеры [x, y, радиус] и моря [x, y, полуширина, полувысота] луны радиусом 92 */
const CRATERS = [
  [-34, -22, 17],
  [26, 30, 21],
  [-14, 46, 11],
  [44, -34, 9],
  [-56, 16, 9],
  [6, -8, 6],
  [58, 8, 8],
  [-8, -60, 10],
  [18, -52, 5],
  [-40, 44, 7],
  [66, 34, 5],
  [-66, -20, 6],
  [34, -8, 5],
  [-24, 14, 5],
]
const SEAS = [
  [-26, -4, 34, 24],
  [30, 18, 30, 34],
  [8, -40, 38, 16],
  [-30, 40, 26, 14],
]
const MOON_TONES = [
  "#a88f6c",
  MOON.shade,
  "#d6c194",
  MOON.base,
  "#eddcb8",
  MOON.light,
  "#fbf2dc",
]

/**
 * halo — ширина ореола. Дизеринг привязан к экрану, а не к луне: если узор едет вместе с ней,
 * клетки шахматки на каждом кадре меняются местами и весь диск мерцает
 */
export function moon(img, { x: cx, y: cy, r, halo: HALO = 62 }) {
  const scaled = (list) => list.map((q) => q.map((v) => (v * r) / 92))
  const [craters, seas] = [scaled(CRATERS), scaled(SEAS)]
  for (let y = Math.floor(cy - r - HALO); y <= cy + r + HALO; y++)
    for (let x = Math.floor(cx - r - HALO); x <= cx + r + HALO; x++) {
      const dx = x - cx
      const dy = y - cy
      const d = Math.hypot(dx, dy)
      if (d > r) {
        const glow = (d - r) / HALO
        if (glow < 1 && dither(x, y, (1 - glow) ** 1.8 * 0.95))
          img.set(
            x,
            y,
            glow < 0.22 ? "#9a5f6c" : glow < 0.5 ? MOON.glow : "#5a3355",
          )
        continue
      }
      // чуть темнее слева внизу и у самого края
      let tone = 4.1 + ((dx - dy) / r) * 0.75 - (d / r) ** 6 * 0.5
      for (const [sx, sy, sw, sh] of seas) {
        const k =
          Math.hypot((dx - sx) / sw, (dy - sy) / sh) +
          0.16 * Math.sin(dx * 0.19 + dy * 0.11) +
          0.1 * Math.sin(dy * 0.31)
        tone -= k < 1 ? 1.5 : k < 1.12 ? 0.7 : 0
      }
      for (const [kx, ky, kr] of craters) {
        const q = Math.hypot(dx - kx, dy - ky) / kr
        if (q > 1.18) continue
        // свет справа сверху падает на дальний от него край вала
        const side = (dx - kx - (dy - ky)) / (kr * Math.SQRT2)
        tone += q > 0.82 ? (side < 0 ? 1.5 : -1.2) : -1 - side
      }
      const level = Math.floor(tone)
      const t = tone - level
      const next = t > 0.62 && dither(x, y, (t - 0.62) / 0.38) ? 1 : 0
      img.set(
        x,
        y,
        MOON_TONES[Math.max(0, Math.min(MOON_TONES.length - 1, level + next))],
      )
    }
}

/** Вытянутое облако со светлой кромкой сверху — от луны. drift — на сколько его снесло */
export function cloud(img, cx, cy, length, thick, body, rim, seed, drift = 0) {
  const half = length / 2
  const inner = mixHex(body, rim, 0.35)
  for (let x = Math.round(cx - half); x <= cx + half; x++) {
    const u = (x - cx) / half
    const k = (1 - u * u) ** 0.8
    const bump =
      0.65 +
      0.35 * Math.sin(x * 0.07 + seed) +
      0.2 * Math.sin(x * 0.19 + seed * 2)
    const top = Math.round(cy - thick * k * bump)
    const bottom = Math.round(
      cy + thick * 0.35 * k * (0.8 + 0.3 * Math.sin(x * 0.11 + seed)),
    )
    for (let y = top; y <= bottom; y++)
      img.set(
        x + drift,
        y,
        y === top ? rim : y - top < 3 && dither(x, y, 0.4) ? inner : body,
      )
  }
}

/**
 * Кучевое облако ближе к зрителю: клубы внахлёст, снизу ровнее, верхняя кромка каждого
 * светится от луны. x, y — середина основания
 */
export function cloudBank(
  img,
  { x: cx, y: cy, length, thick, seed, body, inner, rim },
) {
  const random = rng(seed)
  const puffs = Array.from({ length: Math.round(length / 9) }, () => {
    const u = random() * 2 - 1
    const r = thick * (1 - u * u) ** 0.8 * (0.4 + 0.6 * random()) + 2
    return {
      x: (u * length) / 2.2,
      // дальние клубы выше, ближние ниже и поверх них
      y: random() * thick * 0.55 * (1 - u * u),
      r,
      wide: 1.35 + 0.75 * random(),
    }
  }).sort((a, b) => b.y - a.y)
  const half = Math.ceil(length / 2 + thick * 2)
  const height = Math.ceil(thick * 2)
  const tone = new Uint8Array((half * 2 + 1) * (height + 1))
  for (const puff of puffs)
    for (let x = -half; x <= half; x++) {
      const u = (x - puff.x) / (puff.r * puff.wide)
      if (Math.abs(u) >= 1) continue
      const top = puff.y + puff.r * Math.sqrt(1 - u * u)
      for (let k = 0; k <= Math.min(height, top); k++) {
        const depth = top - k
        const i = k * (half * 2 + 1) + x + half
        // кромка по верху клуба, под ней полутон, ниже — тело
        const soft = depth < 2 + puff.r * 0.34 * (1 - Math.abs(u))
        tone[i] =
          depth < 1.15 && Math.abs(u) < 0.93
            ? 3
            : soft && dither(cx + x, cy - k, 0.55)
              ? 2
              : 1
      }
    }
  // яркая кромка — только по верху всего облака, границы клубов внутри него — полутон.
  // Снизу облако подъедено: рваные горизонтальные полосы
  for (let k = 0; k <= height; k++)
    for (let x = -half; x <= half; x++) {
      const i = k * (half * 2 + 1) + x + half
      const open = k === height || !tone[i + half * 2 + 1]
      const value = tone[i] === 3 && !open ? 2 : tone[i]
      if (!value) continue
      const worn = Math.sin(x * 0.11 + seed + (k >> 1) * 1.9) * 1.6 + 1.4
      if (k < worn) continue
      img.set(cx + x, cy - k, [null, body, inner, rim][value])
    }
}

// ---------- даль ----------

/**
 * Слой фона игры со сдвигом: он бесшовный по горизонтали. Ночью он темнее: доля keep своего
 * цвета, остальное — tint
 */
export function putLayer(img, layer, dx, dy, keep, tint) {
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const sx = (((x - dx) % layer.w) + layer.w) % layer.w
      const sy = Math.min(y - dy, layer.h - 1)
      if (sy < 0 || !layer.isSet(sx, sy)) continue
      const o = (sy * layer.w + sx) * 4
      const color = tint.map((v, c) =>
        Math.round(layer.px[o + c] * keep + v * (1 - keep)),
      )
      img.px.set([...color, 255], (y * img.w + x) * 4)
    }
}

/** Дальние слои игры; строятся один раз */
let layers
export const farLayers = () => (layers ??= buildBackgrounds())

/** Небо, луна, горы и холмы с пагодой. moonAt — { x, y, r } */
export function buildSky(w, h, moonAt, time = 0) {
  const img = new Img(w, h)
  const { x, y } = moonAt
  const drift = (speed) => Math.round(speed * time)
  sky(img, 300)
  stars(img, 420, 230, { time })
  moon(img, moonAt)
  cloud(img, x - 118, y + 62, 210, 7, "#3a2549", "#a87a80", 1, drift(3))
  cloud(img, x + 138, y + 44, 250, 8, "#352247", "#8d5f74", 2.4, drift(4))
  cloud(img, x + 250, y - 46, 150, 4, "#241a3a", "#4b3560", 4, drift(2.4))
  cloud(img, x - 230, y - 20, 150, 5, "#2a1d40", "#5a3f68", 5.2, drift(2.4))
  const { mountains, hills } = farLayers()
  putLayer(img, mountains, 96, 18, 0.72, [34, 22, 52])
  putLayer(img, hills, 398, 34, 0.66, [26, 17, 42])
  return img
}

// ---------- роща по краям кадра ----------

/** Стебель от низа до верха кадра; tones — от тени к свету, dy — сдвиг коленцев вниз */
export function stalk(img, x0, width, lean, tones, seed, dy = 0) {
  const random = rng(seed)
  const gap = 46 + Math.floor(random() * 18)
  const offset = Math.floor(random() * gap) + (gap - (dy % gap))
  for (let y = 0; y < img.h; y++) {
    const left = x0 + lean * (img.h - y)
    const node = (y + offset) % gap
    const flare = node < 2 || node > gap - 2 ? 1 : 0
    for (let i = -flare; i < width + flare; i++) {
      const u = i / (width - 1)
      let tone = u < 0.16 ? 0 : u < 0.62 ? 1 : u < 0.84 ? 2 : 3
      if (node === 0) tone = 3
      else if (node === 1 || (node > gap - 4 && u < 0.7)) tone = 0
      img.set(Math.round(left + i), y, tones[tone])
    }
  }
}

/** Порыв ветра в точке x: 0 в начале сцены, дальше от −1 до 1 */
export const gust = (x, time) =>
  0.6 * (Math.sin(time * 1.9 - x * 0.012) + Math.sin(x * 0.012)) +
  0.3 * (Math.sin(time * 4.3 - x * 0.031) + Math.sin(x * 0.031))

/** Пучки листьев: [x, y, сколько, куда смотрят в градусах]; tones — низ листа и верх */
export function foliage(img, bunches, tones, seed, time = 0) {
  const random = rng(seed)
  for (const [x0, y0, count, towards] of bunches)
    for (let n = 0; n < count; n++) {
      const sway = 4.5 * gust(x0 + n * 40, time)
      const a = ((towards + sway + (random() - 0.5) * 95) * Math.PI) / 180
      const length = 16 + random() * 20
      const fat = 1.5 + random() * 1.6
      const droop = 0.012 + random() * 0.014
      for (let k = 0; k <= length; k += 0.4) {
        const x = x0 + Math.cos(a) * k
        const y = y0 - Math.sin(a) * k + droop * k * k
        const t = Math.min(1, (k / length) * 0.92 + 0.08)
        const half = fat * Math.sin(Math.PI * t) ** 0.7
        for (let j = -half; j <= half; j += 0.5)
          img.set(
            x - Math.sin(a) * j,
            y - Math.cos(a) * j,
            tones[j < -half * 0.2 ? 1 : 0],
          )
      }
    }
}

/** Расстояние от точки до клинка на экране; blade — его начало и конец */
function toBlade([[ax, ay], [bx, by]], x, y) {
  const [vx, vy] = [bx - ax, by - ay]
  const t = ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)
  const k = Math.min(1, Math.max(0, t))
  return Math.hypot(x - ax - vx * k, y - ay - vy * k)
}

/**
 * Бамбук по краям держит глубину кадра. Меч подсвечивает его зелёным с той стороны,
 * что к нему ближе
 */
export function drawGrove(img, blade, { time = 0, power = 1 } = {}) {
  const plain = Buffer.from(img.px)
  const far = ["#2a1f3b", "#352849", "#413259", "#574370"]
  const near = [BAMBOO.node, "#1f1730", "#2a2040", "#3f3259"]
  stalk(img, 34, 9, 0.03, far, 3)
  stalk(img, 596, 8, -0.035, far, 8)
  foliage(
    img,
    [
      [40, 40, 6, -20],
      [594, 24, 6, 200],
    ],
    ["#2a1f3b", "#3a2c50"],
    5,
    time,
  )
  stalk(img, -6, 17, 0.045, near, 11)
  stalk(img, 618, 15, -0.02, near, 21)
  foliage(
    img,
    [
      [10, 10, 9, -25],
      [18, 78, 6, -15],
      [632, 60, 9, 205],
      [622, 6, 8, 215],
    ],
    ["#151021", "#251b36"],
    9,
    time,
  )
  if (!power) return

  const drawn = (x, y) => {
    if (!img.inside(x, y)) return false
    const o = (y * img.w + x) * 4
    return img.px.compare(plain, o, o + 3, o, o + 3) !== 0
  }
  const middle = (blade[0][0] + blade[1][0]) / 2
  const lit = []
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      if (!drawn(x, y)) continue
      const side = x > middle ? -1 : 1
      const edge = !drawn(x + side, y) ? 1 : !drawn(x + side * 2, y) ? 0.45 : 0
      if (!edge) continue
      const light =
        Math.max(0, 1 - toBlade(blade, x, y) / 250) ** 1.5 * edge * power
      if (light > 0.05) lit.push([(y * img.w + x) * 4, light])
    }
  for (const [o, light] of lit) {
    const k = Math.min(1, Math.ceil(light * 5) / 5) * 0.75
    for (const [c, v] of [70, 220, 100].entries())
      img.px[o + c] = Math.round(img.px[o + c] + (v - img.px[o + c]) * k)
  }
}

// ---------- клинок ----------

/** Сам клинок: [радиус в пикселях, цвет] — от сердцевины к краю */
const BLADE = [
  [3.1, [239, 255, 242]],
  [4.5, [176, 255, 184]],
  [6.4, [94, 240, 110]],
]
/** Свечение вокруг: [радиус, сила]. Ступени, а не градиент, на стыках — дизеринг */
const HALO = [
  [9, 0.5],
  [13.5, 0.25],
  [20, 0.12],
  [30, 0.055],
  [46, 0.026],
  [70, 0.012],
]
const HALO_COLOR = [0.12, 1, 0.22]

/** glow — во сколько раз шире обычного свечение, core — сам клинок */
export function drawBlade(img, blade, { glow = 1, core = 1 } = {}) {
  const body = BLADE.map(([r, color]) => [r * core, color])
  const solid = body.at(-1)[0]
  const halo = HALO.map(([r, power]) => [
    solid + (r - BLADE.at(-1)[0]) * glow,
    power,
  ])
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const d = toBlade(blade, x + 0.5, y + 0.5)
      const o = (y * img.w + x) * 4
      const inside = body.find(([r]) => d <= r)
      if (inside) {
        img.px.set(inside[1], o)
        continue
      }
      const k = halo.findIndex(([r]) => d < r)
      if (k < 0) continue
      const inner = k ? halo[k - 1][0] : solid
      const t = (d - inner) / (halo[k][0] - inner)
      const outward = t > 0.5 && dither(x, y, (t - 0.5) * 2)
      const power = outward ? (halo[k + 1]?.[1] ?? 0) : halo[k][1]
      for (const [c, v] of HALO_COLOR.entries())
        img.px[o + c] = toSrgb(toLinear(img.px[o + c]) + v * power)
    }
}

/**
 * Пылинки в свете клинка: медленно всплывают и гаснут, на их месте загораются новые.
 * Только светлее фона: тёмная точка на светлом выглядит грязью. reach — как далеко от клинка
 * их уже видно, 0..1
 */
export function drawSparks(img, blade, { time = 0, reach = 1 } = {}) {
  const [[ax, ay], [bx, by]] = blade
  const random = rng(17)
  const [vx, vy] = [bx - ax, by - ay]
  const length = Math.hypot(vx, vy)
  const light = (r, g, b) => r * 0.3 + g * 0.59 + b * 0.11
  const put = (x, y, color) => {
    if (!img.inside(x, y)) return
    const o = (y * img.w + x) * 4
    if (light(...color) > light(...img.px.subarray(o, o + 3)) + 24)
      img.px.set(color, o)
  }
  for (let n = 0; n < 90; n++) {
    const t = random() * 1.25 - 0.1
    const away = random() ** 1.7 * 120 * (random() < 0.5 ? -1 : 1)
    // круг жизни: всплыла на LIFT пикселей и погасла, у каждой свой срок
    const LIFT = 26
    const span = 2.2 + 2.4 * hash(n, 1, 17)
    const born = hash(n, 2, 17) * 0.7
    const age = (born + time / span) % 1
    const climb = (age - born) * LIFT
    const sway = 3 * (Math.sin(time * 1.6 + n) - Math.sin(n))
    const x = Math.round(ax + vx * t - (vy / length) * away + sway)
    const y = Math.round(
      ay + vy * t + (vx / length) * away - random() * 20 - climb,
    )
    const near = (1 - Math.abs(away) / 125) * (age > 0.86 ? 0.5 : 1)
    const pair = random() < 0.5
    if (Math.abs(away) < 8 || Math.abs(away) > 125 * reach) continue
    put(
      x,
      y,
      near > 0.7
        ? [214, 255, 214]
        : near > 0.4
          ? [110, 214, 118]
          : [70, 128, 92],
    )
    if (near > 0.82 && pair) put(x + 1, y, [120, 230, 130])
  }
}

/**
 * Вспышка у эмиттера: белое ядро и лучи. k — сила от 0 до 1, turn — поворот лучей, радианы
 */
export function drawBurst(img, [cx, cy], k, turn) {
  if (k <= 0) return
  const core = 15 * k
  const RAYS = [1, 0.45, 0.72, 0.4, 0.95, 0.5, 0.68, 0.42]
  const far = 74 * k
  for (let y = Math.floor(cy - far); y <= cy + far; y++)
    for (let x = Math.floor(cx - far); x <= cx + far; x++) {
      if (!img.inside(x, y)) continue
      const [dx, dy] = [x + 0.5 - cx, y + 0.5 - cy]
      const d = Math.hypot(dx, dy)
      // ближайший луч и расстояние поперёк него: к концу луч сходится в точку
      const sector = (Math.PI * 2) / RAYS.length
      const at = (Math.atan2(dy, dx) - turn) / sector
      const ray = Math.round(at)
      const long = far * RAYS[((ray % RAYS.length) + RAYS.length) % RAYS.length]
      const across = Math.abs(Math.sin((at - ray) * sector)) * d
      const half = 4.2 * k * (1 - d / long)
      const o = (y * img.w + x) * 4
      if (d < core || across < half * 0.5) img.px.set([243, 255, 245], o)
      else if (d < core * 1.35 || across < half) img.px.set([150, 250, 162], o)
    }
}

/**
 * Мягкое пятно света: [r, g, b] прибавляется к картинке ступенями, на стыках — дизеринг.
 * keep — цвета, на которые свет не ложится: глаз светится сам
 */
export function drawGlow(img, [cx, cy], radius, light, keep = []) {
  const STEPS = 5
  const code = (px, o = 0) => (px[o] << 16) | (px[o + 1] << 8) | px[o + 2]
  const own = new Set(keep.map((color) => code(color)))
  for (let y = Math.floor(cy - radius); y <= cy + radius; y++)
    for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
      if (!img.inside(x, y)) continue
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / radius
      const o = (y * img.w + x) * 4
      if (d >= 1 || own.has(code(img.px, o))) continue
      const f = (1 - d) ** 1.7 * STEPS
      const step = Math.floor(f)
      const k = (step + (dither(x, y, f - step) ? 1 : 0)) / STEPS
      for (let c = 0; c < 3; c++)
        img.px[o + c] = toSrgb(toLinear(img.px[o + c]) + light[c] * k)
    }
}

/** Толчок камеры: картинка сдвигается целиком, край дотягивается последними пикселями */
export function shake(img, dx, dy) {
  if (!dx && !dy) return
  const from = Buffer.from(img.px)
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++) {
      const sx = Math.min(img.w - 1, Math.max(0, x - dx))
      const sy = Math.min(img.h - 1, Math.max(0, y - dy))
      const s = (sy * img.w + sx) * 4
      from.copy(img.px, (y * img.w + x) * 4, s, s + 4)
    }
}

// ---------- передний план ----------

/** Листья на ветру: [x, y, поворот в градусах, длина] */
export const FLYING = [
  [410, 62, 200, 9],
  [470, 176, 160, 10],
  [536, 118, 215, 8],
  [388, 22, 190, 7],
  [560, 214, 170, 9],
  [66, 128, 205, 8],
  [112, 60, 165, 7],
  [88, 246, 190, 9],
  [502, 258, 210, 8],
  [448, 300, 175, 10],
  [30, 196, 150, 7],
]

const loop = (v, size) => ((v % size) + size) % size

/**
 * Листья летят вправо, кружась; вылетев за край, влетают с другой стороны. Рядом с клинком
 * у них зелёная кромка. push(x, y) — куда лист отбросило вспышкой меча
 */
export function drawLeaves(
  img,
  leaves,
  {
    blade,
    power = 1,
    time = 0,
    push = () => [0, 0],
    tones = ["#2b2440", "#4a3d63"],
  } = {},
) {
  const MARGIN = 24
  leaves.forEach(([x0, y0, deg, length], n) => {
    const phase = hash(n, 3, 9) * 6.3
    const wave = (speed) => Math.sin(time * speed + phase) - Math.sin(phase)
    let x = x0 + time * (26 + 26 * hash(n, 1, 9)) + 7 * wave(1.3)
    let y = y0 + time * (5 + 9 * hash(n, 2, 9)) + 9 * wave(1.9)
    x = loop(x + MARGIN, img.w + 2 * MARGIN) - MARGIN
    y = loop(y + MARGIN, img.h + 2 * MARGIN) - MARGIN
    const [px, py] = push(x, y)
    x = Math.round(x + px)
    y = Math.round(y + py)
    const a = ((deg + 48 * wave(2.3) + px * 1.5) * Math.PI) / 180
    const near = blade ? (1 - toBlade(blade, x, y) / 150) * power : 0
    const [low, high] =
      near > 0.62
        ? ["#3fae58", "#a6f5ae"]
        : near > 0.34
          ? ["#2c6a48", "#5cc478"]
          : tones
    for (let k = 0; k <= length; k += 0.3) {
      const arc = Math.sin((k / length) * Math.PI)
      const cx = x + Math.cos(a) * k + Math.sin(a) * arc * 1.4
      const cy = y - Math.sin(a) * k + Math.cos(a) * arc * 1.4
      const half = 1.7 * Math.max(0, arc) ** 0.8
      for (let j = -half; j <= half; j += 0.4)
        img.set(cx + Math.sin(a) * j, cy + Math.cos(a) * j, j < 0 ? high : low)
    }
  })
}

/**
 * Трава у нижнего края. Со стороны меча у неё зелёная кромка; center — где стоит панда.
 * push(x) — на сколько пикселей верхушку отогнуло вспышкой
 */
export function drawGrass(
  img,
  blade,
  center,
  { power = 1, time = 0, push = () => 0 } = {},
) {
  const random = rng(23)
  const rimColor = mixHex("#100c1a", "#2f7a4c", Math.min(1, power))
  for (let n = 0; n < 230; n++) {
    const x0 = random() * img.w
    // у середины трава ниже, чтобы не закрывать панду
    const edge = Math.abs(x0 - center) / (img.w / 2)
    const tall = (8 + 34 * edge ** 1.7) * (0.55 + 0.65 * random())
    const lean = (random() - 0.5) * 0.9
    const bend = 0.16 * gust(x0, time) + push(x0) / 42
    const lit =
      power > 0 &&
      x0 > center - 50 &&
      toBlade(blade, x0, img.h - 20) < 270 * power
    for (let k = 0; k <= tall; k++) {
      const t = k / tall
      const half = 1.4 * (1 - t)
      for (let j = -half; j <= half + 0.01; j += 0.7) {
        const rim = lit && t > 0.45 && j <= -half + 0.7
        img.set(
          x0 + (lean + bend) * tall * t * t + j,
          img.h - 1 - k,
          rim ? rimColor : "#100c1a",
        )
      }
    }
  }
}

/** Высота гребня холма в точке x: пологая вершина с неровностями */
export const crestAt = (x, center, top) =>
  top +
  0.0011 * Math.max(0, Math.abs(x - center) - 34) ** 1.85 +
  1.6 * Math.sin(x * 0.045) +
  1.1 * Math.sin(x * 0.13 + 2)

/** Редкие травинки перед лапами панды: без них она стояла бы на холме, как наклейка */
export function drawTufts(img, { center, top, dy = 0, time = 0 }) {
  const random = rng(83)
  for (let n = 0; n < 54; n++) {
    const x0 = center + (random() - 0.5) * 124
    const tall = 3 + 6 * random()
    const lean = (random() - 0.35) * 0.8 + 0.34 * gust(x0, time)
    const root = Math.round(crestAt(x0, center, top)) + dy + 2
    for (let k = 0; k <= tall; k++) {
      const t = k / tall
      img.set(x0 + lean * tall * t * t, root - k, "#0d0a16")
      if (t < 0.5) img.set(x0 + 1 + lean * tall * t * t, root - k, "#0d0a16")
    }
  }
}

/**
 * Холм первой сцены: чёрный силуэт с травой по гребню. Там, где за травой луна, у неё
 * светлая кромка. dy — сдвиг вниз, пока камера смотрит выше
 */
export function drawHill(img, { center, top, dy = 0, time = 0 }) {
  const body = "#0d0a16"
  for (let x = 0; x < img.w; x++) {
    const from = Math.round(crestAt(x, center, top)) + dy
    for (let y = Math.max(0, from); y < img.h; y++) img.set(x, y, body)
  }
  const random = rng(61)
  for (let n = 0; n < 420; n++) {
    const x0 = random() * img.w
    const away = Math.abs(x0 - center)
    // под самой пандой трава ниже: видны лапы
    const tall =
      (away < 34 ? 3.5 : 5 + 13 * Math.min(1, (away - 34) / 210)) *
      (0.5 + 0.8 * random())
    const lean = (random() - 0.35) * 0.8
    const bend = 0.34 * gust(x0, time)
    const root = Math.round(crestAt(x0, center, top)) + dy + 1
    const edge = random() < 0.4 && away < 190
    for (let k = 0; k <= tall; k++) {
      const t = k / tall
      const half = 1 * (1 - t)
      for (let j = -half; j <= half + 0.01; j += 0.7)
        img.set(
          x0 + (lean + bend) * tall * t * t + j,
          root - k,
          edge && t > 0.55 && j <= -half + 0.7 ? "#4a3350" : body,
        )
    }
  }
}
