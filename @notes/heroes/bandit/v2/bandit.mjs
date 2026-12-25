// Разбойник: противник, который кидает кинжалы. Плащ с капюшоном закрывает голову,
// из темноты капюшона горят только глаза. Кадры 80×48, фигура по центру, смотрит вправо.
//
// Устроен как герой (hero.mjs): корпус в три четверти, правые рука и нога — ближние, на
// картинке слева, левые — дальние, темнее. Скелет с постоянной длиной костей и тени по
// объёму — из figure.mjs
import {
  add,
  bone,
  drawRows,
  joint,
  limb,
  mix,
  ribbon,
  toneLevel,
} from "./figure.mjs"
import { Img, asepriteJson, frameLayers } from "./lib.mjs"
import { RED, ROPE, STEEL } from "./palette.mjs"

export const FRAME = { width: 80, height: 48 }
const FW = FRAME.width
const FH = FRAME.height

// Координаты частей — для фигуры шириной 32 px, в кадре 80 она сдвинута на OX.
// Запас по бокам — под лежащее тело: оно почти вдвое длиннее, чем фигура широка
const OX = (FW - 32) / 2

const { Layer, composite } = frameLayers(FW, FH, OX)

// ---------- цвета ----------

// Материалы: пять тонов от глубокой тени до кромки на свету, far — дальняя от зрителя сторона
const CLOAK = {
  near: ["#18151c", "#25212b", "#38323f", "#534a5b", "#7a6f82"],
  far: ["#121015", "#1b181f", "#28242e", "#38323f", "#534a5b"],
}
const SCARF = ["#4a1015", RED.dark, RED.base, RED.light, "#ec7c5e"]
/** Обмотки на руках и ногах: светлее плаща, иначе кисти и стопы в нём тонут */
const WRAP = {
  near: ["#2b2324", "#463b3a", "#6a5b52", "#8d7b69", "#ad9b82"],
  far: ["#1f1a1b", "#332b2b", "#4c423d", "#6a5b52", "#8d7b69"],
}
const SANDAL = { near: "#5b3f2c", far: "#3d2b20" }

/** Контур подкрашен под материал, как у героя */
const EDGE = {
  cloak: "#0e0c11",
  scarf: "#2a090c",
  wrap: "#151112",
  steel: "#121116",
}

/** Проём капюшона: n — темнота, N — её край. Перед броском наливается красным */
const DARK = {
  calm: { n: "#09070a", N: "#1b151d" },
  flare: { n: "#240a0c", N: "#4a1515" },
}
/** Глаза-угли: c — раскалённая сердцевина, h — край, g — тлеют под веками */
const EMBER = { c: "#ffe3c8", h: "#ff5a36", g: RED.base }

// ---------- голова ----------

// Капюшон 15×16: острый конец свисает назад, стрельчатый проём сдвинут по ходу взгляда,
// край ткани вокруг него светится. Круглый проём посередине читался как шлем с дырой
const HOOD = [
  ".122...........",
  "012233.........",
  ".0122333.......",
  "..112223333....",
  "..1122222334...",
  ".112222222334..",
  ".1122222233N34.",
  "011222223NnnN4.",
  "01122223Nnnnnn4",
  "0112223Nnnnnnn4",
  "0011223nnnnnnn3",
  ".011223nnnnnnn3",
  ".0011223nnnnn3.",
  "..01112223nnn3.",
  "...011122233...",
  "....01112222...",
]
const HOOD_AT = [7, 2]
const hoodPart = ([x, y], eyes) =>
  drawRows(
    new Layer({ edge: EDGE.cloak }),
    HOOD,
    HOOD_AT[0] + x,
    HOOD_AT[1] + y,
    { ...CLOAK.near, ...(eyes === "flare" ? DARK.flare : DARK.calm) },
  )

// Глаза хмурые: внутренние концы ниже. flare — вспышка перед броском, shut — моргает.
// Без контура: горят прямо из темноты
const EYES = {
  calm: [".......", ".h....h", "..c..c."],
  flare: [".h....h", ".hh..hh", "..cc.cc"],
  shut: [".......", ".......", ".gg..gg"],
}
const eyesPart = ([x, y], eyes) =>
  drawRows(
    new Layer({ edge: null }),
    EYES[eyes],
    HOOD_AT[0] + 7 + x,
    HOOD_AT[1] + 8 + y,
    EMBER,
  )

// Шарф петлёй вокруг шеи, ниже проёма капюшона: из-под капюшона видны только глаза
const SCARF_ROWS = [
  [11, 20],
  [10, 21],
  [11, 21],
  [13, 20],
]
function scarfPart([dx, dy]) {
  const layer = new Layer({ edge: EDGE.scarf })
  SCARF_ROWS.forEach(([from, to], row) => {
    for (let x = from; x <= to; x++) {
      const level = toneLevel(((x - 15.5) / 6) * 0.9, (row - 1.2) / 3)
      const fold = (row + Math.round((x - from) / 4)) % 3 === 0 ? 1 : 0
      layer.set(x + dx, 18 + row + dy, SCARF[Math.max(0, level - fold)])
    }
  })
  return layer
}
/** Конец шарфа за спиной; tail — параметры ленты, см. ribbon в figure.mjs */
const scarfTailPart = (chest, tail) =>
  ribbon(
    new Layer({ edge: EDGE.scarf }),
    add([10.5, 20], chest),
    tail,
    [0.7, 1.05],
    SCARF,
  )

// ---------- плащ ----------

// Рваный край: [доля ширины, на сколько px свисает ткань]. Лохмотья крупные: мелкие зубцы
// вместе с контуром рябят
const RAGS = {
  none: [
    [0, 0],
    [1, 0],
  ],
  cape: [
    [0, 0.4],
    [0.16, 3],
    [0.33, 0.4],
    [0.5, 3.6],
    [0.68, 0.6],
    [0.88, 3],
    [1, 2.2],
  ],
  skirt: [
    [0, 0.5],
    [0.08, 2.6],
    [0.19, 0],
    [0.33, 3],
    [0.44, 0.6],
    [0.56, 2.2],
    [0.66, 0],
    [0.8, 3.2],
    [0.9, 0.4],
    [1, 1.6],
  ],
}
const RAG_MAX = 4
function ragAt(rags, u) {
  const i = Math.max(
    1,
    rags.findIndex(([at]) => at >= u),
  )
  const [[u0, v0], [u1, v1]] = [rags[i - 1], rags[i]]
  return v0 + ((v1 - v0) * (u - u0)) / (u1 - u0)
}

/**
 * Свисающая ткань от строки top до bottom и ниже — рваный край rags. edges(t) — левый и правый
 * край на доле высоты t. folds — сколько складок, phase — их сдвиг, depth — глубина (книзу
 * растёт); up — насколько верх ткани повёрнут к небу: на плечах он светлее
 */
function drape(
  { top, bottom, edges, folds, phase = 0, depth, up = 0, rags },
  tones,
) {
  const layer = new Layer({ edge: EDGE.cloak })
  for (let y = top; y <= bottom + RAG_MAX; y++) {
    const t = Math.min(1, (y - top) / (bottom - top))
    const [from, to] = edges(t).map(Math.round)
    for (let x = from; x <= to; x++) {
      const u = (x - from) / (to - from)
      if (y > bottom + ragAt(rags, u)) continue
      const fold = Math.sin((u * folds + phase) * Math.PI * 2) * depth * t
      const nx = Math.max(-0.97, Math.min(0.97, (u * 2 - 1) * 0.86 + fold))
      const ny = -up * (1 - t) * Math.sqrt(1 - nx * nx)
      const level = toneLevel(nx, ny)
      // луна справа за спиной: правая кромка ткани светится
      const rim = u > 0.93 ? 4 : u > 0.85 ? 3 : 0
      layer.set(x, y, tones[Math.max(rim, level)])
    }
  }
  return layer
}

/** Плащ от плеч до пояса. Он в тени накидки, поэтому темнее: иначе её край читается как зигзаг на груди */
const torsoPart = (chest, hips) =>
  drape(
    {
      top: 21,
      bottom: 31,
      edges: (t) => {
        const [dx] = mix(chest, hips, t)
        return [8.5 + 1.8 * t + dx, 22.5 - 1.2 * t + dx]
      },
      folds: 2,
      phase: 0.1,
      depth: 0.25,
      up: 0.3,
      rags: RAGS.none,
    },
    CLOAK.far,
  )

/** Полы плаща от пояса до голени: лежат на ногах, поэтому края идут за коленями */
function skirtPart(hips, knees, { sway, phase }) {
  const xs = knees.map(([x]) => x)
  const waist = [10.3 + hips[0], 21.3 + hips[0]]
  const hem = [Math.min(...xs) - 4.2, Math.max(...xs) + 4]
  return drape(
    {
      top: 31 + hips[1],
      bottom: 40,
      edges: (t) =>
        waist.map((x, i) => x + (hem[i] - x) * t ** 0.8 + sway * t * t),
      folds: 3,
      phase,
      depth: 0.55,
      rags: RAGS.skirt,
    },
    CLOAK.near,
  )
}

/** Накидка на плечах: делит тёмную фигуру на капюшон, плечи и плащ */
const capePart = ([dx, dy], { sway, phase }) =>
  drape(
    {
      top: 20 + dy,
      bottom: 24 + dy,
      edges: (t) => {
        const spread = t ** 0.55
        const drift = dx + sway * t * 0.5
        return [11.5 - 4.8 * spread + drift, 20 + 4 * spread + drift]
      },
      folds: 3,
      phase: phase + 0.1,
      depth: 0.55,
      up: 0.7,
      rags: RAGS.cape,
    },
    CLOAK.near,
  )

/** Верёвочный пояс, узел и свисающий конец у ближнего бока */
function beltPart([dx, dy], sway) {
  const layer = new Layer({ edge: EDGE.cloak })
  for (let x = 10; x <= 21; x++) {
    const u = (x - 15.8) / 6
    const y = 30 + Math.round(1.3 * (1 - u * u))
    layer.set(x + dx, y + dy, x % 3 ? ROPE.base : ROPE.shade)
  }
  return layer
    .set(12 + dx, 32 + dy, ROPE.base)
    .set(13 + dx, 32 + dy, ROPE.shade)
    .set(12 + dx + sway * 0.4, 33 + dy, ROPE.shade)
    .set(12 + dx + sway * 0.7, 34 + dy, ROPE.base)
}

// ---------- ноги ----------

const LEG = { thigh: 6, shin: 5.8 }
// Стопа в сандалии: x и y — угол рисунка относительно щиколотки, 1…3 — тона обмоток,
// F — подошва и ремешок
const FEET = {
  flat: { x: -2, y: 0, rows: [".122.", "11F23.", "FFFFFF"] },
  // толчок носком, пятка в воздухе
  push: { x: -2, y: -1, rows: ["F12..", "F112.", ".F123", "..FFF"] },
}
/** Нога: штанина почти вся под плащом, голень в обмотках. foot — [x, y] щиколотки и положение стопы */
function legParts(side, hip, [x, y, step]) {
  const ankle = [x, y]
  const knee = joint(hip, ankle, LEG.thigh, LEG.shin, 1)
  const trousers = limb(
    new Layer({ edge: EDGE.cloak }),
    [hip, knee],
    [2.9, 2.5],
    CLOAK.far,
  )
  const shin = limb(
    new Layer({ edge: EDGE.wrap }),
    [mix(knee, ankle, 0.1), ankle],
    [2.1, 1.7],
    WRAP[side],
  )
  const foot = FEET[step]
  drawRows(shin, foot.rows, Math.round(x) + foot.x, Math.round(y) + foot.y, {
    ...WRAP[side],
    F: SANDAL[side],
  })
  return { knee, parts: [trousers, shin] }
}

// ---------- руки и кинжал ----------

const ARM = { upper: 6.8, fore: 7.2 }
const PALM = {
  fist: [".23", "123", "112"],
  open: [".22.", "1233", "112."],
}
/** Рука: просторный рукав почти до запястья, ниже — обмотки и кисть */
function armParts(side, shoulder, elbow, hand, open) {
  const forearm = limb(
    new Layer({ edge: EDGE.wrap }),
    [mix(elbow, hand, 0.4), hand],
    [1.6, 1.4],
    WRAP[side],
  )
  drawRows(
    forearm,
    open ? PALM.open : PALM.fist,
    Math.round(hand[0]) - 1,
    Math.round(hand[1]) - 1,
    WRAP[side],
  )
  const sleeve = limb(
    new Layer({ edge: EDGE.cloak }),
    [shoulder, elbow, mix(elbow, hand, 0.62)],
    [2.7, 2.4, 2.5],
    CLOAK[side],
    { cutEnd: true, bias: 0.12 },
  )
  return [forearm, sleeve]
}

// Кинжал-кунай вдоль оси, px от кулака: кольцо, рукоять в красной обмотке, клинок.
// half — полуширина клинка
const KUNAI = { ring: -4.4, grip: -3.2, blade: 1.7, tip: 9.2, half: 1.35 }
/** hand — кулак, angle — куда смотрит клинок, градусы: 0 — вперёд, 90 — вверх */
function drawKunai(layer, hand, angle) {
  const a = (angle * Math.PI) / 180
  const dir = [Math.cos(a), -Math.sin(a)]
  // поперёк клинка, в сторону луны (справа сверху)
  const flip = dir[1] * 0.5 + dir[0] * 0.62 > 0 ? 1 : -1
  const side = [dir[1] * flip, -dir[0] * flip]
  const reach = Math.ceil(KUNAI.tip) + 1
  const [cx, cy] = hand.map(Math.round)
  for (let y = cy - reach; y <= cy + reach; y++) {
    for (let x = cx - reach; x <= cx + reach; x++) {
      const [px, py] = [x - hand[0], y - hand[1]]
      const k = px * dir[0] + py * dir[1]
      const j = px * side[0] + py * side[1]
      if (k >= KUNAI.blade && k <= KUNAI.tip) {
        const t = (k - KUNAI.blade) / (KUNAI.tip - KUNAI.blade)
        const half = Math.max(0.5, KUNAI.half * (1 - t ** 2.2))
        if (Math.abs(j) <= half)
          layer.set(x, y, j > -0.4 ? STEEL.light : STEEL.base)
      } else if (k > KUNAI.grip && k < KUNAI.blade && Math.abs(j) <= 0.6)
        layer.set(x, y, Math.floor(k) % 2 ? RED.dark : RED.base)
      else if (Math.abs(Math.hypot(k - KUNAI.ring, j) - 1) <= 0.45)
        layer.set(x, y, STEEL.dark)
    }
  }
  return layer
}

// ---------- позы ----------

// Суставы в стойке
const HIP = { near: [12.8, 33], far: [18.8, 33] }
const SHOULDER = { near: [10.6, 23], far: [20.6, 22.6] }

/*
 * Поля позы:
 *   tag, ms            анимация и длительность кадра
 *   body, chest, head  сдвиг таза от стойки, груди от таза, головы от груди: [x, y]
 *   eyes               calm, flare или shut, см. EYES
 *   sway, phase        куда отнесло полы и накидку, px, и сдвиг складок
 *   near, far          рука: либо hand — где кулак, локоть согнётся сам; либо angles — углы
 *                      плеча и предплечья от вертикали вниз, + вперёд. shoulder — сдвиг плеча
 *                      от стойки, когда корпус разворачивается; open — ладонь раскрыта.
 *                      Ближняя рука с angles поднята и рисуется поверх накидки
 *   dagger             направление клинка в ближней руке, градусы; нет — рука пустая
 *   nearFoot, farFoot  щиколотка [x, y] и положение стопы из FEET
 *   tail               конец шарфа, см. ribbon в figure.mjs
 */
const pose = (fields) => ({
  body: [0, 0],
  chest: [0, 0],
  head: [1, 0],
  eyes: "calm",
  sway: 0,
  phase: 0,
  nearFoot: [10.8, 44, "flat"],
  farFoot: [20.2, 44, "flat"],
  ...fields,
})

// Стойка: кинжал у пояса остриём вперёд, дальний кулак перед собой. Дышит, полы плаща и
// шарф колышутся, раз за цикл моргает
const IDLE_FRAMES = 8
const idle = Array.from({ length: IDLE_FRAMES }, (_, i) => {
  const wave = (i / IDLE_FRAMES) * Math.PI * 2
  const inhale = i >= 2 && i < 6 ? -1 : 0
  const blink = i === 6
  return pose({
    tag: "idle",
    ms: blink ? 120 : 170,
    chest: [0, inhale],
    eyes: blink ? "shut" : "calm",
    sway: 0.8 * Math.sin(wave),
    phase: 0.08 * Math.sin(wave),
    near: { hand: [14, 34] },
    dagger: -18,
    far: { hand: [27.6, 28.6 + inhale] },
    tail: { angle: 200 + 5 * Math.sin(wave), wave, amp: 1.4, length: 10 },
  })
})

const HURT = [
  // Удар: голову и плечи откинуло, руки вскинуты, глаза зажмурены
  pose({
    tag: "hurt",
    ms: 90,
    body: [-0.8, 0.3],
    chest: [-2.4, 0],
    head: [-1.4, 0.6],
    eyes: "shut",
    sway: 2.2,
    near: { angles: [36, 100], open: true },
    far: { angles: [70, 128], open: true },
    nearFoot: [9, 44, "flat"],
    farFoot: [21, 43.6, "flat"],
    tail: { angle: 150, wave: 0, amp: 1.6, length: 10 },
  }),
  // Согнулся, держится за грудь
  pose({
    tag: "hurt",
    ms: 120,
    body: [-0.6, 1],
    chest: [0.4, 0.8],
    head: [1.4, 1.4],
    eyes: "calm",
    sway: -0.8,
    near: { hand: [18.6, 28.6] },
    far: { hand: [22, 31] },
    nearFoot: [8.6, 44, "flat"],
    farFoot: [21, 44, "flat"],
    tail: { angle: 212, wave: 1, amp: 1.2, length: 10 },
  }),
]
const DIE = [
  // Откинуло назад, руки взлетели
  pose({
    tag: "die",
    ms: 80,
    body: [-0.8, 0.3],
    chest: [-2.6, 0],
    head: [-1.6, 0.4],
    eyes: "flare",
    sway: 2.6,
    near: { angles: [50, 130], open: true },
    far: { angles: [84, 150], open: true },
    nearFoot: [9, 44, "flat"],
    farFoot: [21, 43.6, "flat"],
    tail: { angle: 140, wave: 0, amp: 1.6, length: 10 },
  }),
  // Падает на спину: вся фигура поворачивается вокруг пяток
  pose({
    tag: "die",
    ms: 70,
    tilt: 30,
    slide: [1, 0],
    chest: [-1.6, 0],
    head: [-0.6, 0.4],
    eyes: "shut",
    sway: 2.6,
    near: { angles: [80, 140], open: true },
    far: { angles: [100, 160], open: true },
    tail: { angle: 120, wave: 1, amp: 1.6, length: 10 },
  }),
  pose({
    tag: "die",
    ms: 60,
    tilt: 62,
    slide: [4, -3],
    chest: [-0.8, 0],
    head: [0, 0.4],
    eyes: "shut",
    sway: 1.6,
    near: { angles: [100, 150], open: true },
    far: { angles: [116, 170], open: true },
    tail: { angle: 100, wave: 2, amp: 1.6, length: 10 },
  }),
  // Ударился о землю, руку ещё подбросило
  pose({
    tag: "die",
    ms: 80,
    tilt: 88,
    slide: [6, -9],
    flat: 0.76,
    eyes: "shut",
    near: { angles: [120, 150], open: true },
    far: { angles: [60, 120], open: true },
    tail: { angle: 100, wave: 2, amp: 1.6, length: 10 },
  }),
  // Лежит: глаза дотлевают и гаснут
  pose({ tag: "die", ms: 420, lying: true, embers: true }),
  pose({ tag: "die", ms: 100, lying: true }),
]

const POSES = [
  ...idle,
  // Замах: рука с кинжалом уходит за спину и вверх, дальняя целится в героя, глаза вспыхивают.
  // Последний кадр держится до броска: клинок виден отдельно от фигуры, это подсказка игроку
  pose({
    tag: "windup",
    ms: 70,
    body: [-0.5, 0],
    chest: [-0.5, 0],
    eyes: "flare",
    sway: -0.5,
    near: { shoulder: [-0.6, 0], angles: [-58, -140] },
    dagger: 125,
    far: { angles: [38, 70] },
    tail: { angle: 215, wave: 0, amp: 1, length: 10 },
  }),
  pose({
    tag: "windup",
    ms: 100,
    body: [-0.5, 0.5],
    chest: [-1.5, 0],
    head: [0.5, 0],
    eyes: "flare",
    sway: -1,
    near: { shoulder: [-0.8, -0.6], angles: [-112, -178] },
    dagger: 108,
    far: { angles: [62, 96], open: true },
    farFoot: [21.5, 44, "flat"],
    tail: { angle: 230, wave: 0.5, amp: 1, length: 10 },
  }),
  // Бросок: выпад, корпус разворачивается за рукой, кинжал уже летит. Затем рука идёт вниз
  // и к поясу за следующим кинжалом
  pose({
    tag: "throw",
    ms: 110,
    body: [1, 0.8],
    chest: [2, 0.4],
    head: [0.6, 0.6],
    eyes: "flare",
    sway: -2.4,
    near: { shoulder: [4, 0], angles: [98, 92], open: true },
    far: { shoulder: [-4, 0.5], angles: [-52, 10] },
    nearFoot: [7.4, 43.4, "push"],
    farFoot: [23.2, 44, "flat"],
    tail: { angle: 176, wave: 0, amp: 1.2, length: 11 },
  }),
  pose({
    tag: "throw",
    ms: 100,
    body: [1, 0.8],
    chest: [2, 0.4],
    head: [0.6, 0.6],
    sway: -1.2,
    near: { shoulder: [3.4, 0], angles: [48, 30] },
    far: { shoulder: [-4, 0.5], angles: [-40, 18] },
    nearFoot: [7.4, 43.4, "push"],
    farFoot: [23.2, 44, "flat"],
    tail: { angle: 190, wave: 1, amp: 1.2, length: 11 },
  }),
  pose({
    tag: "throw",
    ms: 90,
    body: [0.4, 0.4],
    chest: [0.8, 0],
    sway: 0.8,
    near: { shoulder: [1, 0], hand: [15.6, 31.6] },
    far: { hand: [27.6, 29] },
    tail: { angle: 205, wave: 2, amp: 1.2, length: 10 },
  }),
  ...HURT,
  ...DIE,
]

// ---------- сборка ----------

/** Кисть и части руки по полю позы near или far */
function armOf(side, p, chest) {
  const { shoulder = [0, 0], hand, angles, open } = p[side]
  const from = add(SHOULDER[side], shoulder, chest)
  const elbow = hand
    ? joint(from, hand, ARM.upper, ARM.fore, -1)
    : bone(from, angles[0], ARM.upper)
  const to = hand ?? bone(elbow, angles[1], ARM.fore)
  return { hand: to, parts: armParts(side, from, elbow, to, open) }
}

function drawPose(p) {
  if (p.lying) return composite(lyingParts(p.embers))
  const chest = add(p.body, p.chest)
  const head = add(chest, p.head)
  const nearLeg = legParts("near", add(HIP.near, p.body), p.nearFoot)
  const farLeg = legParts("far", add(HIP.far, p.body), p.farFoot)
  const near = armOf("near", p, chest)
  // кинжал под кистью: кулак сжимает рукоять
  const nearArm = [
    ...(p.dagger === undefined
      ? []
      : [drawKunai(new Layer({ edge: EDGE.steel }), near.hand, p.dagger)]),
    ...near.parts,
  ]
  const raised = Boolean(p.near.angles)
  // Сзади вперёд. Опущенная ближняя рука выходит из-под накидки, поднятая — поверх неё
  const parts = [
    scarfTailPart(chest, p.tail),
    ...armOf("far", p, chest).parts,
    ...farLeg.parts,
    ...nearLeg.parts,
    skirtPart(p.body, [nearLeg.knee, farLeg.knee], p),
    torsoPart(chest, p.body),
    beltPart(p.body, p.sway),
    ...(raised ? [] : nearArm),
    capePart(chest, p),
    hoodPart(head, p.eyes),
    scarfPart(chest),
    eyesPart(head, p.eyes),
    ...(raised ? nearArm : []),
  ]
  return composite(p.tilt ? parts.map((part) => tilted(part, p)) : parts)
}

// ---------- лежит ----------

// Тело на спине, головой назад. Из стоячей фигуры его не получить, поэтому рисунок свой,
// по пикселям, части — сзади вперёд. at — левый верхний угол
const LYING = {
  legs: {
    at: [18, 38],
    edge: EDGE.wrap,
    rows: [
      ".......ff.",
      "..ccddcff.",
      "bccddccfff",
      "bbccbb.ff.",
      "..qrrssFF.",
      "ppqrrsrFFF",
      "ppqqrrqFFF",
      ".pppqq.FF.",
    ],
  },
  cloak: {
    at: [-4, 36],
    edge: EDGE.cloak,
    rows: [
      "....44443................",
      "..33344444333...44443....",
      ".2233333344432.33344433..",
      ".222233333332223333333344",
      "1222222233322222222333332",
      "11222222222212222222222..",
      "1122222222211121222222232",
      "1112222222111122221122222",
      "01111122111101112211112..",
      "0011111111000111110111111",
      ".00011110000000110001.11.",
    ],
  },
  belt: {
    at: [8, 37],
    edge: null,
    rows: ["y..", "Yy.", ".Y.", ".y.", ".Y.", ".Y.", ".yY", ".Y.", ".y."],
  },
  hood: {
    at: [-22, 36],
    edge: EDGE.cloak,
    rows: [
      ".........34443...",
      ".......334NNnN43.",
      ".....2334NnnnnnN3",
      "....22234nnnnnnn3",
      "...1222233NnnnnN3",
      "...11222223NNNN32",
      "..011222222333322",
      "..011122222222221",
      "2.00111222222211.",
      "122001111111110..",
      ".1110000000000...",
    ],
  },
  scarf: {
    at: [-7, 36],
    edge: EDGE.scarf,
    rows: [
      "..UVU...",
      ".TUUVUU.",
      ".TTUTTVU",
      "STTU.STT",
      "STTT..SS",
      "SSTT....",
      "SSTS....",
      "RSTS....",
      "RSSR....",
      ".RSR....",
    ],
  },
  arm: {
    at: [-1, 41],
    edge: EDGE.cloak,
    rows: [
      ".3443.........",
      "2333333.......",
      "122233333.....",
      ".1222223333rs.",
      "..11222222qrst",
      "....11111.pqr.",
    ],
  },
}
/** Глаза ещё тлеют в глубине капюшона */
const LYING_EMBERS = { at: [-11, 38], rows: ["g", ".g"] }
const LYING_COLORS = {
  ...Object.fromEntries(CLOAK.near.map((c, i) => [i, c])),
  ...Object.fromEntries([..."abcde"].map((c, i) => [c, CLOAK.far[i]])),
  ...Object.fromEntries([..."RSTUV"].map((c, i) => [c, SCARF[i]])),
  ...Object.fromEntries([..."pqrst"].map((c, i) => [c, WRAP.near[i]])),
  ...DARK.calm,
  Y: ROPE.base,
  y: ROPE.shade,
  F: SANDAL.near,
  f: SANDAL.far,
}
/** embers — глаза ещё не погасли */
const lyingParts = (embers) => [
  ...Object.values(LYING).map(({ at, edge, rows }) =>
    drawRows(new Layer({ edge }), rows, ...at, LYING_COLORS),
  ),
  ...(embers
    ? [
        drawRows(
          new Layer({ edge: null }),
          LYING_EMBERS.rows,
          ...LYING_EMBERS.at,
          EMBER,
        ),
      ]
    : []),
]

/** Подошвы: контур — последний ряд кадра, ниже — земля */
const GROUND = FH - 2
/**
 * Слой, повёрнутый вокруг пятки: так падает вся фигура. tilt — градусы назад, slide — куда при
 * этом съехала пятка, flat — во сколько раз фигура приплюснута к земле: лёжа она ниже, чем
 * шириной стоя
 */
function tilted(layer, { tilt, slide = [0, 0], flat = 1 }) {
  const a = (tilt * Math.PI) / 180
  const [cos, sin] = [Math.cos(a), Math.sin(a)]
  const [px, py] = [18, GROUND]
  const out = new Layer({ edge: layer.edge, soft: layer.soft })
  for (let y = 0; y <= GROUND; y++)
    for (let x = -OX; x < FW - OX; x++) {
      const dx = x - px - slide[0]
      const dy = (y - GROUND) / flat - slide[1]
      const c = layer.get(px + dx * cos - dy * sin, py + dx * sin + dy * cos)
      if (c) out.set(x, y, c)
    }
  return out
}

/** Лист кадров в одну строку и JSON в формате экспорта Aseprite */
export function buildBandit() {
  const img = new Img(FW * POSES.length, FH)
  const clipped = []
  POSES.forEach((p, i) => {
    const name = `${p.tag} (кадр ${i})`
    let drawn
    try {
      drawn = drawPose(p)
    } catch (error) {
      throw new Error(`bandit: ${name}: ${error.message}`, { cause: error })
    }
    if (drawn.clipped) clipped.push(name)
    for (const [key, color] of drawn.frame)
      img.set((key % FW) + i * FW, Math.floor(key / FW), color)
  })
  // обрезанные краем кадра кинжал или рука на глаз почти незаметны, поэтому сборка падает
  if (clipped.length)
    throw new Error(
      `bandit: детали выходят за кадр ${FW}×${FH}: ${clipped.join(", ")}`,
    )
  return { img, json: asepriteJson(POSES, FW, FH, "bandit.png") }
}

// ---------- кинжал в полёте ----------

export const DAGGER = { width: 17, height: 7 }

/**
 * Летящий кинжал остриём вправо — тот же, что в руке. Яркая сталь с тёмным контуром видна
 * и на светлом тумане, и на тёмной земле
 */
export function buildDagger() {
  const { width: w, height: h } = DAGGER
  const { Layer: Part, composite: compose } = frameLayers(w, h)
  const { frame } = compose([
    drawKunai(new Part({ edge: EDGE.steel }), [6.4, 3], 0),
  ])
  const img = new Img(w, h)
  for (const [key, color] of frame) img.set(key % w, Math.floor(key / w), color)
  return img
}
