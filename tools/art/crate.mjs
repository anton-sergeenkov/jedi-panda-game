// Ящик: дощатый, на рамке из брусьев, с выжженным отпечатком лапы — внутри припасы для панды.
// Кадры: целый ящик и как он разлетается от удара; на земле остаётся немного обломков. Стоит на
// нижнем крае кадра, по центру. Доски летят вправо: если ударили справа, кадр отражает Crate.ts
import { Img, asepriteJson, frameLayers, hash } from "./lib.mjs"
import { INK, WOOD } from "./palette.mjs"

const FRAME = { width: 120, height: 64 }
/** Ящик вместе с контуром */
const SIZE = 28
/** Левый верхний угол ящика в кадре */
const AT = { x: (FRAME.width - SIZE) / 2, y: FRAME.height - SIZE }

const BEAM_TONES = { high: WOOD.high, base: WOOD.light, dark: WOOD.base }
const BOARD_TONES = { high: "#66422a", base: WOOD.base, dark: "#482d1c" }
const NAIL_GLINT = "#d3a566"

/**
 * Цвет точки доски или бруса w×h: сверху и справа светлый край, снизу и слева тень, по длине —
 * редкие волокна
 */
function plankColor(i, j, w, h, tones, seed) {
  const along = w >= h
  const [k, across] = along ? [i, j] : [j, i]
  if (along ? j === 0 : i === w - 1) return tones.high
  if (along ? j === h - 1 : i === 0) return tones.dark
  return hash(Math.floor(k / 5), across, seed) < 0.14 ? tones.dark : tones.base
}
function plank(img, x, y, w, h, tones, seed) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++)
      img.set(x + i, y + j, plankColor(i, j, w, h, tones, seed))
}

/** Выжженный отпечаток лапы */
const PAW = [
  "...kk..kk...",
  "...kk..kk...",
  "kk.kk..kk.kk",
  "kk........kk",
  "kk..kkkk..kk",
  "...kkkkkk...",
  "..kkkkkkkk..",
  "..kkkkkkkk..",
  "...kk..kk...",
]
const BURNT = "#2a170f"

/** Брусья рамки толщиной BEAM, между ними — доски */
const BEAM = 5
const OUTER = SIZE - 2 // без контура
const INNER = OUTER - BEAM * 2

function drawWhole() {
  const img = new Img(SIZE, SIZE)
  const at = 1 + BEAM
  const end = at + INNER
  for (let i = 0; i < 2; i++)
    plank(img, at, at + i * 8, INNER, 8, BOARD_TONES, 31 + i)
  // рамка бросает на доски тень
  img.rect(at, at, INNER, 1, WOOD.dark).rect(end - 1, at, 1, INNER, WOOD.dark)
  PAW.forEach((row, y) =>
    [...row].forEach(
      (c, x) => c === "k" && img.set(at + 2 + x, at + 4 + y, BURNT),
    ),
  )
  plank(img, 1, at, BEAM, INNER, BEAM_TONES, 21)
  plank(img, end, at, BEAM, INNER, BEAM_TONES, 22)
  plank(img, 1, 1, OUTER, BEAM, BEAM_TONES, 23)
  plank(img, 1, end, OUTER, BEAM, BEAM_TONES, 24)
  for (const x of [1, end]) {
    // стыки стойки с брусьями и гвозди
    img.rect(x, at, BEAM, 1, WOOD.dark).rect(x, end - 1, BEAM, 1, WOOD.dark)
    for (const y of [1, end])
      img.set(x + 2, y + 2, INK).set(x + 3, y + 1, NAIL_GLINT)
  }
  // контур, углы чуть скруглены
  for (let k = 1; k < SIZE - 1; k++)
    img
      .set(k, 0, INK)
      .set(k, SIZE - 1, INK)
      .set(0, k, INK)
      .set(SIZE - 1, k, INK)
  return new Img(FRAME.width, FRAME.height).blit(img, AT.x, AT.y)
}

// ---------- как ящик разлетается ----------

// Координаты обломков: x — от середины ящика, y — вниз от земли (вверх — минус)
const { Layer, composite } = frameLayers(
  FRAME.width,
  FRAME.height,
  FRAME.width / 2 - 0.5,
  FRAME.height - 1,
)
const GRAVITY = 1000

/**
 * Обломки: размер, где был в ящике, скорость px/с, вращение °/с. Упав, исчезают. Остаётся только
 * нижний брус, переломленный пополам. У его половин вместо скорости rest: где лежит, сколько
 * градусов прокрутился и через сколько мс упал. teeth — насколько короче каждый слой древесины на
 * сломе; у правой половины слом слева (mirror)
 */
const PIECES = [
  { w: 16, h: 8, at: [0, -18], v: [70, -190], spin: 420, board: true },
  { w: 16, h: 8, at: [0, -10], v: [120, -110], spin: -300, board: true },
  { w: 5, h: 16, at: [-11, -14], v: [-60, -150], spin: -520 },
  { w: 5, h: 16, at: [11, -14], v: [105, -140], spin: 480 },
  { w: 14, h: 5, at: [-7, -25], v: [-25, -220], spin: -380 },
  { w: 12, h: 5, at: [7, -25], v: [80, -205], spin: 560 },
  {
    w: 13,
    h: 5,
    at: [-7, -3],
    teeth: [0, 2, 1, 5, 6],
    rest: { at: [-7, -3], angle: -360, ms: 340 },
  },
  {
    w: 12,
    h: 5,
    at: [7, -3],
    teeth: [7, 5, 6, 2, 0],
    mirror: true,
    rest: { at: [7, -3], angle: 360, ms: 380 },
  },
]
/** Щепки: откуда и с какой скоростью летят. Упавшие рядом остаются лежать */
const SPLINTERS = [
  { at: [-8, -22], v: [-90, -200] },
  { at: [-2, -24], v: [40, -250] },
  { at: [6, -20], v: [100, -210] },
  { at: [10, -12], v: [150, -120] },
  { at: [-10, -10], v: [-120, -90] },
  { at: [3, -14], v: [75, -260] },
  { at: [-12, -16], v: [-12, -120] },
  { at: [12, -14], v: [14, -160] },
]
/** Дальше от середины щепки не остаются: ящик может стоять у края мостков */
const LITTER = 18

/** Где обломок через t секунд: летит по дуге, упав — ложится плашмя и немного скользит */
function fly({ w, h, at, v, spin, rest }, t) {
  if (rest) {
    // скорость такая, чтобы за отведённое время попасть на место
    const all = rest.ms / 1000
    const k = Math.min(1, t / all)
    const vy = (rest.at[1] - at[1]) / all - (GRAVITY * all) / 2
    return {
      x: at[0] + (rest.at[0] - at[0]) * k,
      y: at[1] + vy * k * all + (GRAVITY * (k * all) ** 2) / 2,
      angle: rest.angle * k,
      landed: 0,
    }
  }
  const lying = -Math.min(w, h) / 2 - 0.5
  // время до земли: y0 + vy·t + g·t²/2 = lying
  const fall =
    (-v[1] + Math.sqrt(v[1] ** 2 - 2 * GRAVITY * (at[1] - lying))) / GRAVITY
  if (t < fall)
    return {
      x: at[0] + v[0] * t,
      y: at[1] + v[1] * t + (GRAVITY * t * t) / 2,
      angle: spin * t,
      landed: 0,
    }
  const slide = Math.min(1, (t - fall) / 0.12)
  const flat = Math.round((spin * fall) / 180) * 180 + (w >= h ? 0 : 90)
  return {
    x: at[0] + v[0] * (fall + 0.03 * slide),
    y: lying,
    angle: flat,
    landed: t - fall,
  }
}

/** Обломан ли конец доски в этой точке: на концах — зубцы вдоль волокон */
function tornOff(i, j, { w, h, teeth }, seed) {
  if (teeth) return i >= w - teeth[j]
  const [k, across, length] = w >= h ? [i, j, w] : [j, i, h]
  const longest = Math.min(4, length / 4)
  const tooth = (end) => Math.floor(hash(across, end, seed) * longest)
  return k < tooth(0) || k >= length - tooth(1)
}

/** Повёрнутая доска со своим контуром. fade — исчезает: остаётся через пиксель */
function pieceLayer(piece, { x, y, angle }, seed, fade) {
  const { w, h, board, mirror } = piece
  const layer = new Layer({ edge: fade ? null : INK })
  const a = (angle * Math.PI) / 180
  const [cos, sin] = [Math.cos(a), Math.sin(a)]
  const reach = Math.ceil(Math.hypot(w, h) / 2)
  // ниже земли обломок не рисуем: последняя строка кадра — под его контур
  for (let py = Math.floor(y) - reach; py <= Math.min(y + reach, -1); py++)
    for (let px = Math.floor(x) - reach; px <= x + reach; px++) {
      if (fade && (px + py) % 2) continue
      const [dx, dy] = [px - x, py - y]
      const along = Math.floor(dx * cos + dy * sin + w / 2)
      const i = mirror ? w - 1 - along : along
      const j = Math.floor(-dx * sin + dy * cos + h / 2)
      if (i < 0 || j < 0 || i >= w || j >= h) continue
      if (tornOff(i, j, piece, seed)) continue
      layer.set(
        px,
        py,
        plankColor(i, j, w, h, board ? BOARD_TONES : BEAM_TONES, seed),
      )
    }
  return layer
}

/** Моменты кадров, мс от удара */
const TIMES = [15, 55, 100, 150, 205, 265, 330, 395, 460, 520, 580, 650]

function drawBroken(ms) {
  const t = ms / 1000
  const parts = PIECES.flatMap((piece, i) => {
    const place = fly(piece, t)
    if (place.landed > 0.12) return []
    return [pieceLayer(piece, place, 40 + i, place.landed > 0.05)]
  })
  const splinters = new Layer({ edge: null })
  for (const { at, v } of SPLINTERS) {
    const fall =
      (-v[1] + Math.sqrt(v[1] ** 2 - 2 * GRAVITY * (at[1] + 2))) / GRAVITY
    const s = Math.min(t, fall)
    const [x, y] = [at[0] + v[0] * s, at[1] + v[1] * s + (GRAVITY * s * s) / 2]
    if (t > fall && Math.abs(x) > LITTER) continue
    splinters.set(x, y, NAIL_GLINT)
    splinters.set(x - Math.sign(v[0]), y + 1, WOOD.high)
  }
  const img = new Img(FRAME.width, FRAME.height)
  const { frame, clipped } = composite([...parts, splinters])
  if (clipped) throw new Error(`crate: обломки выходят за кадр в ${ms} мс`)
  for (const [key, color] of frame)
    img.set(key % FRAME.width, Math.floor(key / FRAME.width), color)
  return img
}

/** Лист кадров в одну строку и JSON в формате экспорта Aseprite */
export function buildCrate() {
  const { width, height } = FRAME
  const frames = [
    { tag: "whole", ms: 100, picture: drawWhole() },
    ...TIMES.map((ms, i) => ({
      tag: "break",
      ms: (TIMES[i + 1] ?? ms + 100) - ms,
      picture: drawBroken(ms),
    })),
  ]
  const img = new Img(width * frames.length, height)
  frames.forEach(({ picture }, i) => img.blit(picture, i * width, 0))
  return { img, json: asepriteJson(frames, width, height, "crate.png") }
}
