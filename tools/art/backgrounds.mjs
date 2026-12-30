// Параллакс-фоны 640×360. Слои гор и бамбука бесшовно повторяются по горизонтали:
// все синусоиды имеют целое число периодов на ширину, координаты берутся по модулю ширины
import { Img, dither, hash, rng } from "./lib.mjs"
import { BAMBOO, FAR, HILLS, MOON, SKY, STAR } from "./palette.mjs"

export const BG = { width: 640, height: 360 }

const { width: W, height: H } = BG
const TAU = Math.PI * 2
const wrap = (x) => ((Math.round(x) % W) + W) % W

/** Линия хребта: [амплитуда, частота, фаза, острый] — острые пики дают «1 − |sin|» */
function ridgeLine(base, terms) {
  const ys = new Array(W)
  for (let x = 0; x < W; x++) {
    let y = base
    for (const [amp, freq, phase, sharp] of terms) {
      y -= sharp
        ? amp * (1 - Math.abs(Math.sin((Math.PI * freq * x) / W + phase)))
        : amp * Math.sin((TAU * freq * x) / W + phase)
    }
    ys[x] = Math.round(y)
  }
  return ys
}

// Порог появления тумана по строкам: соседние строки включаются в разное время
const ROW_THRESHOLD = [0.1, 0.6, 0.35, 0.85, 0.22, 0.72, 0.47, 0.97]

/**
 * Туман снизу: от from до to всё больше пикселей заменяется цветом тумана, ниже to — сплошной туман.
 * Туман лежит длинными горизонтальными полосами, а не шахматным дизерингом: слои фона
 * прокручиваются по горизонтали, и шахматка при сдвиге на 1 px инвертируется — экран мерцает.
 * Полоса при сдвиге просто едет. Синусы с целым числом периодов на ширину — стык без шва.
 */
function fogAt(x, y, from, to) {
  if (y >= to) return true
  if (y < from) return false
  const t = (y - from) / (to - from)
  const row = y >> 1 // полосы по 2 px: мягче, чем строки по 1 px
  const wave =
    0.22 * Math.sin((TAU * 3 * x) / W + row * 1.7) +
    0.12 * Math.sin((TAU * 8 * x) / W + row * 0.9)
  return t + wave > ROW_THRESHOLD[row % ROW_THRESHOLD.length]
}

// ---------- небо ----------

/**
 * Здесь в игре имя босса. Небо стоит на месте, и звезда у самых букв читалась бы как точка
 */
const BOSS_NAME = { left: 512, top: 20, bottom: 34 }

function sky() {
  const img = new Img(W, H)
  const horizon = 300
  for (let y = 0; y < H; y++) {
    const f = Math.min(y / horizon, 1) * (SKY.length - 1)
    const band = Math.min(Math.floor(f), SKY.length - 2)
    const t = f - band
    for (let x = 0; x < W; x++) {
      // ровные полосы, дизеринг только на переходе
      const next = t > 0.6 && dither(x, y, (t - 0.6) / 0.4)
      img.set(x, y, next ? SKY[band + 1] : SKY[band])
    }
  }

  // звёзды: гуще вверху
  const random = rng(77)
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(random() * W)
    const y = Math.floor(Math.pow(random(), 1.8) * 190)
    const bright = random() < 0.15
    const rays = bright && random() < 0.4
    if (x > BOSS_NAME.left && y > BOSS_NAME.top && y < BOSS_NAME.bottom)
      continue
    img.set(x, y, bright ? STAR.bright : STAR.dim)
    if (rays) {
      img
        .set(x - 1, y, STAR.dim)
        .set(x + 1, y, STAR.dim)
        .set(x, y - 1, STAR.dim)
        .set(x, y + 1, STAR.dim)
    }
  }

  // луна с ореолом
  const moon = { x: 452, y: 96, r: 34 }
  for (let y = moon.y - 60; y <= moon.y + 60; y++) {
    for (let x = moon.x - 60; x <= moon.x + 60; x++) {
      const d = Math.hypot(x - moon.x, y - moon.y)
      if (
        d > moon.r &&
        d < moon.r + 22 &&
        dither(x, y, ((moon.r + 22 - d) / 22) * 0.55)
      )
        img.set(x, y, MOON.glow)
    }
  }
  img.disc(moon.x, moon.y, moon.r, MOON.base)
  for (let y = moon.y - moon.r; y <= moon.y + moon.r; y++) {
    for (let x = moon.x - moon.r; x <= moon.x + moon.r; x++) {
      const dx = x - moon.x
      const dy = y - moon.y
      if (dx * dx + dy * dy > moon.r * moon.r) continue
      // освещённая сторона справа сверху, тень слева снизу
      const light = (dx - dy) / (moon.r * 1.4)
      if (light > 0.45) img.set(x, y, MOON.light)
      else if (light < -0.55 && dither(x, y, Math.min((-light - 0.55) * 3, 1)))
        img.set(x, y, MOON.shade)
    }
  }
  for (const [cx, cy, r] of [
    [-12, -8, 6],
    [8, 10, 8],
    [-6, 16, 4],
    [14, -14, 3],
    [-18, 8, 3],
    [2, -2, 2],
  ]) {
    img.disc(moon.x + cx, moon.y + cy, r, MOON.shade)
    img.disc(
      moon.x + cx + 1,
      moon.y + cy - 1,
      Math.max(r - 1.5, 0.6),
      MOON.base,
    )
  }

  // вытянутые облака, подсвеченные луной сверху
  for (const [cx, cy, length, thick] of [
    [410, 122, 200, 8],
    [540, 142, 130, 5],
    [120, 74, 170, 6],
    [250, 168, 240, 7],
  ]) {
    const half = length / 2
    for (let x = Math.round(cx - half); x <= cx + half; x++) {
      const k = 1 - Math.pow((x - cx) / half, 2)
      const t = Math.max(1, Math.round(thick * k))
      for (let j = 0; j < t; j++) {
        const y = cy - Math.round(t / 2) + j
        const band = Math.min(
          Math.floor((y / horizon) * (SKY.length - 1)),
          SKY.length - 1,
        )
        img.set(
          wrap(x),
          y,
          j === 0
            ? SKY[Math.min(band + 2, SKY.length - 1)]
            : SKY[Math.max(band - 1, 0)],
        )
      }
    }
  }
  return img
}

// ---------- дальние горы ----------

function mountains() {
  const img = new Img(W, H)
  const big = [
    [62, 2, 0.4, true],
    [30, 5, 1.3, true],
  ]
  const ridge = ridgeLine(232, [
    ...big,
    [12, 11, 0.2, true],
    [4, 29, 2.1, false],
  ])
  // грани освещены по сглаженному хребту: граница света идёт от вершины вниз-влево
  const smooth = ridgeLine(232, big)
  const litFace = (x, y) => {
    const sx = wrap(x - (y - smooth[wrap(x)]) * 0.7)
    return smooth[wrap(sx + 2)] - smooth[wrap(sx - 2)] > 0.4
  }
  for (let x = 0; x < W; x++) {
    const top = ridge[x]
    const slope = ridge[wrap(x + 1)] - ridge[wrap(x - 1)]
    for (let y = top; y < H; y++) {
      let color = litFace(x, y) ? FAR.lit : FAR.body
      const depth = y - top
      // склоны, обращённые к свету (справа), подсвечены у гребня
      if (slope > 0 && depth < Math.min(4, 1 + slope)) color = FAR.rim
      if (top < 168 && depth < 6 + (hash(x, 0, 3) < 0.5 ? 1 : 0) && y < 176)
        color = slope > 0 ? FAR.snow : FAR.rim
      if (fogAt(x, y, 244, 300)) color = FAR.fog
      img.set(x, y, color)
    }
  }
  return img
}

// ---------- холмы с пагодой и соснами ----------

function pagoda(img, cx, baseY, tiers) {
  let y = baseY
  for (let i = 0; i < tiers; i++) {
    const half = 16 - i * 2.5
    const body = half - 4
    // стены яруса и светящиеся окна
    for (let j = 0; j < 6; j++) {
      for (let x = Math.round(cx - body); x <= Math.round(cx + body); x++)
        img.set(x, y - j, HILLS.dark)
    }
    for (let x = Math.round(cx - body) + 2; x <= cx + body - 2; x += 4) {
      if (hash(x, i, 4) < 0.6)
        img.set(x, y - 3, HILLS.window).set(x, y - 2, HILLS.window)
    }
    y -= 6
    // крыша с загнутыми концами
    for (let j = 0; j < 3; j++) {
      const w = half - j * 2
      for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++)
        img.set(x, y - j, j === 2 ? HILLS.rim : HILLS.dark)
    }
    img
      .set(Math.round(cx - half) - 1, y - 1, HILLS.dark)
      .set(Math.round(cx + half) + 1, y - 1, HILLS.dark)
    img.set(Math.round(cx + half) + 1, y - 2, HILLS.rim)
    y -= 3
  }
  // шпиль
  for (let j = 0; j < 12; j++) img.set(cx, y - j, HILLS.dark)
  for (const j of [3, 6, 9])
    img.set(cx - 1, y - j, HILLS.dark).set(cx + 1, y - j, HILLS.dark)
}

function shrine(img, cx, baseY) {
  for (let j = 0; j < 8; j++)
    for (let x = cx - 10; x <= cx + 10; x++) img.set(x, baseY - j, HILLS.dark)
  img.set(cx - 3, baseY - 4, HILLS.window).set(cx + 3, baseY - 4, HILLS.window)
  for (let j = 0; j < 6; j++) {
    const w = 16 - j * 2.5
    for (let x = Math.round(cx - w); x <= Math.round(cx + w); x++)
      img.set(x, baseY - 8 - j, j === 5 ? HILLS.rim : HILLS.dark)
  }
  img
    .set(cx - 17, baseY - 9, HILLS.dark)
    .set(cx + 17, baseY - 9, HILLS.dark)
    .set(cx + 17, baseY - 10, HILLS.rim)
}

/** Японская сосна: изогнутый ствол и плоские «подушки» хвои */
function pine(img, x, baseY, height, lean, seed) {
  const random = rng(seed)
  for (let j = 0; j < height; j++) {
    const px = x + Math.round(lean * Math.sin((j / height) * Math.PI * 0.8))
    img
      .set(wrap(px), baseY - j, HILLS.dark)
      .set(wrap(px + 1), baseY - j, HILLS.dark)
  }
  const pads = 3 + Math.floor(random() * 2)
  for (let i = 0; i < pads; i++) {
    const j = height - i * (height / (pads + 0.5)) - 2
    const px =
      x +
      Math.round(lean * Math.sin((j / height) * Math.PI * 0.8)) +
      Math.round((random() - 0.5) * 12)
    const w = 6 + random() * 6 - i
    const h = 2 + Math.floor(random() * 2)
    for (let dy = -h; dy <= h; dy++) {
      const half = Math.round(
        w * Math.sqrt(1 - (dy * dy) / ((h + 0.5) * (h + 0.5))),
      )
      for (let dx = -half; dx <= half; dx++) {
        img.set(
          wrap(px + dx),
          Math.round(baseY - j + dy),
          dy === -h ? HILLS.rim : HILLS.dark,
        )
      }
    }
  }
}

function hills() {
  const img = new Img(W, H)
  const ridge = ridgeLine(228, [
    [18, 2, 1.1, false],
    [10, 3, 0.3, false],
    [5, 7, 2.2, false],
    [2, 17, 0.7, false],
  ])
  for (let x = 0; x < W; x++) {
    const slope = ridge[wrap(x + 1)] - ridge[wrap(x - 1)]
    for (let y = ridge[x]; y < H; y++) {
      let color = HILLS.body
      if (slope > 0 && y - ridge[x] < 2) color = HILLS.rim
      if (fogAt(x, y, 250, 300)) color = HILLS.fog
      img.set(x, y, color)
    }
  }
  const top = (x) => ridge[wrap(x)]
  pagoda(img, 170, top(170) + 2, 5)
  shrine(img, 486, top(486) + 2)
  const random = rng(5)
  for (let i = 0; i < 16; i++) {
    const x = Math.floor(random() * W)
    if (Math.abs(x - 170) < 26 || Math.abs(x - 486) < 22) continue
    pine(
      img,
      x,
      top(x) + 3,
      14 + Math.floor(random() * 16),
      (random() - 0.5) * 10,
      100 + i,
    )
  }
  return img
}

// ---------- бамбуковая роща ----------

function bamboo() {
  const img = new Img(W, H)
  const random = rng(9)
  const fade = (x, y) => fogAt(x, y, 205, 292)
  const stalks = []
  let x = 10
  while (x < W) {
    const cluster = 2 + Math.floor(random() * 2)
    for (let i = 0; i < cluster; i++) {
      stalks.push({
        x: x + i * (10 + Math.floor(random() * 6)),
        width: 5 + Math.floor(random() * 3),
        lean: (random() - 0.5) * 0.1,
      })
    }
    x += 150 + Math.floor(random() * 100)
  }
  for (const stalk of stalks) {
    const nodeGap = 26 + Math.floor(random() * 12)
    const nodeOffset = Math.floor(random() * nodeGap)
    for (let y = 0; y < 290; y++) {
      const cx = stalk.x + stalk.lean * (290 - y)
      for (let i = 0; i < stalk.width; i++) {
        const px = wrap(cx + i)
        let color =
          i >= stalk.width - 2
            ? BAMBOO.light
            : i === 0
              ? BAMBOO.node
              : BAMBOO.stalk
        if ((y + nodeOffset) % nodeGap === 0) color = BAMBOO.light
        if ((y + nodeOffset) % nodeGap === 1) color = BAMBOO.node
        img.set(px, y, fade(px, y) ? BAMBOO.fog : color)
      }
    }
  }
  // листья: пучки узких штрихов у верхушек и вдоль стеблей
  for (let i = 0; i < 120; i++) {
    const stalk = stalks[Math.floor(random() * stalks.length)]
    const y0 = Math.floor(Math.pow(random(), 2.2) * 190)
    const cx = stalk.x + stalk.lean * (290 - y0)
    const dir = random() < 0.5 ? -1 : 1
    const length = 8 + Math.floor(random() * 8)
    const droop = 0.3 + random() * 0.5
    for (let j = 0; j < length; j++) {
      const px = wrap(cx + (dir > 0 ? stalk.width : -1) + dir * j)
      const py = Math.round(y0 + j * droop)
      if (fade(px, py)) continue
      img.set(px, py, j > length / 2 ? BAMBOO.leafLight : BAMBOO.leaf)
      if (j > 1 && j < length - 2) img.set(px, py + 1, BAMBOO.leaf)
    }
  }
  // сплошная полоса тумана внизу
  for (let y = 292; y < H; y++)
    for (let px = 0; px < W; px++) img.set(px, y, BAMBOO.fog)
  for (let y = 258; y < 292; y++) {
    for (let px = 0; px < W; px++)
      if (!img.isSet(px, y) && fogAt(px, y, 258, 292))
        img.set(px, y, BAMBOO.fog)
  }
  return img
}

export function buildBackgrounds() {
  return {
    sky: sky(),
    mountains: mountains(),
    hills: hills(),
    bamboo: bamboo(),
  }
}
