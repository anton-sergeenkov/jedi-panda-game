// Сёгун Кровавой Луны — босс уровня 1. Мёртвый полководец, поднявший скелетов: чёрный доспех
// на красных шнурах, маска демона, золотой полумесяц на шлеме, в глазницах и на клинке — тот же
// призрачный огонь. Кадры 176×128, фигура по центру, смотрит вправо.
//
// Устроен как скелет (skeleton.mjs): корпус в три четверти, правые рука и нога — ближние,
// на картинке слева, левые — дальние, темнее. Суставы, ткань и след клинка — из figure.mjs,
// кадры анимаций — в shogun-poses.mjs
import {
  add,
  ball,
  bladeTrail,
  bone,
  drape,
  drawRows,
  joint,
  limb,
  mix,
  toneLevel,
} from "./figure.mjs"
import { flames } from "./ghost.mjs"
import { Img, asepriteJson, frameLayers, hash } from "./lib.mjs"
import { GHOST, GOLD, STEEL } from "./palette.mjs"
import { DROPPED, POSES } from "./shogun-poses.mjs"

export const FRAME = { width: 176, height: 128 }
const FW = FRAME.width
const FH = FRAME.height
/** Сколько кадров в ряду листа */
const COLUMNS = 8

// Координаты частей — от середины фигуры: x вправо, y вниз, 0 — подошвы. Запас вокруг — под
// меч: над головой он поднимается на 120 px, в ударе достаёт на 72 px вперёд
const OX = FW / 2
const OY = FH - 1
/** Нижняя строка фигуры: под ней — только контур */
const GROUND = -1
const { Layer, composite } = frameLayers(FW, FH, OX, OY)

// ---------- цвета ----------

// Материалы: пять тонов от глубокой тени до кромки на свету, far — дальняя от зрителя сторона
const LACQUER = {
  near: ["#120e16", "#211b27", "#372e3d", "#574a5c", "#8d7e92"],
  far: ["#0d0a10", "#18131c", "#27202c", "#3e3542", "#655a69"],
}
const LACE = {
  near: ["#3a0e14", "#6e1c20", "#a42d2b", "#d0483a", "#ee8460"],
  far: ["#280a0f", "#4a1318", "#6e1f20", "#8d3029", "#a94f3e"],
}
const CLOTH = {
  near: ["#1a1220", "#2a1d30", "#402c44", "#5a405c", "#7d5d7c"],
  far: ["#130d18", "#1f1524", "#2f2033", "#432f45", "#5d455d"],
}
const CAPE = ["#1d0a11", "#380f18", "#5a1820", "#832628", "#b04234"]
/** Сапоги из медвежьего меха */
const FUR = {
  near: ["#1b1214", "#33221f", "#50372d", "#74523f", "#9c7455"],
  far: ["#140d0f", "#261917", "#3b2821", "#543b2e", "#70513d"],
}
const MANE = ["#544d68", "#878099", "#beb8c8", "#e6e2ea", "#ffffff"]
const GILT = ["#4a301b", GOLD.shade, GOLD.base, "#e6bf62", "#f8e6a6"]
const VOID = "#0d080d"

const EDGE = {
  armor: "#0c090e",
  cloth: "#0f0a13",
  cape: "#13070c",
  mane: "#2a2436",
  gold: "#2a180c",
  mask: "#1c070b",
  steel: "#121116",
}

const keyed = (keys, tones) =>
  Object.fromEntries([...keys].map((key, i) => [key, tones[i]]))
const COLORS = {
  ...LACQUER.near,
  ...keyed("abcde", LACE.near),
  ...keyed("vwxyz", MANE),
  ...keyed("GHgQW", GILT),
  k: VOID,
}

/** Цвет точки доспеха: пластины в 3 ряда, между ними — ряд шнуров. row — от верха, x — вдоль */
function plate(row, x, level, side, { step = 4 } = {}) {
  const k = ((row % step) + step) % step
  if (k === step - 1)
    return ((x % 3) + 3) % 3 === 0
      ? LACQUER[side][0]
      : LACE[side][Math.min(4, level + (level > 1 ? 0 : 1))]
  // верхняя кромка каждой пластины ловит свет
  return LACQUER[side][
    Math.min(4, Math.max(0, level + (k === 0 ? 1 : 0) - (k === 2 ? 1 : 0)))
  ]
}

/**
 * Пластинчатый кусок доспеха: edges(t) — левый и правый край на доле высоты t. gold — золотая
 * кайма по нижнему краю
 */
function lames(
  layer,
  { top, bottom, edges, side = "near", bias = 0, gold = true },
) {
  for (let y = Math.round(top); y <= Math.round(bottom); y++) {
    const t = (y - top) / (bottom - top)
    const [from, to] = edges(t).map(Math.round)
    for (let x = from; x <= to; x++) {
      const nx = ((x - from) / Math.max(1, to - from)) * 1.7 - 0.85
      const level = toneLevel(nx, -0.15, bias)
      const rim = gold && y === Math.round(bottom)
      layer.set(
        x,
        y,
        rim
          ? GILT[Math.max(1, level)]
          : plate(y - Math.round(top), x - from, level, side),
      )
    }
  }
  return layer
}

// ---------- голова ----------

// Шлем: купол, козырёк с золотой каймой, отвороты по бокам, назатыльник из пластин
const HELMET = [
  "........1223331.........",
  "......1122233334........",
  ".....112123323344.......",
  "....01212233233344......",
  "....01121223323334......",
  "...0111212233233334.....",
  "...0112122233323334.....",
  "...GHgggggggggggggQQW...",
  "..0GHHHHHHHHHHHHHHHHgQ..",
  "..12gH0000000000000000..",
  ".012gH..................",
  ".0bcb...................",
  ".1123...................",
  "01223...................",
  "0bcbc...................",
  "12233...................",
  "012233..................",
  "gHgHgg..................",
]
// Маска демона: нахмуренные брови, клыки, усы и борода из конского волоса
const MASK = [
  "bccdddccddddde",
  "aabccddccccdaa",
  "baaabcddcbaaad",
  "bkkkaacdbakkkd",
  "bkkkkkcckkkkkd",
  "abkkkbcdckkkcd",
  "vwbbbccddecdd.",
  "vxxwbcccdcwxy.",
  "awxyxxxxyxyyz.",
  "abzkkkkkkkzkb.",
  ".azzkbkbkkzkb.",
  ".abzbkkkbbzb..",
  "..abbbbbbbb...",
  "..vwxxyxxy....",
  "...vwxyxy.....",
  "....vwxy......",
  ".....vx.......",
]
/** Левый верхний угол шлема; маска — относительно него */
const HEAD_AT = [-10, -67]
const MASK_AT = [6, 9]
const headAt = ([x, y], [dx, dy] = [0, 0]) => [
  HEAD_AT[0] + dx + x,
  HEAD_AT[1] + dy + y,
]
const helmetPart = (head) =>
  drawRows(new Layer({ edge: EDGE.armor }), HELMET, ...headAt(head), COLORS)
const maskPart = (head) =>
  drawRows(
    new Layer({ edge: EDGE.mask }),
    MASK,
    ...headAt(head, MASK_AT),
    COLORS,
  )

/** Полумесяц на лбу шлема, рогами вверх: главный знак сёгуна, виден издалека */
function crescentPart([x, y]) {
  const layer = new Layer({ edge: EDGE.gold })
  const [cx, cy] = [3 + x, -71 + y]
  const [outer, inner, up] = [13.2, 11.6, 3.4]
  for (let j = -13; j <= 13; j++)
    for (let i = -14; i <= 14; i++) {
      const hole = Math.hypot(i, j + up)
      if (Math.hypot(i, j) > outer || hole < inner) continue
      const light = i * 0.4 - j * 0.35 + (hole - inner) * 0.7
      layer.set(
        cx + i,
        cy + j,
        GILT[light > 4 ? 4 : light > 0 ? 3 : light > -4 ? 2 : 1],
      )
    }
  // алая бусина держит полумесяц на козырьке
  drawRows(layer, [".dc.", "decb", "dcba", ".ba."], cx - 2, cy + 10, COLORS)
  return layer
}

/** Грива из конского волоса за шлемом: пряди отстают от движения на sway px */
function manePart([x, y], { sway, phase }) {
  const layer = new Layer({ edge: EDGE.mane })
  const [x0, y0] = [-7 + x, -61 + y]
  const length = 25
  for (let k = 0; k <= length; k += 0.5) {
    const s = k / length
    // от макушки назад и вниз
    const cx = x0 - 7 * Math.sin(s * 1.9) + sway * s * s
    const cy = y0 + k * 0.96
    const half = 2.4 + 3.4 * Math.sin(Math.min(1, s * 1.25) * Math.PI * 0.62)
    const wave = Math.sin(phase * Math.PI * 2 - s * 5) * 1.3 * s
    for (let j = -half; j <= half; j += 0.5) {
      const strand = Math.round((j + half) * 0.9)
      // концы прядей разной длины
      if (s > 0.72 + 0.28 * hash(strand, 3, 11)) continue
      const u = j / half
      const shade = 1.9 + u * 1.2 + (hash(strand, 7, 5) - 0.5) * 2.2 - s * 0.7
      layer.set(
        cx + j + wave,
        cy,
        MANE[Math.max(0, Math.min(4, Math.round(shade)))],
      )
    }
  }
  return layer
}

// Огонь в глазницах маски. calm мерцает, flare — вспышка перед ударом, out — погас.
// Без контура: горит прямо из темноты
const EYES = {
  calm: [
    ["", "", "", ".hb.....bh..", ".bcch.bcch..", "..hb...hb..."],
    ["", "", "", ".bh.....hb..", ".hccb.hccb..", "..bd...bd..."],
  ],
  flare: [
    [
      "",
      "b.........b.",
      "bb.......bb.",
      "bhb.....bhh.",
      "hcch.bhccch.",
      ".hcch..cch..",
      "..b.....b...",
    ],
    [
      "",
      ".b.........b",
      "bh.......hb.",
      "hhb.....bhb.",
      "hccch.hccch.",
      ".hcch..hcc..",
      "...b....b...",
    ],
  ],
  dim: [["", "", "", "", ".dbd...dbd.."]],
  out: [[]],
}
const FIRE = {
  c: GHOST.core,
  h: GHOST.light,
  b: GHOST.base,
  d: GHOST.dark,
}
const eyesPart = (head, eyes, flicker = 0) =>
  drawRows(
    new Layer({ edge: null }),
    EYES[eyes][flicker % EYES[eyes].length],
    ...headAt(head, [MASK_AT[0] + 1, MASK_AT[1]]),
    FIRE,
  )

// ---------- корпус ----------

const CHEST = { top: -48, bottom: -28 }
function cuirassPart([x, y]) {
  const layer = lames(new Layer({ edge: EDGE.armor }), {
    top: CHEST.top + y,
    bottom: CHEST.bottom + y,
    edges: (t) => [
      -11.5 + x + 2.6 * t * t + (t < 0.12 ? 3 : 0),
      11.5 + x - 2.4 * t * t - (t < 0.12 ? 3 : 0),
    ],
    gold: false,
  })
  // герб — кровавая луна в золотом кольце
  const [cx, cy] = [3 + x, -39 + y]
  for (let j = -6; j <= 6; j++)
    for (let i = -6; i <= 6; i++) {
      const d = Math.hypot(i / 0.95, j)
      if (d > 5.4) continue
      const light = i * 0.4 - j * 0.5
      layer.set(
        cx + i,
        cy + j,
        d > 4.2
          ? GILT[light > 1.4 ? 4 : light > -0.6 ? 2 : 1]
          : LACE.near[light > 1.4 ? 4 : light > 0 ? 3 : light > -1.6 ? 2 : 1],
      )
    }
  return layer
}

/** Пояс — толстый витой канат, спереди узел и бумажные зигзаги */
function beltPart([x, y], sway) {
  const layer = new Layer({ edge: EDGE.gold })
  const tones = ["#6b5433", "#93794a", "#cbb27a", "#eadcae"]
  for (let i = -11; i <= 11; i++)
    for (let j = 0; j < 4; j++) {
      const twist = (((i + j * 1.4) % 5) + 5) % 5
      const level = (twist < 1 ? 0 : twist < 3 ? 2 : 1) + (j === 0 ? 1 : 0)
      layer.set(
        i + x,
        -28 + y + j,
        tones[Math.max(0, level - (j === 3 ? 1 : 0))],
      )
    }
  const paper = { W: "#f5ead0", w: "#c9b994" }
  for (const [at, k] of [
    [-3, 0.6],
    [6, 1],
  ])
    drawRows(
      layer,
      [".Ww", "WWw", "Ww.", ".Ww", "WWw", "Ww."],
      at + x + sway * 0.4 * k,
      -24 + y,
      paper,
    )
  return layer
}

/** Юбка доспеха: три полы из пластин, сбоку и сзади видны соседние */
const TASSETS = [
  { from: -13, to: -6, drop: 12, k: 0.8, side: "near" },
  { from: 5, to: 13, drop: 11, k: 1, side: "near" },
  { from: -6, to: 5, drop: 13, k: 0.5, side: "near" },
]
const tassetParts = ([x, y], sway) =>
  TASSETS.map(({ from, to, drop, k, side }) =>
    lames(new Layer({ edge: EDGE.armor, floor: GROUND }), {
      top: -25 + y,
      bottom: -25 + y + drop,
      edges: (t) => [
        from + x - (from < -8 ? 2.6 * t : 0) + sway * k * t,
        to + x + (to > 8 ? 2.4 * t : 0) + sway * k * t,
      ],
      side,
    }),
  )

const CAPE_RAGS = [
  [0, 1],
  [0.1, 4],
  [0.22, 0.4],
  [0.36, 3.4],
  [0.5, 0],
  [0.62, 4],
  [0.78, 1],
  [0.9, 3.6],
  [1, 0.6],
]
/** Рваный плащ за спиной: flow — куда отнесло подол, px */
function capePart([x, y], { flow, phase, hem = -7, soar = false }) {
  const layer = new Layer({ edge: EDGE.cape, floor: GROUND })
  const top = Math.round(-48 + y)
  // в падении плащ летит вверх: та же ткань, отражённая через плечи
  const canvas = soar
    ? { set: (px, py, color) => layer.set(px, 2 * top + 10 - py, color) }
    : layer
  drape(
    canvas,
    {
      top,
      bottom: soar ? top + 44 : Math.round(hem),
      edges: (t) => [
        -13 + x - 7 * t ** 0.9 + flow * t ** 1.6,
        4 + x - 4 * t + flow * 0.75 * t ** 1.6,
      ],
      folds: 3,
      phase,
      depth: 0.8,
      up: 0.4,
      rags: CAPE_RAGS,
    },
    CAPE,
  )
  return layer
}

// ---------- ноги ----------

const LEG = { thigh: 11.4, shin: 11.4 }
const HIP = { near: [-5.4, -25], far: [5.6, -25] }
const FEET = {
  flat: {
    x: -4,
    y: -2,
    rows: ["..123321...", ".11223322..", "0112223333.", "00112222333"],
  },
  push: {
    x: -4,
    y: -3,
    rows: [
      ".0123......",
      "00112321...",
      ".01122332..",
      "...0112333.",
      ".....01223.",
    ],
  },
  hang: {
    x: -4,
    y: -2,
    rows: ["..123321...", ".112233221.", ".0112233333", "..001122223"],
  },
}
function legParts(side, hip, [x, y, step]) {
  const ankle = [x, y]
  const knee = joint(hip, ankle, LEG.thigh, LEG.shin, 1)
  const thigh = limb(
    new Layer({ edge: EDGE.cloth, floor: GROUND }),
    [hip, knee],
    [5, 4.3],
    CLOTH[side],
  )
  const shin = limb(
    new Layer({ edge: EDGE.armor, floor: GROUND }),
    [knee, ankle],
    [3.8, 3.1],
    LACQUER[side],
  )
  // щиток: золотые ободья под коленом и у щиколотки, вдоль голени — рёбра пластин
  const gilt = side === "near" ? GILT : [GILT[0], GILT[0], GILT[1], GILT[2]]
  for (const [t, r] of [
    [0.24, 3.9],
    [0.82, 3.4],
  ])
    limb(
      shin,
      [mix(knee, ankle, t), mix(knee, ankle, t + 0.08)],
      [r, r],
      [...gilt, gilt.at(-1)].slice(0, 5),
      { cutStart: true, cutEnd: true },
    )
  const kneecap = ball(
    new Layer({ edge: EDGE.armor, floor: GROUND }),
    knee,
    4.1,
    LACQUER[side],
    { bias: 0.12 },
  )
  ball(kneecap, add(knee, [0.6, -0.2]), 1.6, LACE[side], { bias: 0.2 })
  const foot = FEET[step]
  const boot = drawRows(
    new Layer({ edge: EDGE.cloth, floor: GROUND }),
    foot.rows,
    Math.round(x) + foot.x,
    Math.round(y) + foot.y + 2,
    FUR[side],
  )
  return { knee, parts: [thigh, shin, kneecap, boot] }
}

// ---------- руки ----------

const ARM = { upper: 12.6, fore: 12.6 }
const SHOULDER = { near: [-10.6, -44.5], far: [10.4, -44.5] }
const FISTS = {
  fist: [".233.", "12334", "12233", "01122", ".011."],
  palm: ["...3.3.", ".23333.", "1223344", "0122233", ".01122."],
}
function armParts(side, shoulder, elbow, hand) {
  const upper = limb(
    new Layer({ edge: EDGE.cloth }),
    [shoulder, elbow],
    [4.4, 3.6],
    CLOTH[side],
  )
  const fore = limb(
    new Layer({ edge: EDGE.armor }),
    [elbow, hand],
    [3.9, 3],
    LACQUER[side],
  )
  const gilt = side === "near" ? GILT : [GILT[0], GILT[0], GILT[1], GILT[2]]
  for (const t of [0.22, 0.74])
    limb(
      fore,
      [mix(elbow, hand, t), mix(elbow, hand, t + 0.07)],
      [3.9, 3.7],
      [...gilt, gilt.at(-1)].slice(0, 5),
      { cutStart: true, cutEnd: true },
    )
  return [upper, fore]
}
const fistPart = (side, [x, y], kind = "fist") =>
  drawRows(
    new Layer({ edge: EDGE.armor }),
    FISTS[kind],
    Math.round(x) - 2,
    Math.round(y) - 2,
    LACQUER[side],
  )

/** Наплечник: большой щит из пластин на шнурах. lift — насколько поднят вместе с рукой */
function sodePart(side, [x, y], lift = 0) {
  const near = side === "near"
  const width = near ? 13 : 9
  return lames(new Layer({ edge: EDGE.armor }), {
    top: y - 6 - lift,
    bottom: y + (near ? 10 : 8) - lift,
    edges: (t) => {
      const left = near ? x - 8 - 1.6 * t - lift * 0.5 * t : x - 3
      const round = t < 0.1 ? 2 : t < 0.2 ? 1 : 0
      return [left + round, left + width + (near ? 1 : 1.6) * t - round]
    },
    side,
    bias: 0.06,
  })
}

// ---------- меч ----------

// Одати: рукоять под две руки и клинок в рост героя. Вдоль меча, px от хвата
const ODACHI = { butt: -9, guard: 9, tip: 62 }
/**
 * grip — точка хвата на рукояти, angle — куда смотрит клинок: 0 — вперёд, 90 — вверх.
 * flip — лезвием в другую сторону; short — во сколько раз клинок короче в ракурсе: повёрнут
 * к зрителю или от него; burn — сколько призрачного огня на клинке, 0…1
 */
function drawOdachi(
  grip,
  angle,
  { flip = false, short = 1, burn = 0, flicker = 0 } = {},
) {
  const a = (angle * Math.PI) / 180
  const dir = [Math.cos(a), -Math.sin(a)]
  const turn = flip ? -1 : 1
  // лезвие — снаружи изгиба: внизу, когда клинок смотрит вперёд
  const side = [-dir[1] * turn, dir[0] * turn]
  const at = (k, j = 0) => [
    grip[0] + dir[0] * k + side[0] * j,
    grip[1] + dir[1] * k + side[1] * j,
  ]
  const handle = new Layer({ edge: EDGE.steel, floor: GROUND })
  for (let k = ODACHI.butt; k <= ODACHI.guard; k += 0.25) {
    const wrap = Math.floor((k + 40) / 2) % 2 === 0
    for (const j of [-1, -0.4, 0.4, 1])
      handle.set(
        ...at(k, j),
        k < ODACHI.butt + 1.5
          ? GILT[j < 0 ? 3 : 1]
          : wrap
            ? LACE.near[j < 0 ? 3 : 1]
            : LACE.near[j < 0 ? 2 : 0],
      )
  }
  for (let j = -3.6; j <= 3.6; j += 0.4)
    for (const k of [0, 0.8, 1.4])
      handle.set(...at(ODACHI.guard + k, j), GILT[j < -1 ? 4 : j < 1.5 ? 2 : 1])
  const blade = new Layer({ edge: EDGE.steel, floor: GROUND })
  const flames = new Layer({ edge: null, floor: GROUND })
  const start = ODACHI.guard + 2
  const length = (ODACHI.tip - start) * short
  const bend = (t) => -4.6 * short * t * t
  for (let k = 0; k <= length; k += 0.25) {
    const t = k / length
    const half = t < 0.88 ? 2.1 - 0.35 * t : 1.8 * (1 - (t - 0.88) / 0.13)
    for (let j = -half; j <= half; j += 0.25)
      blade.set(
        ...at(start + k, bend(t) + j),
        j > half * 0.35
          ? burn > 0.5
            ? GHOST.core
            : "#eef2fb"
          : j > -half * 0.35
            ? STEEL.base
            : STEEL.dark,
      )
    if (burn <= 0) continue
    // языки огня вдоль лезвия и обуха: у острия длиннее
    const n = Math.floor(k / 2)
    for (const s of [1, -1]) {
      const height =
        burn * (1.5 + 5 * t) * (0.35 + 0.9 * hash(n, s + 2, flicker + 3))
      for (let j = 0; j <= height; j += 0.5) {
        const f = j / Math.max(1, height)
        const [px, py] = at(
          start + k - j * 0.5,
          bend(t) + s * (half + 0.6 + j * 0.6),
        )
        // пламя тянет вверх
        flames.set(
          px,
          py - j * 0.7,
          f < 0.3 ? GHOST.light : f < 0.7 ? GHOST.base : GHOST.dark,
        )
      }
    }
  }
  return { handle, blade, flames, tip: at(start + length, bend(1)), at }
}

/** След клинка: холодная сталь с призрачным отблеском */
const TRAIL = [
  { from: 0.6, colors: [GHOST.core, GHOST.light, "#4aa8ecb0"] },
  { from: 0.28, colors: [GHOST.light, "#4aa8ec90", "#4aa8ec60"] },
  { from: 0, colors: ["#4aa8ec90", "#4aa8ec50", "#4aa8ec30"] },
]

/** Язык призрачного огня в точке: size — радиус, px */
const tongue = (at, size, flicker) =>
  flames(new Layer({ edge: null }), [{ at, size, flicker }])

// ---------- сборка ----------

/** Пустые доспехи грудой: шлем с маской на кирасе, наплечники и полы вокруг */
function drawHeap({ heap, flicker, souls }) {
  const layers = [
    capePart([-2, 26 - heap], { flow: -9, phase: 0.2, hem: -2 }),
    lames(new Layer({ edge: EDGE.armor, floor: GROUND }), {
      top: -9 - heap * 0.6,
      bottom: -1,
      edges: (t) => [-25 - 2 * t, -11 + t],
    }),
    lames(new Layer({ edge: EDGE.armor, floor: GROUND }), {
      top: -8 - heap * 0.5,
      bottom: -1,
      edges: (t) => [11 - t, 23 + 2 * t],
      side: "far",
    }),
    cuirassPart([0, 27 - heap]),
    ...TASSETS.slice(0, 2).map(({ from, to, side }) =>
      lames(new Layer({ edge: EDGE.armor, floor: GROUND }), {
        top: -5,
        bottom: -1,
        edges: () => [from * 1.05, to * 1.05],
        side,
      }),
    ),
  ]
  const head = [1, 25 - heap * 1.6]
  const { handle, blade } = drawOdachi(DROPPED.grip, DROPPED.angle)
  layers.push(
    manePart(head, { sway: -3, phase: 0 }),
    helmetPart(head),
    maskPart(head),
    crescentPart(head),
    handle,
    blade,
  )
  return composite([...layers, ...soulParts(souls, flicker)])
}
const soulParts = (souls = [], flicker = 0) =>
  souls.map(([x, y, size], i) => tongue([x, y], size, flicker + i * 2))

/** Гладкий шум 0…1 с пятнами в size px */
function blot(x, y, size, seed) {
  const [u, v] = [x / size, y / size]
  const [i, j] = [Math.floor(u), Math.floor(v)]
  const ease = (t) => t * t * (3 - 2 * t)
  const [a, b] = [ease(u - i), ease(v - j)]
  const row = (k) =>
    hash(i, k, seed) + (hash(i + 1, k, seed) - hash(i, k, seed)) * a
  return row(j) + (row(j + 1) - row(j)) * b
}

/**
 * Фигура сгорает снизу вверх: у границы — призрачный огонь, искры уносит вверх. share — доля,
 * которой уже нет: 1 — остались последние искры
 */
function burnAway(frame, share, flicker) {
  const out = new Map()
  const edge = share * 1.5 - 0.25
  for (const [key, color] of frame) {
    const [x, y] = [key % FW, Math.floor(key / FW)]
    // 0 — у ног, 1 — у макушки, с рваной границей
    const height = (OY - y) / 96 + (blot(x, y, 7, 5) - 0.5) * 0.5
    if (height > edge + 0.16) out.set(key, color)
    else if (height > edge)
      out.set(
        key,
        [GHOST.core, GHOST.light, GHOST.base][
          Math.min(2, Math.floor((height - edge) / 0.055))
        ],
      )
    else if (height > edge - 0.3 && hash(x, y, flicker + 20) > 0.9) {
      const spark = key - FW * Math.floor(4 + 8 * hash(y, x, flicker))
      if (spark > 0) out.set(spark, GHOST.base)
    }
  }
  return out
}

function drawFigure(p) {
  const chest = add(p.body, p.chest)
  const head = add(chest, p.head)
  const nearLeg = legParts("near", add(HIP.near, p.body), p.nearFoot)
  const farLeg = legParts("far", add(HIP.far, p.body), p.farFoot)
  const sword = drawOdachi(p.sword.grip, p.sword.angle, {
    ...p.sword,
    flicker: p.flicker,
  })
  const shoulders = {
    near: add(SHOULDER.near, chest, [p.turn, 0]),
    far: add(SHOULDER.far, chest, [-0.6 * p.turn, 0]),
  }
  const arm = (side) => {
    const from = shoulders[side]
    const held = p.sword[side]
    const { angles, elbow: bend = -1 } = p[side] ?? {}
    const hand =
      held === undefined
        ? bone(bone(from, angles[0], ARM.upper), angles[1], ARM.fore)
        : sword.at(held)
    const elbow = angles
      ? bone(from, angles[0], ARM.upper)
      : joint(from, hand, ARM.upper, ARM.fore, bend)
    return { parts: armParts(side, from, elbow, hand), hand }
  }
  const near = arm("near")
  const far = arm("far")
  const trail =
    p.trail &&
    bladeTrail(
      new Layer({ edge: null }),
      sword.tip,
      p.sword.angle,
      p.trail,
      TRAIL,
    )
  const blade = [sword.flames, sword.handle, sword.blade]
  return composite([
    ...(trail ? [trail] : []),
    ...(p.sword.behind ? blade : []),
    capePart(chest, p),
    ...far.parts,
    sodePart("far", shoulders.far, p.lift.far),
    ...farLeg.parts,
    ...nearLeg.parts,
    ...tassetParts(p.body, p.sway),
    cuirassPart(chest),
    beltPart(p.body, p.sway),
    manePart(head, p),
    helmetPart(head),
    maskPart(head),
    eyesPart(head, p.eyes, p.flicker),
    crescentPart(head),
    fistPart("far", far.hand, p.far?.hand),
    ...(p.far?.fire
      ? [tongue(add(far.hand, [1, -5]), p.far.fire, p.flicker)]
      : []),
    ...(p.sword.behind ? [] : blade),
    ...near.parts,
    fistPart("near", near.hand, p.near?.hand),
    sodePart("near", shoulders.near, p.lift.near),
    ...soulParts(p.souls, p.flicker),
  ])
}

function drawPose(p) {
  const drawn = p.heap === undefined ? drawFigure(p) : drawHeap(p)
  return p.dissolve
    ? { ...drawn, frame: burnAway(drawn.frame, p.dissolve, p.flicker) }
    : drawn
}

/** Лист кадров и JSON в формате экспорта Aseprite */
export function buildShogun() {
  const rows = Math.ceil(POSES.length / COLUMNS)
  const img = new Img(FW * COLUMNS, FH * rows)
  const clipped = []
  POSES.forEach((p, i) => {
    const name = `${p.tag} (кадр ${i})`
    let drawn
    try {
      drawn = drawPose(p)
    } catch (error) {
      throw new Error(`shogun: ${name}: ${error.message}`, { cause: error })
    }
    if (drawn.clipped) clipped.push(name)
    const [x0, y0] = [(i % COLUMNS) * FW, Math.floor(i / COLUMNS) * FH]
    for (const [key, color] of drawn.frame)
      img.set(x0 + (key % FW), y0 + Math.floor(key / FW), color)
  })
  if (clipped.length)
    throw new Error(
      `shogun: детали выходят за кадр ${FW}×${FH}: ${clipped.join(", ")}`,
    )
  return { img, json: asepriteJson(POSES, FW, FH, "shogun.png", COLUMNS) }
}
