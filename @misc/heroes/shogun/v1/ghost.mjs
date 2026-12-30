// Призрачный огонь сёгуна: летящие огни и огни щита, волна по земле, стена, которая запирает
// арену, метка перед ударом с неба и сам щит. Огонь складывается из языков-капель: где они
// сходятся, они сливаются
import { Img, asepriteJson, frameLayers, hash } from "./lib.mjs"
import { GHOST } from "./palette.mjs"

const CYCLE = Math.PI * 2
/** Нижняя строка огня, который горит на земле */
const GROUND = -1

/** Цвета языка от сердцевины к краю: до какой доли радиуса каждый */
const HOT = [
  [0.4, GHOST.core],
  [0.65, GHOST.light],
  [0.88, GHOST.base],
  [1, GHOST.dark],
]
/** Остывает: без белой сердцевины */
const COOL = [
  [0.45, GHOST.light],
  [0.75, GHOST.base],
  [1, GHOST.dark],
]

/**
 * Языки огня: { at: [x, y], size — радиус, tail — куда тянется хвост, градусы: 90 — вверх,
 * 180 — назад, long — длина хвоста в радиусах, flicker — фаза, на которой хвост гнётся }
 */
export function flames(layer, tongues, tones = HOT) {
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
        const lean = Math.sin(flicker * 1.7 + up * 3) * up * size * 0.5
        const d =
          Math.hypot((v - lean) / (1 - up * 0.75), u > 0 ? u / long : u) / size
        const key = `${x},${y}`
        if (d <= 1 && !(best.get(key)?.d <= d)) best.set(key, { x, y, d })
      }
    }
  }
  for (const { x, y, d } of best.values())
    layer.set(x, y, tones.find(([edge]) => d <= edge)[1])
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

/** Искры, которые разлетаются от точки: r — расстояние, sizes — радиус от первой к последней */
function sparks(layer, r, size, seed, tones) {
  const count = 7
  flames(
    layer,
    Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * 360 + 40 * hash(i, 1, seed)
      const a = (angle * Math.PI) / 180
      const far = r * (0.75 + 0.5 * hash(i, 2, seed))
      return {
        at: [Math.cos(a) * far, -Math.sin(a) * far],
        size: size * (0.7 + 0.6 * hash(i, 3, seed)),
        tail: angle + 180,
        long: 1.8,
        flicker: i,
      }
    }),
    tones,
  )
}

/**
 * Призрачный огонь, кадр 40×40, центр огня — в центре кадра. wisp — парит вокруг сёгуна,
 * charge — вот-вот сорвётся, fly — летит вправо, burst — рассыпался
 */
function buildFire() {
  const SIZE = 40
  const [ox, oy] = [SIZE / 2, SIZE / 2]
  return sheet("ghost-fire", { width: SIZE, height: SIZE, ox, oy, floor: oy }, [
    ...loop("wisp", 4, 90, (layer, i) =>
      flames(layer, [{ at: [0, 3], size: 5, flicker: i * 0.9, long: 2.3 }]),
    ),
    ...loop("charge", 4, 60, (layer, i) =>
      flames(layer, [
        { at: [0, 2], size: 6.6 + (i % 2), flicker: i * 0.9 },
        { at: [-5 + (i % 2), 2], size: 2.6, flicker: i + 2, long: 3 },
        { at: [5 - (i % 2), 2], size: 2.6, flicker: i + 4, long: 3 },
      ]),
    ),
    ...loop("fly", 4, 60, (layer, i) =>
      flames(layer, [
        { at: [3, 0], size: 5.6, tail: 180, flicker: i * 0.9, long: 2.8 },
        {
          at: [-5, i % 2 ? -3 : 3],
          size: 2.4,
          tail: 180,
          flicker: i + 2,
          long: 3.4,
        },
      ]),
    ),
    { tag: "burst", ms: 40, draw: (l) => sparks(l, 3, 5, 3) },
    { tag: "burst", ms: 50, draw: (l) => sparks(l, 8, 3.6, 3) },
    { tag: "burst", ms: 60, draw: (l) => sparks(l, 12, 2.4, 3, COOL) },
    { tag: "burst", ms: 70, draw: (l) => sparks(l, 14.5, 1.3, 3, COOL) },
  ])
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

/** Стена огня запирает арену. Кадр 40×208, низ — земля. rise — вырастает, burn — горит */
function buildWall() {
  const HEIGHT = 184
  /** Через столько px языки повторяются: за цикл каждый поднимается на это расстояние */
  const PERIOD = 46
  /** Где вдоль стены поднимается ряд языков и насколько он отстаёт от соседних, доля цикла */
  const ROWS = [
    [-8, 0.1],
    [0, 0.55],
    [8, 0.3],
    [-4, 0.8],
    [4, 0],
    [-1, 0.2],
    [2, 0.7],
  ]
  const tongues = (t, share) =>
    ROWS.flatMap(([x, shift], c) =>
      Array.from({ length: HEIGHT / PERIOD + 1 }, (_, n) => {
        const up = (n + ((t + shift) % 1)) * PERIOD
        const s = up / (HEIGHT * share)
        return {
          at: [x * (1 - 0.35 * s) + 1.6 * Math.sin(up / 17 + c), -up],
          size: 7.6 - 3.2 * s,
          long: 2.8 + s,
          flicker: up / 9 + c,
          s,
        }
      }).filter(({ s }) => s < 1),
    )
  // верх стены остывает
  const wall = (layer, t, share) => {
    // у земли пламя сплошное
    const foot = [-9, -3, 3, 9].map((x, n) => ({
      at: [x, -4],
      size: 5.5 + ((Math.round(t * 6) + n) % 2),
      flicker: t * CYCLE + n * 2,
      s: 0,
    }))
    const all = [...foot, ...tongues(t, share)]
    flames(layer, all, COOL)
    flames(
      layer,
      all.filter(({ s }) => s < 0.62),
    )
  }
  return sheet("ghost-wall", { width: 40, height: 208, ox: 20, oy: 208 }, [
    ...[0.15, 0.4, 0.7, 0.9].map((share, i) => ({
      tag: "rise",
      ms: 60,
      draw: (layer) => wall(layer, i / 6, share),
    })),
    ...loop("burn", 6, 80, (layer, _, t) => wall(layer, t, 1)),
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
        if (level > 0.62) layer.set(x, y, rim ? GHOST.core : "#9beaff90")
        else if (level > 0.3) layer.set(x, y, rim ? GHOST.light : "#4aa8ec70")
        else if (level > 0 || rim)
          layer.set(x, y, rim ? "#4aa8ecc0" : "#4aa8ec38")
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
  "ghost-wall": buildWall(),
  "ghost-mark": buildMark(),
  "ghost-shield": buildShield(),
})
