// Решётка, которая запирает арену: падает за спиной у героя и загорается. Прутья — те же тайлы,
// что у ворот на уровне, огонь — призрачный огонь сёгуна, но неяркий и полупрозрачный: видно
// должно быть решётку, а не пламя
import { smoothNoise } from "./ghost.mjs"
import { Img, asepriteJson, hash, rgb } from "./lib.mjs"
import { GHOST } from "./palette.mjs"
import { TILE, gateTile } from "./tileset.mjs"

const CYCLE = Math.PI * 2
const wave = (turns) => Math.sin(CYCLE * turns)

/** Проход, который закрывает решётка: от земли до балки ворот */
const GATE = { width: 2 * TILE, height: 9 * TILE }
/** Упавшая решётка: на столько px её острия ушли в землю */
const SINK = 3
/** Поднятая: на столько px выше, из-под балки видны только острия */
const LIFT = 138
/** Кадр. Поля по бокам и сверху — для огня, снизу — для отсвета на траве */
const FRAME = { width: 64, height: 156, ox: 32, oy: 152 }

/** Цвета огня: с какого жара начинается каждый */
const TONES = [
  [0.86, GHOST.light + "88"],
  [0.6, "#f8502a80"],
  [0.36, GHOST.base + "80"],
  [0.14, "#b81c2270"],
  [0, GHOST.dark + "58"],
]

/**
 * Языки огня: x — от середины решётки и from — от земли, где язык начинается; height — высота,
 * half — половина ширины, px; rest — какая доля высоты остаётся, когда язык опадает; за цикл он
 * вытягивается turns раз, phase — когда, доля цикла
 */
const BEHIND = [
  { x: -14, height: 96, half: 8, phase: 0.7 },
  { x: -6, height: 132, half: 10, phase: 0.3 },
  { x: 5, height: 146, half: 10, phase: 0.05 },
  { x: 14, height: 106, half: 8, phase: 0.55 },
]
/** Перед решёткой огонь ниже, чтобы её было видно */
const LOW = [
  { x: -12, height: 38, half: 5.5, phase: 0.1 },
  { x: -1, height: 52, half: 6, phase: 0.6 },
  { x: 10, height: 42, half: 5.5, phase: 0.35 },
]
/**
 * Выше горят перекладины: на каждой до трёх огоньков, чем выше, тем реже. Перекладин RAILS, идут
 * они через полтайла
 */
const RAILS = 17
const ON_RAILS = Array.from({ length: 3 * RAILS }, (_, i) => {
  const [n, row] = [i % 3, Math.floor(i / 3)]
  const random = (k) => hash(n, row, 41 + k)
  const from = 10 + row * (TILE / 2)
  if (random(0) > 0.62 - from / 330) return null
  const size = 0.75 + 0.5 * random(4)
  return {
    x: 11 * (n - 1) + 5 * (random(1) - 0.5),
    from,
    height: 14 * size,
    half: 3.6 * size,
    rest: 0.2,
    turns: random(3) < 0.5 ? 1 : 2,
    phase: random(2),
  }
}).filter(Boolean)
const AHEAD = [...LOW, ...ON_RAILS]

/** Узор, по которому огонь рвётся: клетка height×width px, за цикл поднимается на turns клеток */
const BILLOWS = { height: 20, width: 5, turns: 6, seed: 5 }
const RIPPLES = { height: 10, width: 3.4, turns: 12, seed: 9 }
const rising = (x, h, t, { height, width, turns, seed }) =>
  smoothNoise(h / height - t * turns, x / width + 50, seed, turns)

/**
 * Жар языков tongues в точке: x — от середины решётки, h — над землёй, px. Больше нуля — огонь,
 * и чем больше, тем он горячее. share — насколько он разгорелся
 */
function heatOf(tongues, x, h, t, share) {
  let heat = -1
  for (const tongue of tongues) {
    const {
      x: x0,
      from = 0,
      height,
      half,
      rest = 0.8,
      turns = 1,
      phase,
    } = tongue
    if (from > share * GATE.height) continue
    const beat = 0.5 + 0.5 * wave(turns * t + phase)
    const k = (h - from) / (share * height * (rest + (1 - rest) * beat))
    if (k < -0.3 || k >= 1) continue
    const lean = (0.8 + height / 20) * k * wave(t + phase - k / 2)
    const width = half * (k < 0 ? 1 + 3 * k : (1 - k) ** 0.7)
    heat = Math.max(heat, 1 - Math.abs(x - x0 - lean) / width - 0.3 * k)
  }
  if (heat < -0.5) return heat
  const torn = 0.6 * rising(x, h, t, BILLOWS) + 0.4 * rising(x, h, t, RIPPLES)
  return heat + 0.7 * (torn - 0.5)
}

/** Отсвет на столбе ворот и на траве: чем дальше от решётки и от земли, тем слабее */
function glow(x, h, share) {
  const far = Math.max(0, Math.abs(x) - 15) / 9 + Math.max(0, h) / 120
  if (far >= share) return null
  return GHOST.base + (far < 0.5 * share ? "30" : "18")
}

/** Полупрозрачный цвет: поверх прутьев смешивается с ними, в просветах остаётся прозрачным */
function glaze(img, x, y, color) {
  if (!img.isSet(x, y)) return img.set(x, y, color)
  const i = (y * img.w + x) * 4
  const [r, g, b, alpha] = rgb(color)
  for (const [n, c] of [r, g, b].entries())
    img.px[i + n] += ((c - img.px[i + n]) * alpha) / 255
}

const [MIDDLE, BOTTOM] = [gateTile(false), gateTile(true)]

/** lift — на сколько px решётка поднята, share — насколько разгорелась, t — момент цикла */
function draw(img, left, { lift = 0, share = 0, t = 0 }) {
  const { width, height, ox, oy } = FRAME
  for (let h = 0; h < GATE.height; h++) {
    const up = h + SINK - lift
    if (up < 0) continue
    const [tile, sy] = [up < TILE ? BOTTOM : MIDDLE, TILE - 1 - (up % TILE)]
    for (let x = 0; x < GATE.width; x += TILE)
      img.blit(tile, left + ox - GATE.width / 2 + x, oy - 1 - h, { sy, h: 1 })
  }
  if (!share) return
  for (let px = 0; px < width; px++) {
    for (let py = 0; py < height; py++) {
      const [x, h] = [px - ox, oy - 1 - py]
      const wood = img.isSet(left + px, py)
      const heat =
        h < 0
          ? -1
          : Math.max(
              heatOf(AHEAD, x, h, t, share),
              wood ? -1 : heatOf(BEHIND, x, h, t, share),
            )
      const color =
        heat > 0
          ? TONES.find(([from]) => heat > from)[1]
          : !wood && glow(x, h, share)
      if (color) glaze(img, left + px, py, color)
    }
  }
}

/**
 * fall — падает: первый кадр — поднята, так она ждёт героя. ignite — загорается, начиная с
 * холодной, burn — горит
 */
export function buildGate() {
  const FALL = 12
  const BURN = 16
  const IGNITE = [0, 0.25, 0.5, 0.8, 1]
  const frames = [
    ...Array.from({ length: FALL }, (_, i) => ({
      tag: "fall",
      ms: 30,
      lift: Math.round(LIFT * (1 - (i / (FALL - 1)) ** 2)),
    })),
    // Разгорается так, чтобы без скачка перейти в цикл
    ...IGNITE.map((share, i) => ({
      tag: "ignite",
      ms: 60,
      share,
      t: 1 + (i - IGNITE.length) / BURN,
    })),
    ...Array.from({ length: BURN }, (_, i) => ({
      tag: "burn",
      ms: 70,
      share: 1,
      t: i / BURN,
    })),
  ]
  const { width, height } = FRAME
  const img = new Img(width * frames.length, height)
  frames.forEach((frame, i) => draw(img, i * width, frame))
  return {
    img,
    json: asepriteJson(frames, width, height, "gate.png", frames.length),
  }
}
