// Тайлсет уровня 16×16: земля с мхом и каменная кладка (по 16 вариантов краёв),
// деревянные мостки, декор. Раскладка описана в @notes/art-pipeline.md
import { Img, dither, hash, rng } from "./lib.mjs"
import {
  BONE,
  CANE,
  EARTH,
  GHOST,
  GOLD,
  INK,
  LACQUER,
  MOSS,
  PAPER,
  RED,
  ROPE,
  STEEL,
  STONE,
  WOOD,
} from "./palette.mjs"

export const TILE = 16
export const COLUMNS = 8
export const ROWS = 18

const at = (col, row) => row * COLUMNS + col

/** Знамя колышется на ветру: кадры одного цикла и длительность каждого, мс */
const BANNER_WAVE = { frames: 8, ms: 110 }
/** Призрачный огонь в жаровне */
const BRAZIER_FIRE = { frames: 4, ms: 130 }

/**
 * Номера тайлов (с нуля; в карте Tiled к ним прибавляется firstgid = 1).
 * Маска краёв: какие стороны тайла граничат с пустотой — N=1, E=2, S=4, W=8
 */
export const TILES = {
  earth: (mask) => mask,
  earthFill: [at(0, 2), at(1, 2), at(2, 2)],
  earthTop: [at(3, 2), at(4, 2)],
  stone: (mask) => at(0, 3) + mask,
  stoneFill: [at(5, 5)],
  stoneTop: [at(6, 5)],
  plank: {
    left: at(0, 5),
    middle: at(1, 5),
    right: at(2, 5),
    single: at(3, 5),
  },
  post: at(4, 5),
  grass: [at(0, 6), at(1, 6), at(2, 6)],
  lily: [at(3, 6), at(4, 6)],
  rocks: at(5, 6),
  skull: at(6, 6),
  sword: at(7, 6),
  bamboo: { top: at(0, 7), middle: at(0, 8), leafy: at(0, 12), base: at(0, 9) },
  banner: [at(1, 7), at(1, 8), at(1, 9)],
  /** Кадры знамени: колонка — кадр. Движутся два верхних тайла, основание неподвижно */
  bannerWave: (frame) => [at(frame, 13), at(frame, 14)],
  lantern: [at(0, 10), at(0, 11)],
  grave: [at(1, 10), at(1, 11)],
  torii: { col: 2, row: 7, width: 6, height: 5 },
  fence: { left: at(1, 12), middle: at(2, 12), right: at(3, 12) },
  /** Застрявшая решётка ворот: твёрдая, под ней можно только пролезть */
  gate: { middle: at(0, 15), bottom: at(1, 15) },
  /** Указатель «присядь» перед низким проходом */
  sign: at(2, 15),
  bones: [at(3, 15), at(4, 15)],
  /** Балка, на которой стена лежит над низким проходом: нижний ряд кладки */
  beam: { left: at(5, 15), middle: at(6, 15), right: at(7, 15) },
  /** Подпорки балки: сверху вниз */
  prop: { left: [at(6, 16), at(6, 17)], right: [at(7, 16), at(7, 17)] },
  /** Жаровня: колонка — кадр огня */
  brazier: [at(0, 16), at(0, 17)],
  brazierFire: (frame) => at(frame, 16),
  pillar: {
    top: at(4, 16),
    base: at(4, 17),
    middle: at(1, 17),
    plain: at(2, 17),
  },
  jizo: [at(5, 16), at(5, 17)],
}

export const N = 1
export const E = 2
export const S = 4
export const W = 8

/** Данные тайлов для Tiled: сквозь мостки можно запрыгнуть снизу, знамя и огонь анимированы */
export const TILE_DATA = [
  ...Object.values(TILES.plank).map((id) => ({
    id,
    properties: [{ name: "oneWay", type: "bool", value: true }],
  })),
  ...TILES.bannerWave(0).map((_, part) => ({
    id: TILES.banner[part],
    animation: Array.from({ length: BANNER_WAVE.frames }, (_, frame) => ({
      duration: BANNER_WAVE.ms,
      tileid: TILES.bannerWave(frame)[part],
    })),
  })),
  {
    id: TILES.brazier[0],
    animation: Array.from({ length: BRAZIER_FIRE.frames }, (_, frame) => ({
      duration: BRAZIER_FIRE.ms,
      tileid: TILES.brazierFire(frame),
    })),
  },
]

/** Рисует ASCII-штамп; wrap — с переносом через край тайла (для бесшовной текстуры) */
function stamp(img, rows, ox, oy, legend, wrap = false) {
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      const color = legend[ch]
      if (!color) return
      let px = ox + x
      let py = oy + y
      if (wrap) {
        px &= TILE - 1
        py &= TILE - 1
      }
      img.set(px, py, color)
    }),
  )
}

// ---------- края террейна ----------

/** Форма тайла с учётом скруглённых углов. Снаружи тайла: пусто там, где сторона открыта */
function terrainShape(mask) {
  const cut = new Set()
  const corner = (cx, cy, sx, sy) => {
    cut.add(`${cx},${cy}`)
    cut.add(`${cx + sx},${cy}`)
    cut.add(`${cx},${cy + sy}`)
  }
  if (mask & N && mask & W) corner(0, 0, 1, 1)
  if (mask & N && mask & E) corner(15, 0, -1, 1)
  if (mask & S && mask & W) corner(0, 15, 1, -1)
  if (mask & S && mask & E) corner(15, 15, -1, -1)
  return (x, y) => {
    if (y < 0) return !(mask & N)
    if (y > 15) return !(mask & S)
    if (x < 0) return !(mask & W)
    if (x > 15) return !(mask & E)
    return !cut.has(`${x},${y}`)
  }
}

/** Контур по форме: пиксель формы, у которого сосед по 4 направлениям пуст */
function outlineShape(t, inShape) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      if (!inShape(x, y)) {
        t.clear(x, y)
        continue
      }
      if (
        !inShape(x + 1, y) ||
        !inShape(x - 1, y) ||
        !inShape(x, y + 1) ||
        !inShape(x, y - 1)
      ) {
        t.set(x, y, INK)
      }
    }
  }
}

/** Свет падает справа сверху (луна): правый край светлее, левый и нижний темнее */
function shadeSides(t, mask, inShape, colors) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      if (!inShape(x, y)) continue
      if (mask & E && x === 14) t.set(x, y, colors.rim)
      else if (mask & E && x === 13 && dither(x, y, 0.5))
        t.set(x, y, colors.rim)
      if (mask & W && x === 1) t.set(x, y, colors.shadow)
      else if (mask & W && x === 2 && dither(x, y, 0.5))
        t.set(x, y, colors.shadow)
      if (mask & S && y === 14) t.set(x, y, colors.bottom)
      else if (mask & S && y === 13 && dither(x, y, 0.5))
        t.set(x, y, colors.shadow)
    }
  }
}

// ---------- земля ----------

const EARTH_STAMPS = {
  legend: { l: EARTH.light, p: EARTH.pebble, d: EARTH.dark, D: EARTH.deep },
  pebbles: [
    ["lp", "dd"],
    [".lp", "llp", "dd."],
    ["lpp", "ddd"],
  ],
  dash: [["dd"], ["ddd"], ["D"]],
}

function earthTexture(t, seed) {
  t.rect(0, 0, TILE, TILE, EARTH.base)
  const random = rng(seed)
  const place = (list, count) => {
    for (let i = 0; i < count; i++) {
      const rows = list[Math.floor(random() * list.length)]
      stamp(
        t,
        rows,
        Math.floor(random() * TILE),
        Math.floor(random() * TILE),
        EARTH_STAMPS.legend,
        true,
      )
    }
  }
  place(EARTH_STAMPS.dash, 7)
  place(EARTH_STAMPS.pebbles, 3)
}

// Насколько глубоко свисает мох в каждой колонке (повторяется каждые 16 px — стыки без швов)
const MOSS_DRIP = [1, 2, 1, 0, 1, 3, 2, 1, 0, 1, 2, 1, 4, 2, 1, 0]

function mossCap(t, mask, inShape, depth = 3, drip = MOSS_DRIP) {
  for (let x = 0; x < TILE; x++) {
    const bottom = depth + drip[x]
    for (let y = 1; y <= bottom; y++) {
      if (!inShape(x, y)) continue
      let color = MOSS.base
      if (y === 1) color = hash(x, 1, 5) < 0.35 ? MOSS.tip : MOSS.light
      else if (y === 2) color = dither(x, y, 0.5) ? MOSS.light : MOSS.base
      else if (y === bottom) color = MOSS.dark
      t.set(x, y, color)
    }
    if (inShape(x, bottom + 1)) t.set(x, bottom + 1, EARTH.deep)
  }
  // мох переходит на боковые стенки
  for (let y = 1; y <= depth + 3; y++) {
    if (mask & E && inShape(14, y))
      t.set(14, y, y < depth + 2 ? MOSS.light : MOSS.base)
    if (mask & W && inShape(1, y))
      t.set(1, y, y < depth + 2 ? MOSS.base : MOSS.dark)
  }
}

function earthTile(mask, seed = 101, extra) {
  const t = new Img(TILE, TILE)
  const inShape = terrainShape(mask)
  earthTexture(t, seed)
  extra?.(t)
  shadeSides(t, mask, inShape, {
    rim: EARTH.light,
    shadow: EARTH.dark,
    bottom: EARTH.deep,
  })
  if (mask & N) mossCap(t, mask, inShape)
  outlineShape(t, inShape)
  return t
}

/** Вкопанный камень */
const buriedStone = (t) =>
  stamp(t, ["..ohhh..", ".ohllll.", "obllllbo", "obbbbbbo", ".oooooo."], 4, 6, {
    o: INK,
    h: STONE.high,
    l: STONE.light,
    b: STONE.base,
  })

/** Старая кость в земле */
const buriedBone = (t) =>
  stamp(t, ["bb.....bb", "bBBBBBBBb", ".b.....b."], 3, 9, {
    b: BONE.shade,
    B: BONE.base,
  })

/** Корни */
const roots = (t) => {
  t.line(2, 4, 6, 8, EARTH.deep)
    .line(6, 8, 6, 12, EARTH.deep)
    .line(6, 8, 11, 10, EARTH.dark)
}

// ---------- каменная кладка ----------

/** Блоки 16×8, нечётные ряды сдвинуты на полблока. Свет справа сверху */
function stoneTexture(t, seed) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const row = y >> 3
      const shifted = (x + (row % 2) * 8) & 15
      const by = y & 7
      const block = (row % 2) * 16 + ((x + (row % 2) * 8) >> 4)
      const dark = hash(block, row, seed) < 0.35
      let color = dark ? STONE.dark : STONE.base
      if (by === 7 || shifted === 15) color = STONE.mortar
      else if (by === 0 || shifted === 14)
        color = dark ? STONE.base : STONE.light
      else if (shifted === 0 || by === 6)
        color = dark ? STONE.mortar : STONE.dark
      else if (hash(x, y, seed + 3) < 0.07)
        color = dark ? STONE.base : STONE.light
      t.set(x, y, color)
    }
  }
}

const STONE_MOSS = [0, 0, 2, 3, 1, 0, 0, 0, 1, 2, 4, 2, 0, 0, 1, 0]
const STONE_MOSS_HEAVY = [2, 3, 4, 3, 2, 1, 2, 3, 5, 4, 2, 2, 3, 1, 2, 3]

function stoneTile(mask, { seed = 7, crack = false, moss = STONE_MOSS } = {}) {
  const t = new Img(TILE, TILE)
  const inShape = terrainShape(mask)
  stoneTexture(t, seed)
  if (crack)
    t.line(9, 1, 7, 4, STONE.mortar)
      .line(7, 4, 8, 6, STONE.mortar)
      .line(4, 9, 2, 13, STONE.mortar)
  shadeSides(t, mask, inShape, {
    rim: STONE.light,
    shadow: STONE.dark,
    bottom: STONE.mortar,
  })
  if (mask & N) {
    for (let x = 0; x < TILE; x++) {
      if (inShape(x, 1)) t.set(x, 1, STONE.high)
      for (let y = 1; y <= moss[x]; y++) {
        if (!inShape(x, y)) continue
        t.set(
          x,
          y,
          y === 1 ? MOSS.light : y === moss[x] ? MOSS.dark : MOSS.base,
        )
      }
    }
  }
  outlineShape(t, inShape)
  return t
}

// ---------- дерево ----------

function plankTile(left, right) {
  const t = new Img(TILE, TILE)
  const random = rng(31)
  for (let x = 0; x < TILE; x++) {
    t.set(x, 0, INK)
    t.set(x, 1, WOOD.high)
    for (let y = 2; y <= 5; y++) t.set(x, y, WOOD.base)
    t.set(x, 6, WOOD.dark)
    t.set(x, 7, INK)
  }
  // волокна с переносом через край: стыки средних тайлов не видны
  for (let i = 0; i < 5; i++) {
    const x = Math.floor(random() * TILE)
    const y = 2 + Math.floor(random() * 4)
    const length = 2 + Math.floor(random() * 4)
    for (let j = 0; j < length; j++)
      t.set((x + j) & 15, y, random() < 0.5 ? WOOD.dark : WOOD.light)
  }
  // стык досок с гвоздями
  for (let y = 1; y <= 6; y++) t.set(8, y, WOOD.dark)
  t.set(9, 2, STEEL.dark).set(9, 5, STEEL.dark)
  const lash = (x) => {
    for (let y = 0; y <= 8; y++) {
      t.set(x, y, y % 2 ? ROPE.shade : ROPE.base)
      t.set(x + 1, y, y % 2 ? ROPE.base : ROPE.shade)
    }
    t.set(x, 9, ROPE.shade)
      .set(x + 1, 10, ROPE.shade)
      .set(x + 1, 11, ROPE.base)
  }
  if (left) {
    for (let y = 0; y <= 7; y++) t.set(0, y, INK)
    t.clear(0, 0).clear(0, 7)
    t.set(1, 0, INK).set(1, 7, INK)
    lash(3)
  }
  if (right) {
    for (let y = 0; y <= 7; y++) t.set(15, y, INK)
    t.clear(15, 0).clear(15, 7)
    t.set(14, 0, INK).set(14, 7, INK)
    lash(11)
  }
  return t
}

function postTile() {
  const t = new Img(TILE, TILE)
  for (let y = 0; y < TILE; y++) {
    t.set(5, y, INK)
      .set(6, y, WOOD.dark)
      .set(7, y, WOOD.base)
      .set(8, y, WOOD.base)
    t.set(9, y, WOOD.light).set(10, y, INK)
  }
  t.line(7, 2, 7, 5, WOOD.dark)
    .line(8, 9, 8, 13, WOOD.dark)
    .set(9, 6, WOOD.high)
    .set(9, 7, WOOD.high)
  return t
}

// ---------- мелкий декор ----------

function blade(t, x, height, lean, seed) {
  const points = []
  for (let i = 0; i <= height; i++)
    points.push([x + Math.round((lean * i * i) / (height * height)), 15 - i])
  points.forEach(([px, py], i) => {
    const k = i / height
    const color =
      k < 0.35
        ? MOSS.dark
        : k < 0.75
          ? MOSS.base
          : hash(seed, i) < 0.5
            ? MOSS.tip
            : MOSS.light
    t.set(px, py, color)
  })
}

function grassTile(blades) {
  const t = new Img(TILE, TILE)
  blades.forEach(([x, h, lean], i) => blade(t, x, h, lean, i))
  return t
}

function lilyFlower(t, cx, cy) {
  stamp(
    t,
    ["..r.r..", ".rRrRr.", "rRRLRRr", ".rRRRr.", "..r.r.."],
    cx - 3,
    cy - 2,
    { r: RED.dark, R: RED.base, L: RED.light },
  )
  // длинные тычинки хиганбаны
  for (const [dx, dy] of [
    [-3, -3],
    [-4, -2],
    [3, -3],
    [4, -2],
    [-1, -4],
    [1, -4],
    [0, -5],
  ]) {
    t.set(cx + dx, cy + dy, RED.light)
  }
}

function lilyTile(flowers) {
  const t = new Img(TILE, TILE)
  for (const [x, top] of flowers) {
    for (let y = 15; y > top; y--) t.set(x, y, y > 12 ? MOSS.dark : MOSS.base)
    lilyFlower(t, x, top)
  }
  return t
}

function rocksTile() {
  const t = new Img(TILE, TILE)
  stamp(
    t,
    [
      "...hhh....",
      "..hllll...",
      ".bllllll..",
      "bbllllllb.",
      "bbbblllbb.",
      "dbbbbbbbbd",
    ],
    1,
    10,
    { h: STONE.high, l: STONE.light, b: STONE.base, d: STONE.dark },
  )
  stamp(t, [".hl.", "bllb", "dbbd"], 11, 13, {
    h: STONE.high,
    l: STONE.light,
    b: STONE.base,
    d: STONE.dark,
  })
  t.set(4, 10, MOSS.light).set(5, 10, MOSS.base).set(6, 10, MOSS.light)
  return t.outline(INK)
}

function skullTile() {
  const t = new Img(TILE, TILE)
  stamp(
    t,
    [
      "..bbbb..",
      ".bBBBBb.",
      "bBBBBBBb",
      "bBooBooB",
      "bBooBooB",
      ".bBBoBB.",
      "..bBBBb.",
      "..b.b.b.",
    ],
    6,
    7,
    { b: BONE.shade, B: BONE.base, o: INK },
  )
  stamp(t, ["B...", ".bB.", "..bB"], 1, 12, { b: BONE.shade, B: BONE.base })
  return t.outline(INK)
}

function swordTile() {
  const t = new Img(TILE, TILE)
  // клинок воткнут в землю наискось
  t.line(4, 15, 9, 6, STEEL.base).line(5, 15, 10, 6, STEEL.light)
  t.line(8, 5, 11, 6, GOLD.base) // цуба
  for (let i = 0; i < 4; i++)
    t.set(10 + Math.floor(i / 2), 4 - i, i % 2 ? BONE.base : LACQUER.base)
  t.set(12, 0, GOLD.base)
  // обрывок красной ткани на рукояти
  t.line(10, 4, 13, 7, RED.base)
    .line(13, 7, 13, 10, RED.dark)
    .set(14, 8, RED.base)
  return t.outline(INK)
}

// ---------- высокий декор ----------

function bambooStalk(t, top, bottom, { node = true } = {}) {
  for (let y = top; y <= bottom; y++) {
    t.set(6, y, INK)
      .set(7, y, CANE.dark)
      .set(8, y, CANE.base)
      .set(9, y, CANE.light)
      .set(10, y, INK)
  }
  if (node) {
    for (const ny of [11]) {
      if (ny < top || ny + 1 > bottom) continue
      t.set(5, ny, INK)
        .set(11, ny, INK)
        .set(5, ny + 1, INK)
        .set(11, ny + 1, INK)
      t.set(6, ny, CANE.high)
        .set(7, ny, CANE.high)
        .set(8, ny, CANE.high)
        .set(9, ny, CANE.high)
        .set(10, ny, CANE.light)
      t.set(6, ny + 1, CANE.dark)
        .set(7, ny + 1, CANE.dark)
        .set(8, ny + 1, CANE.dark)
        .set(9, ny + 1, CANE.base)
        .set(10, ny + 1, CANE.dark)
    }
  }
}

function leaf(t, x, y, dx, dy, length) {
  for (let i = 0; i < length; i++) {
    const px = Math.round(x + dx * i)
    const py = Math.round(y + dy * i)
    t.set(px, py, i < length / 2 ? CANE.leaf : CANE.leafLight)
    if (i > 0 && i < length - 2) t.set(px, py + 1, CANE.leaf)
  }
}

function bambooTop() {
  const t = new Img(TILE, TILE)
  bambooStalk(t, 5, 15)
  // срез наискось
  t.set(6, 4, INK).set(7, 4, INK).set(8, 3, INK).set(9, 3, INK).set(10, 3, INK)
  t.set(7, 4, CANE.high).set(8, 4, CANE.high).set(9, 4, CANE.light)
  leaf(t, 10, 8, 1, -0.6, 6)
  leaf(t, 6, 7, -1, -0.4, 6)
  leaf(t, 10, 10, 1, 0.3, 5)
  return t
}

function bambooMiddle(leafy) {
  const t = new Img(TILE, TILE)
  bambooStalk(t, 0, 15)
  if (leafy) {
    leaf(t, 11, 11, 1, -0.7, 5)
    leaf(t, 5, 12, -1, -0.5, 5)
  }
  return t
}

function bambooBase() {
  const t = new Img(TILE, TILE)
  bambooStalk(t, 0, 13)
  stamp(t, ["..dDDDDDd..", ".dDDbbbDDd.", "dDbbbbbbbDd"], 3, 13, {
    d: EARTH.dark,
    D: EARTH.deep,
    b: EARTH.base,
  })
  return t
}

/**
 * Знамя нобори 16×48: шест, перекладина, полотнище с гербом-лапой, рваный низ. Ткань закреплена
 * у шеста и перекладины, по ней наискось к свободному углу бежит волна: свободный край ходит
 * на 1 px, складки — свет и тень — движутся вместе с волной. frame — кадр цикла
 */
function bannerSprite(frame) {
  const t = new Img(TILE, TILE * 3)
  for (let y = 2; y <= 44; y++) t.set(3, y, WOOD.base).set(4, y, WOOD.light)
  t.disc(3.5, 1.5, 1.2, GOLD.base)
  for (let x = 3; x <= 13; x++) t.set(x, 3, WOOD.base)

  const wave = (x, y) =>
    Math.sin(
      ((x - 5) / 11 + (y - 4) / 17 - frame / BANNER_WAVE.frames) * Math.PI * 2,
    )
  /** Насколько ткань здесь свободна: 0 — у шеста и перекладины, 1 — у дальнего нижнего угла */
  const loose = (x, y) => Math.min(1, (y - 4) / 7) * Math.min(1, (x - 4) / 7)
  const ragged = [26, 28, 25, 27, 29, 26, 24, 27, 28, 26]
  for (let y = 4; y <= 30; y++) {
    const edge = 13 + Math.round(wave(13, y) * loose(13, y))
    for (let x = 5; x <= edge; x++) {
      const bottom = ragged[x - 5] + Math.round(wave(x, 27) * loose(x, 27))
      if (y > bottom) continue
      const fold = wave(x + 2, y) * (0.35 + 0.65 * loose(x, y))
      let color = fold > 0.45 ? RED.light : fold < -0.5 ? RED.dark : RED.base
      if (x === 5) color = RED.dark // тень от шеста
      if (x === edge && color === RED.base) color = RED.light // кромка на свету
      t.set(x, y, color)
    }
  }
  // герб: белый круг и чёрная лапа. Идёт за краем полотнища, в складке темнеет
  const [cx, cy] = [wave(13, 12) > 0.5 ? 10 : 9, 12]
  for (let y = cy - 3; y <= cy + 3; y++)
    for (let x = cx - 3; x <= cx + 3; x++)
      if (Math.hypot(x - cx, y - cy) <= 3.4)
        t.set(x, y, wave(x + 2, y) < -0.6 ? BONE.shade : BONE.base)
  stamp(t, ["o.o.o", ".....", ".ooo.", ".ooo."], cx - 2, cy - 2, { o: INK })
  // камень-утяжелитель у основания
  stamp(t, ["..dddd..", ".dbbbbd.", "dbllllbd", "dbbbbbbd"], 0, 44, {
    d: STONE.dark,
    b: STONE.base,
    l: STONE.light,
  })
  return t.outline(INK)
}

/** Каменный фонарь торо 16×32 */
function lanternSprite() {
  const t = new Img(TILE, TILE * 2)
  const stone = {
    h: STONE.high,
    l: STONE.light,
    b: STONE.base,
    d: STONE.dark,
    m: MOSS.base,
    M: MOSS.light,
  }
  stamp(
    t,
    [
      ".....hl.......",
      "....lbbl......",
      ".....bb.......",
      "....mMMm......",
      "...bbllll.....",
      "..bbbbllll....",
      ".bbbbbbllll...",
      "dbbbbbbbbbbll.",
      ".dddddddddddd.",
    ],
    1,
    1,
    stone,
  )
  // окошко с огнём
  stamp(
    t,
    [
      ".bbbbbbbb.",
      ".bggGGggb.",
      ".bgGWWGgl.",
      ".bgGWWGgl.",
      ".bggGGggl.",
      ".bbbbbbbl.",
    ],
    2,
    10,
    {
      b: STONE.base,
      l: STONE.light,
      g: PAPER.shade,
      G: PAPER.glow,
      W: PAPER.base,
    },
  )
  stamp(
    t,
    [
      "..dbbbbbbbbl..",
      "...dddddddd...",
      ".....dbbl.....",
      ".....dbbl.....",
      "....ddbbll....",
      ".....dbbl.....",
      ".....dbbl.....",
      ".....dbbl.....",
      "...dbbbbbbl...",
      "..dbbbbbbbbl..",
      ".ddbbbbbbbbll.",
      ".dddddddddddd.",
    ],
    1,
    16,
    stone,
  )
  t.set(11, 25, MOSS.base).set(10, 26, MOSS.dark)
  return t.outline(INK)
}

/** Могильная стела 16×32 */
function graveSprite() {
  const t = new Img(TILE, TILE * 2)
  stamp(t, ["..bbbl..", ".bbbbll.", "dbbbbbll", "dbbbbbbl", "dbbbbbbl"], 4, 4, {
    b: STONE.base,
    l: STONE.light,
    d: STONE.dark,
  })
  t.rect(4, 9, 8, 18, STONE.base)
  for (let y = 9; y < 27; y++) t.set(4, y, STONE.dark).set(11, y, STONE.light)
  // высеченные знаки — абстрактные штрихи, не настоящий текст
  for (const y of [10, 13, 16, 19, 22])
    t.line(7, y, 8, y, STONE.mortar).set(8, y + 1, STONE.mortar)
  t.line(10, 6, 8, 12, STONE.mortar) // трещина
  stamp(t, ["dbbbbbbbbbbl", "dddddddddddd"], 2, 27, {
    d: STONE.dark,
    b: STONE.base,
    l: STONE.light,
  })
  stamp(t, ["mM.", "m.."], 4, 4, { m: MOSS.base, M: MOSS.light })
  t.set(3, 26, MOSS.base).set(12, 26, MOSS.dark)
  return t.outline(INK)
}

/** Ворота тории 96×80: облупленный красный лак, чёрная верхняя балка, верёвка симэнава */
function toriiSprite() {
  const w = TILE * 6
  const h = TILE * 5
  const t = new Img(w, h)
  const pillar = (x0) => {
    for (let y = 13; y <= 73; y++) {
      t.set(x0, y, RED.dark).set(x0 + 1, y, RED.dark)
      for (let x = x0 + 2; x <= x0 + 5; x++) t.set(x, y, RED.base)
      t.set(x0 + 6, y, RED.light)
      t.set(x0 + 7, y, RED.light)
      // облупившийся лак
      if (hash(x0, y, 9) < 0.08) t.set(x0 + 3, y, WOOD.dark)
    }
    t.rect(x0 - 2, 73, 12, 6, LACQUER.base) // чёрное основание
    for (let x = x0 - 2; x < x0 + 10; x++) t.set(x, 73, LACQUER.light)
  }
  pillar(16)
  pillar(72)
  // нуки — нижняя перекладина, проходит сквозь столбы
  for (let x = 7; x <= 88; x++) {
    t.set(x, 24, RED.light)
    for (let y = 25; y <= 27; y++) t.set(x, y, RED.base)
    t.set(x, 28, RED.dark)
  }
  // симаки — красная балка под верхней
  for (let x = 6; x <= 89; x++) {
    t.set(x, 9, RED.light)
    for (let y = 10; y <= 11; y++) t.set(x, y, RED.base)
    t.set(x, 12, RED.dark)
  }
  // касаги — чёрная верхняя балка с поднятыми концами
  for (let x = 1; x <= 94; x++) {
    const lift = Math.round(Math.pow(Math.abs(x - 47.5) / 46.5, 3) * 5)
    const top = 3 - lift + 2
    for (let y = top; y <= 8 - Math.round(lift / 2); y++)
      t.set(x, y, LACQUER.base)
    t.set(x, top, LACQUER.light)
  }
  // табличка с гербом-лапой
  t.rect(43, 12, 10, 13, LACQUER.base)
  for (let x = 43; x <= 52; x++) t.set(x, 12, GOLD.shade).set(x, 24, GOLD.shade)
  for (let y = 12; y <= 24; y++) t.set(43, y, GOLD.shade).set(52, y, GOLD.shade)
  stamp(t, ["g.g.g", ".....", ".ggg.", ".ggg."], 46, 15, { g: GOLD.base })
  // симэнава между столбами с бумажными лентами сидэ
  for (let x = 24; x <= 71; x++) {
    const sag = Math.round(Math.sin(((x - 24) / 47) * Math.PI) * 5)
    const y = 30 + sag
    t.set(x, y, x % 3 ? ROPE.base : ROPE.shade)
    t.set(x, y + 1, x % 3 ? ROPE.shade : ROPE.base)
  }
  for (const sx of [33, 47, 61]) {
    const sag = Math.round(Math.sin(((sx - 24) / 47) * Math.PI) * 5)
    stamp(t, ["WW..", ".WW.", "WW..", ".WW.", "WW.."], sx, 32 + sag, {
      W: PAPER.base,
    })
  }
  return t.outline(INK)
}

function fenceTile(left, right) {
  const t = new Img(TILE, TILE)
  const rail = (y) => {
    for (let x = left ? 2 : 0; x <= (right ? 13 : 15); x++) {
      t.set(x, y, WOOD.light).set(x, y + 1, WOOD.base)
    }
  }
  rail(6)
  rail(11)
  const fencePost = (x) => {
    for (let y = 3; y <= 15; y++)
      t.set(x, y, WOOD.dark)
        .set(x + 1, y, WOOD.base)
        .set(x + 2, y, WOOD.light)
    t.set(x + 1, 2, WOOD.base)
  }
  if (left) fencePost(1)
  if (right) fencePost(12)
  if (!left && !right) fencePost(7)
  return t.outline(INK)
}

// ---------- двор храма ----------

/** Решётка ворот: брусья, окованные железом, между ними просветы. Внизу — острые концы */
function gateTile(bottom) {
  const t = new Img(TILE, TILE)
  const bar = (y) => {
    for (let x = 0; x < TILE; x++)
      t.set(x, y, WOOD.light)
        .set(x, y + 1, WOOD.base)
        .set(x, y + 2, WOOD.dark)
  }
  for (const x of [1, 9])
    for (let y = 0; y < (bottom ? 11 : TILE); y++)
      t.set(x, y, WOOD.dark)
        .set(x + 1, y, WOOD.base)
        .set(x + 2, y, WOOD.light)
  bar(3)
  if (!bottom) bar(11)
  for (const x of [1, 9]) {
    t.set(x + 1, 4, STEEL.light)
    if (!bottom) t.set(x + 1, 12, STEEL.light)
    else
      stamp(t, ["dbl", "dbl", "dbl", ".b."], x, 11, {
        d: STEEL.dark,
        b: STEEL.base,
        l: STEEL.light,
      })
  }
  return t.outline(INK)
}

/** Низ стены над проходом: кладка лежит на толстой балке. left и right — её концы */
function beamTile(mask) {
  const t = stoneTile(mask)
  const [from, to] = [mask & W ? 1 : 0, mask & E ? 14 : 15]
  const random = rng(47)
  for (let x = from; x <= to; x++) {
    t.set(x, 8, INK).set(x, 9, WOOD.high).set(x, 10, WOOD.light)
    for (let y = 11; y <= 13; y++) t.set(x, y, WOOD.base)
    t.set(x, 14, WOOD.dark).set(x, 15, INK)
  }
  for (let i = 0; i < 4; i++) {
    const x = from + 1 + Math.floor(random() * 9)
    t.line(x, 11 + (i % 3), x + 3, 11 + (i % 3), WOOD.dark)
  }
  // торец балки: годовые кольца
  for (const [open, x, inner] of [
    [mask & W, 1, 2],
    [mask & E, 14, 13],
  ]) {
    if (!open) continue
    t.rect(Math.min(x, inner), 10, 2, 4, WOOD.high)
    t.set(inner, 11, WOOD.dark).set(inner, 12, WOOD.dark)
    const edge = x === 1 ? 0 : 15
    for (let y = 9; y < TILE - 1; y++) t.set(edge, y, INK)
    t.clear(edge, 15)
  }
  return t
}

/** Подпорка под концом балки, 16×32: столб на камне и раскос к середине прохода */
function propSprite(side) {
  const t = new Img(TILE, TILE * 2)
  // x отсчитывается от края стены; свет при этом всегда справа
  const at = (x) => (side === "left" ? x : TILE - 1 - x)
  // раскос — позади столба
  for (let i = 0; i <= 9; i++) {
    const y = Math.round(12 - i * 1.25)
    t.set(at(6 + i), y - 1, WOOD.light)
      .set(at(6 + i), y, WOOD.base)
      .set(at(6 + i), y + 1, WOOD.dark)
  }
  for (let y = 0; y < 28; y++) {
    const xs = [2, 3, 4, 5].map(at).sort((a, b) => a - b)
    xs.forEach((x, i) =>
      t.set(x, y, [WOOD.dark, WOOD.base, WOOD.base, WOOD.light][i]),
    )
  }
  const mid = at(4)
  t.line(mid, 4, mid, 9, WOOD.dark).line(mid, 17, mid, 22, WOOD.dark)
  // верёвка там, где раскос примыкает к столбу
  for (const y of [12, 13, 14])
    for (let x = 2; x <= 5; x++)
      t.set(at(x), y, (x + y) % 2 ? ROPE.shade : ROPE.base)
  t.rect(Math.min(at(1), at(6)), 28, 6, 4, STONE.base)
  for (let x = 1; x <= 6; x++)
    t.set(at(x), 28, STONE.light).set(at(x), 31, STONE.dark)
  return t.outline(INK)
}

/** Дощечка на колу со стрелкой вниз */
function signTile() {
  const t = new Img(TILE, TILE)
  for (let y = 11; y < TILE; y++)
    t.set(7, y, WOOD.dark).set(8, y, WOOD.base).set(9, y, WOOD.light)
  t.rect(2, 1, 13, 10, WOOD.base)
  for (let x = 2; x <= 14; x++) t.set(x, 1, WOOD.high).set(x, 10, WOOD.dark)
  t.line(3, 4, 6, 4, WOOD.light).line(10, 8, 13, 8, WOOD.light)
  stamp(t, ["..WW..", "..WW..", "..WW..", "WWWWWW", ".WWWW.", "..WW.."], 5, 3, {
    W: PAPER.base,
  })
  return t.outline(INK)
}

function bonesTile(variant) {
  const t = new Img(TILE, TILE)
  const legend = { b: BONE.shade, B: BONE.base, o: INK }
  if (variant === 0) {
    stamp(
      t,
      ["...B..B.B..", "..Bb.Bb.Bb.", ".Bb.Bb.Bb..", ".b..b..b..."],
      3,
      10,
      legend,
    )
    stamp(t, ["BB......BB", "bBBBBBBBBb", "bb......bb"], 2, 13, legend)
  } else {
    stamp(
      t,
      [".bBBb.", "bBBBBb", "BooBoB", "BooBoB", ".BBoB.", ".b.b.."],
      2,
      9,
      legend,
    )
    stamp(t, ["B....BB", "BBBBBBb", "b....b."], 8, 13, legend)
  }
  return t.outline(INK)
}

// Языки призрачного огня над чашей: кадр — строки 16×13
const BRAZIER_FLAMES = [
  [
    "................",
    ".......d........",
    "......bd........",
    "......bb...d....",
    ".....bhb..d.....",
    "....dbhhb.b.....",
    "....bhhhbbd.....",
    "...dbhcchbb.....",
    "...bhhcchhbd....",
    "...bhccccHbb....",
    "...dbhccchbd....",
    "....dbbbbbd.....",
  ],
  [
    "................",
    "........d.......",
    ".......bd.......",
    "....d..bb.......",
    ".....d.bhb......",
    ".....bbhhb......",
    "....dbhhhbd.....",
    "....bhhcchb.....",
    "...dbhhcchbb....",
    "...bbhccccbb....",
    "...dbhccchbd....",
    "....dbbbbbd.....",
  ],
  [
    "......d.........",
    ".........d......",
    "......d..b......",
    ".......b.bb.....",
    "......bb.hb.....",
    ".....dbhhhb.....",
    ".....bhhhhbd....",
    "....dbhcchbb....",
    "....bhhcchhb....",
    "...bbhccccbb....",
    "...dbhccchbd....",
    "....dbbbbbd.....",
  ],
  [
    "................",
    ".....d..........",
    ".....bd.........",
    ".....bb..d......",
    ".....bhb.b......",
    "....dbhhbbd.....",
    "....bhhhhb......",
    "...dbhcchhb.....",
    "...bhhcchhbd....",
    "...bbccccbbb....",
    "...dbhccchbd....",
    "....dbbbbbd.....",
  ],
]
/** Железная чаша на треноге */
function brazierSprite(frame) {
  const t = new Img(TILE, TILE * 2)
  const iron = { d: "#1c1b26", b: STONE.dark, l: STONE.base, h: STONE.high }
  stamp(
    t,
    [
      "hllllllllllh",
      ".dbbbbbblll.",
      ".ddbbbbbbl..",
      "...dbbbl....",
      "....dbl.....",
      "...ddbbl....",
      "...d.bb.l...",
      "..dd.bb.ll..",
      "..d..bb..l..",
      "..d..bb..l..",
      ".dd..bb..ll.",
      ".d...bb...l.",
      ".d...bb...l.",
      "dd...bb...ll",
      "d....bb....l",
    ],
    2,
    16,
    iron,
  )
  t.outline(INK)
  // огонь без контура: светится
  stamp(t, BRAZIER_FLAMES[frame], 0, 4, {
    c: GHOST.core,
    h: GHOST.light,
    H: GHOST.light,
    b: GHOST.base,
    d: GHOST.dark,
  })
  return t
}

/** Каменный столб двора: top — обломан сверху, base — с подножием */
function pillarTile(part) {
  const t = new Img(TILE, TILE)
  const from = part === "top" ? 5 : 0
  for (let y = from; y < TILE; y++) {
    t.set(3, y, STONE.mortar)
    for (let x = 4; x <= 12; x++)
      t.set(
        x,
        y,
        x < 6
          ? STONE.dark
          : x < 10
            ? STONE.base
            : x < 12
              ? STONE.light
              : STONE.high,
      )
    if (y % 8 === 7) for (let x = 3; x <= 12; x++) t.set(x, y, STONE.mortar)
  }
  if (part === "top") {
    for (const [x, y] of [
      [4, 5],
      [5, 5],
      [4, 6],
      [9, 5],
      [10, 5],
      [11, 5],
      [12, 5],
      [11, 6],
      [12, 6],
      [12, 7],
    ])
      t.clear(x, y)
    t.clear(3, 5).clear(3, 6).clear(3, 7)
    t.set(7, 5, MOSS.light).set(8, 5, MOSS.light).set(6, 6, MOSS.base)
  }
  if (part === "base") {
    t.rect(1, 11, 14, 5, STONE.base)
    for (let x = 1; x <= 14; x++)
      t.set(x, 11, STONE.light).set(x, 15, STONE.dark)
    t.set(14, 12, STONE.high)
      .set(14, 13, STONE.light)
      .set(3, 11, MOSS.light)
      .set(4, 11, MOSS.base)
  }
  if (part === "middle")
    t.line(10, 2, 7, 6, STONE.mortar).line(7, 6, 8, 11, STONE.mortar)
  return t.outline(INK)
}

/** Каменный хранитель дзидзо в красном переднике, 16×32 */
function jizoSprite() {
  const t = new Img(TILE, TILE * 2)
  stamp(
    t,
    [
      "...llhh...",
      "..blllhh..",
      ".bblllllh.",
      ".bblllllh.",
      ".boolool..",
      ".bblllll..",
      ".bblool...",
      "..rRRRL...",
      ".rRRRRRL..",
      "brRRRRRLl.",
      "bbrRRRLll.",
      "bbbrRLlll.",
      "dbbbbllll.",
      "dbbbbbllh.",
      "dbbmbbllh.",
      "dbbbbbllh.",
      "ddbbbblll.",
      ".ddbbbll..",
    ],
    3,
    9,
    {
      d: STONE.dark,
      b: STONE.base,
      l: STONE.light,
      h: STONE.high,
      o: STONE.mortar,
      m: MOSS.base,
      r: RED.dark,
      R: RED.base,
      L: RED.light,
    },
  )
  stamp(t, ["dbbbbbbbbbbl", "dddddddddddd"], 2, 27, {
    d: STONE.dark,
    b: STONE.base,
    l: STONE.light,
  })
  stamp(t, ["ddbbbbbbbbbbll", "dddddddddddddd"], 1, 29, {
    d: STONE.dark,
    b: STONE.base,
    l: STONE.light,
  })
  return t.outline(INK)
}

// ---------- сборка ----------

export function buildTileset() {
  const sheet = new Img(COLUMNS * TILE, ROWS * TILE)
  const put = (id, tile) =>
    sheet.blit(tile, (id % COLUMNS) * TILE, Math.floor(id / COLUMNS) * TILE)
  /** Спрайт на несколько тайлов: левый верхний тайл и размер в тайлах */
  const putSprite = (col, row, sprite) =>
    sheet.blit(sprite, col * TILE, row * TILE)

  for (let mask = 0; mask < 16; mask++) {
    put(TILES.earth(mask), earthTile(mask))
    put(TILES.stone(mask), stoneTile(mask))
  }
  put(TILES.earthFill[0], earthTile(0, 202, buriedStone))
  put(TILES.earthFill[1], earthTile(0, 303, buriedBone))
  put(TILES.earthFill[2], earthTile(0, 404, roots))
  put(TILES.earthTop[0], earthTile(N, 505))
  put(TILES.earthTop[1], earthTile(N, 606, roots))
  put(TILES.stoneFill[0], stoneTile(0, { crack: true }))
  put(TILES.stoneTop[0], stoneTile(N, { moss: STONE_MOSS_HEAVY }))

  put(TILES.plank.left, plankTile(true, false))
  put(TILES.plank.middle, plankTile(false, false))
  put(TILES.plank.right, plankTile(false, true))
  put(TILES.plank.single, plankTile(true, true))
  put(TILES.post, postTile())

  put(
    TILES.grass[0],
    grassTile([
      [5, 5, -2],
      [7, 7, -1],
      [8, 6, 1],
      [10, 4, 2],
    ]),
  )
  put(
    TILES.grass[1],
    grassTile([
      [2, 4, -2],
      [4, 8, -2],
      [6, 10, 0],
      [7, 7, 2],
      [9, 9, 1],
      [11, 6, 3],
      [13, 4, 1],
    ]),
  )
  put(
    TILES.grass[2],
    grassTile([
      [7, 3, -1],
      [8, 4, 1],
      [9, 2, 2],
    ]),
  )
  put(TILES.lily[0], lilyTile([[8, 6]]))
  put(
    TILES.lily[1],
    lilyTile([
      [5, 5],
      [11, 9],
    ]),
  )
  put(TILES.rocks, rocksTile())
  put(TILES.skull, skullTile())
  put(TILES.sword, swordTile())

  put(TILES.bamboo.top, bambooTop())
  put(TILES.bamboo.middle, bambooMiddle(false))
  put(TILES.bamboo.leafy, bambooMiddle(true))
  put(TILES.bamboo.base, bambooBase())
  putSprite(1, 7, bannerSprite(0))
  for (let frame = 0; frame < BANNER_WAVE.frames; frame++)
    sheet.blit(bannerSprite(frame), frame * TILE, 13 * TILE, {
      sx: 0,
      sy: 0,
      w: TILE,
      h: TILE * 2,
    })
  putSprite(0, 10, lanternSprite())
  putSprite(1, 10, graveSprite())
  putSprite(TILES.torii.col, TILES.torii.row, toriiSprite())
  put(TILES.fence.left, fenceTile(true, false))
  put(TILES.fence.middle, fenceTile(false, false))
  put(TILES.fence.right, fenceTile(false, true))

  put(TILES.gate.middle, gateTile(false))
  put(TILES.gate.bottom, gateTile(true))
  put(TILES.beam.left, beamTile(S | W))
  put(TILES.beam.middle, beamTile(S))
  put(TILES.beam.right, beamTile(S | E))
  putSprite(6, 16, propSprite("left"))
  putSprite(7, 16, propSprite("right"))
  put(TILES.sign, signTile())
  TILES.bones.forEach((id, i) => put(id, bonesTile(i)))
  // У кадров огня свой только верхний тайл: тренога неподвижна
  for (let frame = 0; frame < BRAZIER_FIRE.frames; frame++)
    sheet.blit(brazierSprite(frame), frame * TILE, 16 * TILE, {
      sx: 0,
      sy: 0,
      w: TILE,
      h: frame === 0 ? TILE * 2 : TILE,
    })
  for (const [part, id] of Object.entries(TILES.pillar))
    put(id, pillarTile(part))
  putSprite(5, 16, jizoSprite())
  return sheet
}
