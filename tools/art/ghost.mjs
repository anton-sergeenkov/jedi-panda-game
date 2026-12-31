// Призрачный огонь сёгуна: шары, которые он бросает и которые кружат в щите, волна по земле,
// метка перед ударом с неба и сам щит. Огонь складывается из языков-капель: где они сходятся,
// они сливаются
import { Img, asepriteJson, frameLayers, hash } from "./lib.mjs"
import { GHOST } from "./palette.mjs"

const CYCLE = Math.PI * 2
/** Нижняя строка огня, который горит на земле */
const GROUND = -1

/** Цвета языка от сердцевины к краю: до какой доли радиуса каждый */
const HOT = [
  [0.24, GHOST.core],
  [0.46, GHOST.light],
  [0.82, GHOST.base],
  [1, GHOST.dark],
]
/** Остывает: без раскалённой сердцевины */
const COOL = [
  [0.34, GHOST.light],
  [0.72, GHOST.base],
  [1, GHOST.dark],
]
/** Цвет на расстоянии d от сердцевины, доля радиуса */
const toneAt = (tones, d) => tones.find(([edge]) => d <= edge)[1]

/** Насколько быстро хвост гнётся с ростом flicker */
const SWAY = 1.7

/**
 * Языки огня: { at: [x, y], size — радиус, tail — куда тянется хвост, градусы: 90 — вверх,
 * 180 — назад, long — длина хвоста в радиусах, flicker — фаза, на которой хвост гнётся }
 */
function flames(layer, tongues, tones = HOT) {
  const best = new Map()
  for (const {
    at: [x0, y0],
    size,
    tail = 90,
    long = 2.2,
    flicker = 0,
  } of tongues) {
    const a = (tail * Math.PI) / 180
    const along = [Math.cos(a), -Math.sin(a)]
    const reach = Math.ceil(size * long) + 1
    const [cx, cy] = [Math.round(x0), Math.round(y0)]
    for (let y = cy - reach; y <= cy + reach; y++) {
      for (let x = cx - reach; x <= cx + reach; x++) {
        const [dx, dy] = [x - x0, y - y0]
        const u = dx * along[0] + dy * along[1]
        const v = dx * along[1] - dy * along[0]
        const up = Math.max(0, u) / (size * long)
        if (up >= 1) continue
        const lean = Math.sin(flicker * SWAY + up * 3) * up * size * 0.5
        const d =
          Math.hypot((v - lean) / (1 - up * 0.75), u > 0 ? u / long : u) / size
        const key = `${x},${y}`
        if (d <= 1 && !(best.get(key)?.d <= d)) best.set(key, { x, y, d })
      }
    }
  }
  for (const { x, y, d } of best.values()) layer.set(x, y, toneAt(tones, d))
  return layer
}

/**
 * Лист кадров в одну строку. frames: { tag, ms, draw(layer) }; ox, oy — начало координат;
 * floor — земля: ниже неё не рисовать
 */
function sheet(name, { width, height, ox, oy, floor = GROUND }, frames) {
  const { Layer, composite } = frameLayers(width, height, ox, oy)
  const img = new Img(width * frames.length, height)
  frames.forEach(({ draw }, i) => {
    const layer = new Layer({ edge: null, floor })
    draw(layer)
    for (const [key, color] of composite([layer]).frame)
      img.set((key % width) + i * width, Math.floor(key / width), color)
  })
  return {
    img,
    json: asepriteJson(frames, width, height, `${name}.png`, frames.length),
  }
}
const loop = (tag, count, ms, draw) =>
  Array.from({ length: count }, (_, i) => ({
    tag,
    ms,
    draw: (layer) => draw(layer, i, i / count),
  }))

/**
 * Гладкий шум 0…1 с пятнами в одну клетку. По u узор может повторяться через period клеток:
 * сдвинутый на period, он совпадает сам с собой, и движение замыкается в цикл
 */
export function smoothNoise(u, v, seed, period = 0) {
  const [i, j] = [Math.floor(u), Math.floor(v)]
  const ease = (t) => t * t * (3 - 2 * t)
  const [a, b] = [ease(u - i), ease(v - j)]
  const column = (k) => (period ? ((k % period) + period) % period : k)
  const row = (k) => {
    const [from, to] = [i, i + 1].map((n) => hash(column(n), k, seed))
    return from + (to - from) * a
  }
  return row(j) + (row(j + 1) - row(j)) * b
}

// ---------- огненный шар ----------

/** Радиус шара, px */
const RADIUS = 6.4
/** Цвета шара, как у языка: от сердцевины к краю */
const BALL = [
  [0.4, GHOST.core],
  [0.6, GHOST.light],
  [0.88, GHOST.base],
  [Infinity, GHOST.dark],
]
/** Раскалился: вот-вот сорвётся или разорвётся */
const WHITE_HOT = [
  [0.58, GHOST.core],
  [0.76, GHOST.light],
  [0.94, GHOST.base],
  [Infinity, GHOST.dark],
]
/** Догорает */
const DYING = [
  [0.5, GHOST.base],
  [1, GHOST.dark],
]
/**
 * Языки, которые сдувает с шара: turn — на сколько градусов в сторону от потока, size — радиус,
 * long — длина в радиусах, phase — когда вытягивается. Их пять, и расходятся они веером: шар
 * с одним хвостом похож на головастика
 */
const LICKS = [
  { turn: 80, size: 3.1, long: 2.1, phase: 0 },
  { turn: 44, size: 3.5, long: 2.5, phase: 0.62 },
  { turn: 10, size: 3.5, long: 2.7, phase: 0.25 },
  { turn: -26, size: 3.5, long: 2.5, phase: 0.8 },
  { turn: -66, size: 3.1, long: 2.1, phase: 0.4 },
]

/** Направление flow — градусы: 90 — вверх, 180 — назад */
const heading = (flow) => {
  const a = (flow * Math.PI) / 180
  return [Math.cos(a), -Math.sin(a)]
}

/**
 * Огненный шар: ровный круг, внутри бурлит жар, позади языки пламени. flow — куда их сдувает,
 * t — момент цикла, 0…1
 */
export function fireball(
  layer,
  t,
  { at = [0, 0], radius = RADIUS, flow = 90, tones = BALL } = {},
) {
  // С дробной серединой круг выходит неровным
  const [x0, y0] = at.map(Math.round)
  const tongues = LICKS.map(({ turn, size, long, phase }) => {
    const [dx, dy] = heading(flow + turn)
    const beat = (t + phase) * CYCLE
    return {
      at: [x0 + dx * radius * 0.6, y0 + dy * radius * 0.6],
      size: (size * radius) / RADIUS,
      tail: flow + turn * 0.45,
      long: long * (0.8 + 0.25 * Math.sin(beat)),
      flicker: beat / SWAY,
    }
  })
  flames(layer, tongues, COOL)
  const reach = Math.ceil(radius)
  for (let y = -reach; y <= reach; y++) {
    for (let x = -reach; x <= reach; x++) {
      const d = Math.hypot(x, y) / radius
      if (d > 1) continue
      // Границы цветов волнистые, и волны бегут по кругу
      const turn = Math.atan2(y, x) / CYCLE + 0.5 + t
      const boil = 0.3 * (smoothNoise(turn * 5, 2, 7, 5) - 0.5)
      layer.set(x0 + x, y0 + y, toneAt(tones, d - boil))
    }
  }
  return layer
}

/** Искры отрываются от пламени, отстают от шара и гаснут */
function embers(layer, t, flow) {
  const COUNT = 5
  const [dx, dy] = heading(flow)
  for (let n = 0; n < COUNT; n++) {
    const s = (t + n / COUNT) % 1
    const u = 10 + 10 * s
    const v = (11 + 4 * s) * (hash(n, 4, 4) - 0.5)
    const x = Math.round(u * dx + v * dy)
    const y = Math.round(u * dy - v * dx)
    if (s < 0.45) layer.set(x - 1, y, GHOST.dark).set(x, y + 1, GHOST.base)
    layer.set(x, y, s < 0.55 ? GHOST.light : GHOST.base)
  }
  return layer
}

/**
 * Клубы огня вокруг центра, остриём наружу: far — на сколько px отлетели, size — радиус. Летят
 * неровно: ровное кольцо похоже на бублик
 */
const puffs = (far, size) =>
  Array.from({ length: 8 }, (_, i) => {
    const tail = i * 45 + 36 * hash(i, 1, 5)
    const [dx, dy] = heading(tail)
    const run = far * (0.72 + 0.5 * hash(i, 2, 5))
    return {
      at: [dx * run, dy * run],
      size: size * (0.7 + 0.6 * hash(i, 3, 5)),
      tail,
      long: 1.5,
      flicker: i,
    }
  })
/** Искры летят дальше клубов и падают */
function sparks(layer, far) {
  for (let i = 0; i < 8; i++) {
    const [dx, dy] = heading(i * 45 + 22 + 36 * hash(i, 4, 5))
    const run = far * (0.75 + 0.45 * hash(i, 5, 5))
    const drop = run * run * 0.015
    layer.set(dx * run, dy * run + drop, i % 2 ? GHOST.light : GHOST.base)
  }
  return layer
}

/**
 * Огненный шар, кадр 48×48, центр шара — в центре кадра. kindle — разгорается из искры, wisp —
 * парит вокруг сёгуна, charge — раскалился и вот-вот сорвётся, cast — сорвался с ладони, и пламя
 * сдувает назад, fly — летит вправо, dive — вправо и вниз, rise — вправо и вверх, burst —
 * разлетелся
 */
function buildFire() {
  const SIZE = 48
  const flight = (tag, flow) =>
    loop(tag, 8, 50, (layer, _, t) =>
      fireball(embers(layer, t, flow), t, { flow }),
    )
  const middle = { at: [0, 0], size: 8.4, long: 1 }
  return sheet(
    "ghost-fire",
    { width: SIZE, height: SIZE, ox: SIZE / 2, oy: SIZE / 2, floor: SIZE / 2 },
    [
      ...[2.6, 4.2, 5.4].map((radius, i) => ({
        tag: "kindle",
        ms: 50,
        draw: (l) => fireball(l, i / 8, { radius, tones: WHITE_HOT }),
      })),
      ...loop("wisp", 8, 70, (layer, _, t) => fireball(layer, t)),
      ...loop("charge", 4, 50, (layer, i, t) =>
        fireball(layer, t, { radius: 7.4 + (i % 2) * 0.9, tones: WHITE_HOT }),
      ),
      ...[110, 134, 154].map((flow, i) => ({
        tag: "cast",
        ms: 50,
        draw: (l) => fireball(l, i / 8, { flow }),
      })),
      ...flight("fly", 168),
      ...flight("dive", 132),
      ...flight("rise", 206),
      ...[
        (l) => flames(l, [middle, ...puffs(6, 4.6)], WHITE_HOT),
        (l) => flames(sparks(l, 14), puffs(9.5, 4.8)),
        (l) => flames(sparks(l, 16), puffs(12.5, 3.6), COOL),
        (l) => flames(sparks(l, 17.5), puffs(15, 2.4), DYING),
        (l) => sparks(l, 18.5),
      ].map((draw, i) => ({ tag: "burst", ms: 40 + 10 * i, draw })),
    ],
  )
}

/** Волна огня бежит по земле вправо. Кадр 40×32, низ кадра — земля */
function buildWave() {
  const crest = (i, k = 1) =>
    [
      [7, 6.4, 112],
      [0, 5.4, 124],
      [-6, 4.4, 134],
      [-11, 3.2, 142],
    ].map(([x, size, tail], n) => ({
      at: [x + ((i + n) % 2) * 0.8, -size * k + 1],
      size: size * k,
      tail,
      long: 2.3 + 0.5 * Math.sin((i / 4) * CYCLE + n * 1.7),
      flicker: i * 0.9 + n,
    }))
  return sheet("ghost-wave", { width: 40, height: 32, ox: 20, oy: 32 }, [
    ...loop("roll", 4, 60, (layer, i) => flames(layer, crest(i))),
    { tag: "fade", ms: 50, draw: (l) => flames(l, crest(1, 0.75)) },
    { tag: "fade", ms: 60, draw: (l) => flames(l, crest(2, 0.5), COOL) },
    { tag: "fade", ms: 70, draw: (l) => flames(l, crest(3, 0.28), COOL) },
  ])
}

/**
 * Метка на земле: сюда сёгун упадёт с неба. Кадр 72×40, низ — земля. mark — ищет героя,
 * lock — место выбрано, пора уходить
 */
function buildMark() {
  /** Кольцо, лежащее на земле: из него видна ближняя половина и блик дальней */
  const ring = (layer, radius, turn, tones) => {
    for (let k = 0; k < 360; k += 1.5) {
      const a = (k * Math.PI) / 180
      const [x, y] = [Math.cos(a) * radius, -2 - Math.sin(a) * radius * 0.1]
      const dash = (((k + turn) % 45) + 45) % 45
      if (dash > 30) continue
      layer.set(x, y, tones[Math.sin(a) > 0.2 ? 1 : 0])
    }
  }
  return sheet("ghost-mark", { width: 72, height: 40, ox: 36, oy: 40 }, [
    ...loop("mark", 6, 70, (layer, i) => {
      ring(layer, 31, i * 7.5, [GHOST.light, GHOST.base])
      flames(
        layer,
        // По краям выше: середину закрывает сам герой
        [-29, -21, -8, 8, 21, 29].map((x, n) => ({
          at: [x, -3],
          size: (Math.abs(x) > 20 ? 3.2 : 2.2) + ((i + n) % 2) * 0.7,
          flicker: i + n * 2,
          long: 3.4,
        })),
      )
    }),
    ...loop("lock", 4, 50, (layer, i) => {
      ring(layer, 31 - (i % 2), i * 11.25, [GHOST.core, GHOST.light])
      flames(
        layer,
        [-26, -17, -9, 0, 9, 17, 26].map((x, n) => ({
          at: [x, -3],
          size: 3.4 + ((i + n) % 2) * 0.9,
          flicker: i * 1.3 + n * 2,
          long: 3.4 + ((i + n) % 3) * 0.7,
        })),
      )
    }),
  ])
}

/**
 * Щит вокруг сёгуна. Кадр 112×112, низ кадра — земля. shield — держится, hit — отбил удар,
 * break — погас и рассыпался
 */
function buildShield() {
  const [RX, RY, CY] = [46, 50, -46]
  /** Дуги бегут по краю; glow светлит всё кольцо, spread раздвигает его */
  const dome = (layer, turn, { glow = 0, spread = 0, holes = 0 } = {}) => {
    for (let y = -112; y <= 0; y++) {
      for (let x = -56; x < 56; x++) {
        const d = Math.hypot(x / (RX + spread), (y - CY) / (RY + spread))
        if (d > 1 || d < 0.84) continue
        const angle = Math.atan2(y - CY, x) + turn
        const arc = 0.5 + 0.5 * Math.sin(angle * 3)
        if (holes && hash(Math.floor(angle * 5), Math.floor(d * 40), 8) < holes)
          continue
        const rim = d > 0.972
        const level = arc * 0.8 + glow - (rim ? 0 : (1 - d) * 4.5)
        if (level > 0.62) layer.set(x, y, rim ? GHOST.core : GHOST.light + "90")
        else if (level > 0.3)
          layer.set(x, y, rim ? GHOST.light : GHOST.base + "70")
        else if (level > 0 || rim)
          layer.set(x, y, rim ? GHOST.base + "c0" : GHOST.base + "38")
      }
    }
  }
  const TURN = CYCLE / 3
  return sheet("ghost-shield", { width: 112, height: 112, ox: 56, oy: 112 }, [
    ...loop("shield", 6, 80, (layer, _, t) => dome(layer, t * TURN)),
    { tag: "hit", ms: 50, draw: (l) => dome(l, 0.2, { glow: 0.7 }) },
    { tag: "hit", ms: 60, draw: (l) => dome(l, 0.5, { glow: 0.35 }) },
    { tag: "break", ms: 50, draw: (l) => dome(l, 0, { glow: 0.8 }) },
    {
      tag: "break",
      ms: 60,
      draw: (l) => dome(l, 0.2, { glow: 0.4, spread: 3, holes: 0.35 }),
    },
    {
      tag: "break",
      ms: 70,
      draw: (l) => dome(l, 0.4, { glow: 0.1, spread: 6, holes: 0.65 }),
    },
    {
      tag: "break",
      ms: 80,
      draw: (l) => dome(l, 0.6, { spread: 9, holes: 0.85 }),
    },
  ])
}

/** Все спрайты призрачного огня: имя файла → лист и разметка */
export const buildGhost = () => ({
  "ghost-fire": buildFire(),
  "ghost-wave": buildWave(),
  "ghost-mark": buildMark(),
  "ghost-shield": buildShield(),
})
