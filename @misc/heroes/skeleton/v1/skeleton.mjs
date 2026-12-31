// Скелет-воин: павший самурай с нагинатой. Кость, остатки доспеха и шлема, в глазницах —
// призрачный огонь. Кадры 112×64, фигура по центру, смотрит вправо.
//
// Устроен как разбойник (bandit.mjs): корпус в три четверти, правые рука и нога — ближние,
// на картинке слева, левые — дальние, темнее. Суставы, ткань и след клинка — из figure.mjs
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
} from "./figure.mjs"
import { Img, asepriteJson, frameLayers } from "./lib.mjs"
import { GHOST, GOLD, STEEL, WOOD } from "./palette.mjs"

export const FRAME = { width: 112, height: 64 }
const FW = FRAME.width
const FH = FRAME.height
/** Сколько кадров в ряду листа */
const COLUMNS = 8

// Координаты частей — для фигуры 32×48, как у разбойника: подошвы на строке 46. Запас по бокам
// и сверху — под нагинату: в ударе она вытянута вперёд, в стойке поднимается над шлемом
const OX = (FW - 32) / 2
const OY = FH - 48
/** Подошвы: контур — последний ряд кадра, ниже — земля */
const GROUND = 46
const { Layer, composite } = frameLayers(FW, FH, OX, OY)

// ---------- цвета ----------

// Материалы: пять тонов от глубокой тени до кромки на свету, far — дальняя от зрителя сторона
const BONES = {
  near: ["#54464e", "#8b7c72", "#bcad92", "#e0d5b8", "#f8f2e0"],
  far: ["#3b313c", "#61545a", "#8b7e77", "#b0a48f", "#d0c5aa"],
}
const ARMOR = {
  near: ["#15151f", "#25273a", "#3a3f59", "#596082", "#8d95b8"],
  far: ["#101018", "#1a1b2a", "#292c41", "#404562", "#5f668a"],
}
const CLOTH = ["#17142a", "#231f3d", "#343057", "#4b4775", "#716c9d"]
/** Шнуры, которыми связаны пластины */
const CORD = { base: "#a2443c", shade: "#6a2830" }
const SANDAL = { near: "#5b3f2c", far: "#3d2b20" }
/** Пустота за рёбрами и в глазницах */
const VOID = "#1a1019"

const EDGE = {
  bone: "#1f151d",
  armor: "#0c0b12",
  cloth: "#0f0c18",
  steel: "#121116",
}

const BONE_KEYS = { a: 0, b: 1, c: 2, d: 3, e: 4 }
const keyed = (tones) =>
  Object.fromEntries(Object.entries(BONE_KEYS).map(([k, i]) => [k, tones[i]]))
const COLORS = {
  ...ARMOR.near,
  ...keyed(BONES.near),
  k: VOID,
  Y: CORD.base,
  y: CORD.shade,
  G: GOLD.shade,
  g: GOLD.base,
}

// ---------- голова ----------

// Шлем: рог справа обломан, сзади висит назатыльник из пластин. Череп под ним, три четверти
const HELMET = [
  "...g..........",
  "...Gg.........",
  "....Gg.....g..",
  ".....GgG.GgG..",
  "....122GgG34..",
  "...1222333334.",
  "..122223333334",
  "..112222333334",
  ".0111222233334",
  ".01111222222334",
  "0122...........",
  "0Y1............",
  "0122...........",
  "1Y12...........",
  "0123...........",
  ".0Y2...........",
  "..01...........",
]
// Глазницы хмурые: внутренние края ниже внешних
const SKULL = [
  "..cdddddddde.",
  ".bcddddddddde",
  ".bkkcddddckke",
  ".bkkkkddkkkkd",
  ".bkkkkcdkkkkd",
  ".bbkkcckdkkcd",
  "..bbccdkkdcd.",
  "...bccddddd..",
  "...kbkckck...",
  "...bcdcdcd...",
  "....bccccc...",
]
const HEAD_AT = [8, 1]
const helmetPart = ([x, y]) =>
  drawRows(
    new Layer({ edge: EDGE.armor }),
    HELMET,
    HEAD_AT[0] + x,
    HEAD_AT[1] + y,
    COLORS,
  )
const skullPart = ([x, y]) =>
  drawRows(
    new Layer({ edge: EDGE.bone }),
    SKULL,
    HEAD_AT[0] + 3 + x,
    HEAD_AT[1] + 9 + y,
    COLORS,
  )

// Огонь в глазницах. calm мерцает (два кадра), flare — вспышка перед ударом, out — погас.
// Без контура: горит прямо из темноты
const EYES = {
  calm: [
    ["", "", "", "...db....db..", "...bc....bc.."],
    ["", "", "", "....d.....d..", "...hc....hc.."],
  ],
  flare: [
    [
      "...b.....b...",
      "..hb....hb...",
      "..hhb...chb..",
      "..bcch..bcch.",
      "..hcch..hcch.",
      "...hb....hb..",
    ],
  ],
  shut: [["", "", "", "", "..bbb...bbb.."]],
  out: [[]],
}
const FIRE = {
  c: GHOST.core,
  h: GHOST.light,
  b: GHOST.base,
  d: GHOST.dark,
}
const eyesPart = ([x, y], eyes, flicker = 0) =>
  drawRows(
    new Layer({ edge: null }),
    EYES[eyes][flicker % EYES[eyes].length],
    HEAD_AT[0] + 3 + x,
    HEAD_AT[1] + 9 + y,
    FIRE,
  )

// ---------- корпус ----------

const RIBS = [
  "...bcdddde...",
  ".bccdkddkdde.",
  ".cddkkdkkddde",
  ".akkkkdkkkkkd",
  ".bccdkdkdddde",
  ".akkkkdkkkkkd",
  "..bccdkkddde.",
  "..akkkdkkkkd.",
  "...bccdkdde..",
  "....kkdkkk...",
  "......d......",
  ".....cd......",
]
const ribsPart = ([x, y]) =>
  drawRows(new Layer({ edge: EDGE.bone }), RIBS, 9 + x, 20 + y, COLORS)

// Остатки кирасы: держится на ближнем боку, край разбит — за ним голые рёбра
const CUIRASS = [
  "12.....",
  "123....",
  "0yY3...",
  "0122...",
  "0yYy3..",
  "01122..",
  ".yYyYy.",
  ".0112233",
  "..yYyYyY",
]
const cuirassPart = ([x, y]) =>
  drawRows(new Layer({ edge: EDGE.armor }), CUIRASS, 9 + x, 21 + y, COLORS)

const RAGS = [
  [0, 0.5],
  [0.12, 3],
  [0.25, 0],
  [0.42, 3.4],
  [0.55, 0.4],
  [0.7, 2.6],
  [0.82, 0],
  [1, 2.4],
]
function clothPart(hips, knees, { sway, phase }) {
  const xs = knees.map(([x]) => x)
  const waist = [10.6 + hips[0], 21 + hips[0]]
  const hem = [Math.min(...xs) - 3, Math.max(...xs) + 3]
  return drape(
    new Layer({ edge: EDGE.cloth }),
    {
      top: 31 + hips[1],
      bottom: 38,
      edges: (t) =>
        waist.map((x, i) => x + (hem[i] - x) * t ** 0.8 + sway * t * t),
      folds: 3,
      phase,
      depth: 0.55,
      rags: RAGS,
    },
    CLOTH,
  )
}

/** Пластины юбки доспеха: одна оторвалась */
const TASSETS = [
  ".122233..122334",
  ".0yYyY2..1yYyY4",
  ".112233..122333",
  ".0yYyY2..1yYyY3",
  "..12232..11223.",
]
const tassetsPart = ([x, y], sway) =>
  drawRows(
    new Layer({ edge: EDGE.armor }),
    TASSETS,
    8 + x + sway * 0.3,
    31 + y,
    COLORS,
  )

// ---------- ноги ----------

const LEG = { thigh: 6.2, shin: 6.2 }
const FEET = {
  flat: { x: -2, y: 0, rows: [".bcd.", "bcdcd.", "FFFFFF"] },
  push: { x: -2, y: -1, rows: ["Fbc..", "Fbcd..", ".Fcdcd", "..FFFF"] },
  hang: { x: -2, y: 0, rows: [".bcd.", ".bcdcd", ".FFFFF"] },
}
function legParts(side, hip, [x, y, step]) {
  const ankle = [x, y]
  const tones = BONES[side]
  const knee = joint(hip, ankle, LEG.thigh, LEG.shin, 1)
  const thigh = limb(
    new Layer({ edge: EDGE.bone }),
    [hip, knee],
    [1.5, 1.2],
    tones,
  )
  const shin = limb(
    new Layer({ edge: EDGE.bone }),
    [knee, ankle],
    [1.2, 1.1],
    tones,
  )
  ball(shin, knee, 1.7, tones)
  const foot = FEET[step]
  drawRows(shin, foot.rows, Math.round(x) + foot.x, Math.round(y) + foot.y, {
    ...keyed(tones),
    F: SANDAL[side],
  })
  const greave = limb(
    new Layer({ edge: EDGE.armor }),
    [mix(knee, ankle, 0.3), mix(knee, ankle, 0.82)],
    [2, 1.7],
    ARMOR[side],
    { cutStart: true, cutEnd: true },
  )
  return { knee, parts: [thigh, shin, ...(side === "far" ? [] : [greave])] }
}

// ---------- руки ----------

const ARM = { upper: 7.4, fore: 7.6 }
const FIST = [".cd", "bcd", "abc"]
function armParts(side, shoulder, elbow, hand) {
  const tones = BONES[side]
  const upper = limb(
    new Layer({ edge: EDGE.bone }),
    [shoulder, elbow],
    [1.4, 1.1],
    tones,
  )
  const fore = limb(
    new Layer({ edge: EDGE.bone }),
    [elbow, hand],
    [1.2, 1],
    tones,
  )
  ball(fore, elbow, 1.6, tones)
  const guard = limb(
    new Layer({ edge: EDGE.armor }),
    [mix(elbow, hand, 0.35), mix(elbow, hand, 0.8)],
    [1.9, 1.6],
    ARMOR[side],
    { cutStart: true, cutEnd: true },
  )
  return [upper, fore, ...(side === "near" ? [guard] : [])]
}
const fistPart = (side, [x, y]) =>
  drawRows(
    new Layer({ edge: EDGE.bone }),
    FIST,
    Math.round(x) - 1,
    Math.round(y) - 1,
    keyed(BONES[side]),
  )

/** Наплечник из пластин на шнурах */
const SODE = {
  near: [
    "..2334.",
    ".122334",
    "0yYyYy3",
    "1122334",
    "0yYyYy3",
    "0112233",
    ".yYyYy.",
  ],
  far: ["2334", "yYy3", "1223", "yYy2"],
}
const sodePart = (side, [x, y]) =>
  drawRows(
    new Layer({ edge: EDGE.armor }),
    SODE[side],
    Math.round(x) - (side === "near" ? 4 : 0),
    Math.round(y) - 2,
    side === "near" ? COLORS : { ...COLORS, ...ARMOR.far, Y: CORD.shade },
  )

// ---------- нагината ----------

// Вдоль древка, px от хвата: торец, гарда, кончик клинка
const NAGINATA = { butt: -21, guard: 21, tip: 35 }
/** grip — точка хвата на древке, angle — куда смотрит клинок: 0 — вперёд, 90 — вверх */
function drawNaginata(grip, angle) {
  const a = (angle * Math.PI) / 180
  const dir = [Math.cos(a), -Math.sin(a)]
  // лезвие — снаружи изгиба: внизу, когда клинок смотрит вперёд
  const side = [-dir[1], dir[0]]
  const at = (k, j = 0) => [
    grip[0] + dir[0] * k + side[0] * j,
    grip[1] + dir[1] * k + side[1] * j,
  ]
  const shaft = new Layer({ edge: EDGE.steel, floor: GROUND })
  for (let k = NAGINATA.butt; k <= NAGINATA.guard; k += 0.25) {
    const worn = Math.floor(k / 3) % 4 === 0
    for (const j of [-0.4, 0.4])
      shaft.set(
        ...at(k, j),
        j < 0 ? (worn ? WOOD.light : WOOD.base) : WOOD.dark,
      )
  }
  for (const j of [-1.6, -0.8, 0, 0.8, 1.6])
    for (const k of [0, 0.7])
      shaft.set(...at(NAGINATA.guard + k, j), GOLD.shade)
  const blade = new Layer({ edge: EDGE.steel, floor: GROUND })
  const length = NAGINATA.tip - NAGINATA.guard - 1
  for (let k = 0; k <= length; k += 0.25) {
    const t = k / length
    // клинок изогнут обухом назад, к концу шире, а остриё сходит на нет
    const bend = -2.6 * t * t
    const half = t < 0.7 ? 1.1 + 0.9 * t : 1.75 * (1 - (t - 0.7) / 0.34)
    for (let j = -half; j <= half; j += 0.25)
      blade.set(
        ...at(NAGINATA.guard + 1 + k, bend + j),
        j > half * 0.2
          ? STEEL.light
          : j > -half * 0.5
            ? STEEL.base
            : STEEL.dark,
      )
  }
  return { shaft, blade, tip: at(NAGINATA.tip, -2.2), at }
}

/** След клинка: сталь с отблеском призрачного огня */
const TRAIL = [
  { from: 0.6, colors: [GHOST.core, GHOST.light, GHOST.base + "b0"] },
  { from: 0.28, colors: [GHOST.light, GHOST.base + "90", GHOST.base + "60"] },
  { from: 0, colors: ["90", "50", "30"].map((alpha) => GHOST.base + alpha) },
]

// ---------- позы ----------

const HIP = { near: [13.2, 32], far: [18.2, 32] }
const SHOULDER = { near: [10.6, 22.4], far: [20.8, 22] }

/*
 * Поля позы:
 *   tag, ms            анимация и длительность кадра
 *   body, chest, head  сдвиг таза от стойки, груди от таза, головы от груди: [x, y]
 *   eyes, flicker      огонь в глазницах, см. EYES
 *   sway, phase        куда отнесло ткань, px, и сдвиг складок
 *   pole               нагината: grip — точка хвата, angle — куда смотрит клинок, near и far —
 *                      где на древке кулаки, px от хвата; нет — эта рука древко не держит
 *   near, far          рука без древка: angles — углы плеча и предплечья от вертикали вниз,
 *                      + вперёд
 *   nearFoot, farFoot  щиколотка [x, y] и положение стопы из FEET
 *   pile               вместо всего остального — груда костей: embers — огонь ещё тлеет, cold — погас
 *   trail              след клинка, см. bladeTrail в figure.mjs
 *   apart              скелет рассыпается: часть тела → { by: сдвиг, turn: поворот, градусы }
 */
const pose = (fields) => ({
  body: [0, 0],
  chest: [0, 0],
  head: [1.4, 0.4],
  eyes: "calm",
  flicker: 0,
  sway: 0,
  phase: 0,
  nearFoot: [11, 44, "flat"],
  farFoot: [20, 44, "flat"],
  ...fields,
})
const CYCLE = Math.PI * 2

// Стойка часового: древко у ноги, клинок вверх. Скелет не дышит, а чуть покачивается
const IDLE_FRAMES = 8
const idle = Array.from({ length: IDLE_FRAMES }, (_, i) => {
  const wave = (i / IDLE_FRAMES) * CYCLE
  const sag = i >= 3 && i < 7 ? 1 : 0
  return pose({
    tag: "idle",
    ms: 180,
    chest: [0, sag * 0.8],
    head: [1.4 + 0.5 * Math.sin(wave), 0.4],
    flicker: i,
    sway: 0.9 * Math.sin(wave),
    phase: 0.08 * Math.sin(wave),
    pole: { grip: [27, 25], angle: 89, far: 2 },
    near: { angles: [-12 + 2 * Math.sin(wave), 14 + 4 * Math.sin(wave)] },
  })
})

// Шаг: стопа на земле уходит назад на 4 px за кадр в 90 мс — это 44 px/с
// (WALK_ANIMATION_SPEED в Skeleton.ts). x — от бедра
const STEP = [
  [6, 44, "flat"],
  [2, 44, "flat"],
  [-2, 44, "flat"],
  [-6, 43.4, "push"],
  [-6.4, 41.4, "hang"],
  [-2, 40.8, "hang"],
  [3, 41.4, "hang"],
  [6.4, 43, "flat"],
]
const walk = STEP.map((_, i) => {
  const foot = (hip, k) => {
    const [dx, ...rest] = STEP[k % STEP.length]
    return [hip + dx, ...rest]
  }
  const wave = (i / 4) * CYCLE
  const bob = [0.7, 0.2, -0.3, 0.2][i % 4]
  return pose({
    tag: "walk",
    ms: 90,
    body: [0, 2 + bob],
    chest: [1.4, -0.4],
    head: [2, 0.6 - bob * 0.5],
    flicker: i,
    sway: -0.8 + 1.2 * Math.sin(wave / 2),
    phase: i / 8,
    pole: {
      grip: [18.4, 28.4 + bob],
      angle: 47 + 3 * Math.sin(wave / 2),
      near: -5,
      far: 6,
    },
    nearFoot: foot(13, i),
    farFoot: foot(18, i + 4),
  })
})

// Рассыпается: огонь гаснет, кости больше ничего не держит
const DIE = [
  pose({
    tag: "die",
    ms: 90,
    body: [-1, 0.4],
    chest: [-2.6, -0.4],
    head: [-1.2, -0.8],
    eyes: "flare",
    sway: 2.6,
    pole: { grip: [14, 26], angle: 122, near: -3 },
    far: { angles: [74, 130] },
    nearFoot: [9.4, 44, "flat"],
    farFoot: [21.4, 43.6, "flat"],
  }),
  pose({
    tag: "die",
    ms: 80,
    chest: [-1, 0],
    eyes: "flare",
    sway: 1.6,
    pole: { grip: [8, 26], angle: 140, near: 0 },
    far: { angles: [80, 120] },
    apart: {
      head: { by: [-3, 1], turn: -14 },
      torso: { by: [-1, 4], turn: -8 },
      hips: { by: [0, 5] },
      nearArm: { by: [-4, 3], turn: 20 },
      farArm: { by: [4, 2], turn: -24 },
      nearLeg: { by: [-1, 1], turn: 24 },
      farLeg: { by: [1, 1], turn: -26 },
      pole: { by: [-1, 3] },
    },
  }),
  pose({
    tag: "die",
    ms: 70,
    eyes: "calm",
    sway: 0,
    pole: { grip: [8, 26], angle: 160, near: 0 },
    far: { angles: [80, 120] },
    apart: {
      head: { by: [-6, 9], turn: -34 },
      torso: { by: [-1, 11], turn: -20 },
      hips: { by: [1, 10], turn: 8 },
      nearArm: { by: [-7, 12], turn: 52 },
      farArm: { by: [8, 11], turn: -60 },
      nearLeg: { by: [-3, 2], turn: 58 },
      farLeg: { by: [3, 2], turn: -60 },
      pole: { by: [0, 11] },
    },
  }),
  pose({
    tag: "die",
    ms: 70,
    eyes: "calm",
    pole: { grip: [8, 26], angle: 174, near: 0 },
    far: { angles: [80, 120] },
    apart: {
      head: { by: [-8, 20], turn: -58 },
      torso: { by: [0, 18], turn: -38 },
      hips: { by: [2, 13], turn: 14 },
      nearArm: { by: [-8, 18], turn: 74 },
      farArm: { by: [11, 17], turn: -84 },
      nearLeg: { by: [-4, 2], turn: 80 },
      farLeg: { by: [4, 2], turn: -82 },
      pole: { by: [2, 17] },
    },
  }),
  // Груда костей: глаза дотлевают и гаснут
  pose({ tag: "die", ms: 420, pile: "embers" }),
  pose({ tag: "die", ms: 100, pile: "cold" }),
]

const POSES = [
  ...idle,
  ...walk,
  // Замах: клинок уходит за спину, огонь в глазницах вспыхивает. Последний кадр держится до удара
  pose({
    tag: "windup",
    ms: 90,
    body: [0, 0.8],
    chest: [-0.6, 0],
    eyes: "flare",
    sway: -0.6,
    pole: { grip: [15, 24], angle: 100, near: -4, far: 6 },
    nearFoot: [10.4, 44, "flat"],
    farFoot: [21, 44, "flat"],
  }),
  pose({
    tag: "windup",
    ms: 100,
    body: [-0.6, 1.2],
    chest: [-1.6, 0],
    head: [1, 0.4],
    eyes: "flare",
    sway: -1.2,
    pole: { grip: [9.6, 21], angle: 148, near: 2, far: -8 },
    nearFoot: [9.6, 44, "flat"],
    farFoot: [21.6, 44, "flat"],
  }),
  pose({
    tag: "windup",
    ms: 100,
    body: [-1, 1.6],
    chest: [-2.2, 0.2],
    head: [1, 0.6],
    eyes: "flare",
    sway: -1.6,
    pole: { grip: [7.6, 21.4], angle: 162, near: 2, far: -8 },
    nearFoot: [9.2, 44, "flat"],
    farFoot: [21.6, 44, "flat"],
  }),
  // Удар: широкий, на высоте шеи. Клинок останавливается выше пригнувшегося героя
  pose({
    tag: "strike",
    ms: 40,
    body: [0.6, 1.2],
    chest: [1, 0],
    head: [1.4, 0.4],
    eyes: "flare",
    sway: 1.6,
    pole: { grip: [20, 18], angle: 42, near: -6, far: 7 },
    trail: { radius: 40, sweep: 110, width: 9, squash: 0.5 },
    nearFoot: [9, 43.4, "push"],
    farFoot: [22.6, 44, "flat"],
  }),
  pose({
    tag: "strike",
    ms: 60,
    body: [1.6, 1.4],
    chest: [2.4, 0.4],
    head: [1, 0.8],
    eyes: "flare",
    sway: 2.4,
    pole: { grip: [26, 22], angle: 12, near: -8, far: 7 },
    trail: { radius: 46, sweep: 150, width: 20, squash: 0.34 },
    nearFoot: [8.8, 43.4, "push"],
    farFoot: [23.8, 44, "flat"],
  }),
  pose({
    tag: "strike",
    ms: 70,
    body: [1.6, 1.4],
    chest: [2.6, 0.4],
    head: [1, 0.8],
    eyes: "flare",
    sway: 1.6,
    pole: { grip: [26.4, 22.4], angle: 9, near: -8, far: 7 },
    trail: { radius: 46, sweep: 100, width: 14, squash: 0.34, fade: 1 },
    nearFoot: [8.8, 43.4, "push"],
    farFoot: [23.8, 44, "flat"],
  }),
  pose({
    tag: "strike",
    ms: 140,
    body: [1.4, 1.4],
    chest: [2, 0.4],
    head: [1.4, 0.8],
    sway: 0,
    pole: { grip: [24.6, 25], angle: 4, near: -7, far: 7 },
    nearFoot: [8.8, 43.4, "push"],
    farFoot: [23.6, 44, "flat"],
  }),
  pose({
    tag: "strike",
    ms: 120,
    body: [0.6, 1.2],
    chest: [1.2, 0],
    sway: -0.6,
    pole: { grip: [20.4, 27.4], angle: 30, near: -6, far: 5 },
    nearFoot: [10, 44, "flat"],
    farFoot: [22, 44, "flat"],
  }),
  // Попадание: кости тряхнуло, нагината дёрнулась
  pose({
    tag: "hurt",
    ms: 90,
    body: [-0.8, 0.6],
    chest: [-2.2, 0],
    head: [-1, 0],
    eyes: "shut",
    sway: 2.4,
    pole: { grip: [15, 27], angle: 112, near: -3 },
    far: { angles: [62, 118] },
    nearFoot: [9.4, 44, "flat"],
    farFoot: [21.4, 43.6, "flat"],
  }),
  pose({
    tag: "hurt",
    ms: 120,
    body: [-0.6, 1.4],
    chest: [0, 0.8],
    head: [1.6, 1.4],
    sway: -0.8,
    pole: { grip: [17, 28], angle: 70, near: -5 },
    far: { angles: [30, 84] },
    nearFoot: [9, 44, "flat"],
    farFoot: [21, 44, "flat"],
  }),
  ...DIE,
]

// ---------- сборка ----------

function drawPose(p) {
  if (p.pile) return composite(pileParts(p.pile))
  const chest = add(p.body, p.chest)
  const head = add(chest, p.head)
  const nearLeg = legParts("near", add(HIP.near, p.body), p.nearFoot)
  const farLeg = legParts("far", add(HIP.far, p.body), p.farFoot)
  const pole = drawNaginata(p.pole.grip, p.pole.angle)
  const arm = (side) => {
    const from = add(SHOULDER[side], chest)
    const held = p.pole[side]
    const { angles } = p[side] ?? {}
    const hand =
      held === undefined
        ? bone(bone(from, angles[0], ARM.upper), angles[1], ARM.fore)
        : pole.at(held)
    const elbow = joint(from, hand, ARM.upper, ARM.fore, -1)
    return { parts: armParts(side, from, elbow, hand), hand }
  }
  const near = arm("near")
  const far = arm("far")
  const trail =
    p.trail &&
    bladeTrail(
      new Layer({ edge: null }),
      pole.tip,
      p.pole.angle,
      p.trail,
      TRAIL,
    )
  // Сзади вперёд: часть тела и её слои
  const parts = [
    ["trail", trail ? [trail] : []],
    ["farArm", [...far.parts, sodePart("far", add(SHOULDER.far, chest))]],
    ["farLeg", farLeg.parts],
    ["nearLeg", nearLeg.parts],
    ["hips", [clothPart(p.body, [nearLeg.knee, farLeg.knee], p)]],
    ["torso", [ribsPart(chest), cuirassPart(chest)]],
    ["hips", [tassetsPart(p.body, p.sway)]],
    [
      "head",
      [helmetPart(head), skullPart(head), eyesPart(head, p.eyes, p.flicker)],
    ],
    ["pole", [pole.shaft, pole.blade]],
    ["farArm", [fistPart("far", far.hand)]],
    ["nearArm", [...near.parts, fistPart("near", near.hand)]],
    ["torso", [sodePart("near", add(SHOULDER.near, chest))]],
  ]
  return composite(
    parts.flatMap(([name, layers]) =>
      p.apart?.[name]
        ? layers.map((layer) => moved(layer, PIVOTS[name], p.apart[name]))
        : layers,
    ),
  )
}

/** Вокруг чего поворачивается часть, когда скелет рассыпается: её середина */
const PIVOTS = {
  head: [16, 11],
  torso: [15, 26],
  hips: [15.5, 34],
  nearArm: [9, 28],
  farArm: [24, 27],
  nearLeg: [11, 44],
  farLeg: [20, 44],
  pole: [8, 26],
}
/** Слой, сдвинутый на by и повёрнутый вокруг pivot на turn градусов (+ — вперёд). Ниже земли не падает */
function moved(layer, pivot, { by, turn = 0 }) {
  const a = (turn * Math.PI) / 180
  const [cos, sin] = [Math.cos(a), Math.sin(a)]
  const out = new Layer({ edge: layer.edge, floor: GROUND })
  for (let y = -OY; y < FH - OY; y++)
    for (let x = -OX; x < FW - OX; x++) {
      const [dx, dy] = [x - pivot[0] - by[0], y - pivot[1] - by[1]]
      const color = layer.get(
        pivot[0] + dx * cos + dy * sin,
        pivot[1] - dx * sin + dy * cos,
      )
      if (color) out.set(x, y, color)
    }
  return out
}

// ---------- груда костей ----------

// Череп в шлеме, рёбра, кости ног и нагината на земле. Рисунок свой, по пикселям, части —
// сзади вперёд; at — левый верхний угол
const PILE = [
  {
    at: [2, 38],
    edge: EDGE.bone,
    rows: [
      "......cdde......",
      "....cddkkdde....",
      "...bckkddkkdd...",
      "..bcddkkddkkde..",
      ".abkkddkkddkdd..",
      ".abccdkkcddkcdd.",
      "abbkkccdkkcdkcd.",
      "aabbkkbcckkbckcc",
    ],
  },
  {
    at: [14, 40],
    edge: EDGE.armor,
    rows: [
      "..122233..",
      ".0yYyYy33.",
      ".112222333",
      "0yYyYyYy33",
      "0112222233",
      "00yYyYyY22",
    ],
  },
  {
    at: [20, 42],
    edge: EDGE.bone,
    rows: [
      ".........cd.",
      ".cd....bcdde",
      "bccdddddccd.",
      "abbcccccbb..",
      ".ab.........",
    ],
  },
  {
    at: [-8, 43],
    edge: EDGE.bone,
    rows: ["cd.......cd.", "dccddddddccd", "bbbccccccbbc", "ab.......ab."],
  },
]
/** Голова скатилась набок */
const PILE_HEAD = { by: [-9, 25], turn: -72 }
const pileParts = (state) => {
  const pole = drawNaginata([10, 45], 180)
  const head = [helmetPart, skullPart].map((part) => part([0, 0]))
  if (state === "embers") head.push(eyesPart([0, 0], "calm"))
  return [
    pole.shaft,
    pole.blade,
    ...PILE.map(({ at, edge, rows }) =>
      drawRows(new Layer({ edge, floor: GROUND }), rows, ...at, COLORS),
    ),
    ...head.map((layer) => moved(layer, PIVOTS.head, PILE_HEAD)),
  ]
}

/** Лист кадров и JSON в формате экспорта Aseprite */
export function buildSkeleton() {
  const rows = Math.ceil(POSES.length / COLUMNS)
  const img = new Img(FW * COLUMNS, FH * rows)
  const clipped = []
  POSES.forEach((p, i) => {
    const name = `${p.tag} (кадр ${i})`
    let drawn
    try {
      drawn = drawPose(p)
    } catch (error) {
      throw new Error(`skeleton: ${name}: ${error.message}`, { cause: error })
    }
    if (drawn.clipped) clipped.push(name)
    const [x0, y0] = [(i % COLUMNS) * FW, Math.floor(i / COLUMNS) * FH]
    for (const [key, color] of drawn.frame)
      img.set(x0 + (key % FW), y0 + Math.floor(key / FW), color)
  })
  if (clipped.length)
    throw new Error(
      `skeleton: детали выходят за кадр ${FW}×${FH}: ${clipped.join(", ")}`,
    )
  return { img, json: asepriteJson(POSES, FW, FH, "skeleton.png", COLUMNS) }
}
