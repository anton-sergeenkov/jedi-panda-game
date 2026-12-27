// Герой: панда-ронин в соломенной шляпе-касе, тёмном кимоно и светлых хакама,
// с зелёным световым мечом. Кадры 80×48, фигура по центру, смотрит вправо.
//
// Корпус развёрнут к зрителю в три четверти: правые рука и нога — ближние, на картинке они
// слева; левые — дальние, справа, темнее и частично за корпусом. Позы стоят на скелете
// с постоянной длиной костей (figure.mjs), поэтому в движении руки и ноги не растягиваются
import {
  add,
  ball,
  bone,
  drawRows,
  joint,
  limb,
  mix,
  toneLevel,
} from "./figure.mjs"
import { Img, asepriteJson, frameLayers } from "./lib.mjs"
import { STEEL } from "./palette.mjs"

export const FRAME = { width: 80, height: 48 }
const FW = FRAME.width
const FH = FRAME.height

// Координаты частей ниже заданы для фигуры шириной 32 px; в кадре 80 она сдвинута вправо на OX
// и стоит ровно по центру. Запас по бокам — под клинок, наклонённый вперёд или отведённый назад
const OX = (FW - 32) / 2

const { Layer, composite } = frameLayers(FW, FH, OX)

// ---------- цвета ----------

// Материалы: пять тонов от глубокой тени до кромки на свету, far — дальняя от зрителя сторона
const FUR = {
  near: ["#17151a", "#221f25", "#302c33", "#4c464f", "#716a74"],
  far: ["#121115", "#1a181d", "#25222a", "#38333c", "#4c464f"],
}
const KIMONO = {
  near: ["#1b1f33", "#272d49", "#374164", "#4c5985", "#7081b0"],
  far: ["#151829", "#1d2238", "#29304c", "#374164", "#4c5985"],
}
const HAKAMA = {
  near: ["#55525f", "#74727f", "#9795a1", "#b7b5bf", "#d8d6da"],
  far: ["#3e3c48", "#514f5b", "#686672", "#7f7d89", "#9795a1"],
}
const SANDAL = { near: "#94673f", far: "#5f3f27" }
const WRAP = ["#6f6558", "#94887a", "#b8ac97", "#d8cdb6", "#ece3cf"]
const STRAW = ["#5a371f", "#80522e", "#a97443", "#cb985b", "#e8c288"]
const SCARF = ["#6d4f29", "#95723b", "#c19851", "#dfbb74", "#f1d89d"]

/** Контур подкрашен под материал: одинаковые чёрные обводки резали бы фигуру на куски */
const EDGE = {
  fur: "#121116",
  face: "#2a242b",
  straw: "#2b190f",
  kimono: "#0f1120",
  hakama: "#2a2833",
  scarf: "#3f2c15",
}

/** Световой клинок: сердцевина, края и полупрозрачное свечение вокруг */
export const SABER = { core: "#effff2", edge: "#5ef06e", glow: "#4fe06480" }

// ---------- голова ----------

// Голова 21×11 в три четверти, развёрнута по ходу движения. Пятна-капли уходят от глаз
// вниз и наружу, дальнее обрезано краем морды; светлая морда с носом выступает за контур
// щеки на 1 px. Шрам — косой просвет в нижней части ближнего пятна, глаз он не задевает
const FACE = [
  "...001111111111111...",
  "..01122222KKK122KK1..",
  ".0122222KKKKK222KKK..",
  ".012222KKKqeK33KqeK4.",
  "012222KSKKKKK333KKK4.",
  "012233KKSKKK33333KK4.",
  "012333KKKSK3344444444",
  ".12333KKK333444nnnn44",
  ".012333333333444nn44.",
  "..0122333333344r44...",
  "...00112222222rr3....",
]
/** Глаза закрыты: герой моргает или зажмурился от удара */
const SHUT_FACE = FACE.map((row) => row.replaceAll("qe", "Kq"))
const FACE_COLORS = {
  0: "#7d7482", // белый мех в глубокой тени
  1: "#a69da5", // в тени: край щеки, полоса под полями шляпы
  2: "#cbc4c1",
  3: "#e8e3db",
  4: "#faf7f0", // на свету и на морде
  K: FUR.near[1], // пятна вокруг глаз
  q: FUR.near[3], // глаз
  e: "#fff8e4", // блик в глазу
  S: "#c4857a", // шрам
  n: "#17141a", // нос
  r: "#7a6a70", // рот
}
const headPart = ([x, y], face) =>
  drawRows(new Layer({ edge: EDGE.face }), face, 6 + x, 10 + y, FACE_COLORS)

// Уши торчат сквозь прорези в шляпе: видное из-под полей ухо читалось как пучок волос
const farEarPart = ([x, y]) =>
  ball(new Layer({ edge: EDGE.fur }), [22.6 + x, 4.3 + y], 2.4, FUR.far)
const nearEarPart = ([x, y]) =>
  ball(new Layer({ edge: EDGE.fur }), [9.4 + x, 4.6 + y], 2.9, FUR.near)
/** Край прорези закрывает низ ближнего уха: ухо выходит из соломы, а не лежит на ней */
const earSlitPart = ([x, y]) =>
  drawRows(new Layer({ edge: null }), ["11112222", ".222333."], 6 + x, 7 + y, {
    1: STRAW[1],
    2: STRAW[2],
    3: STRAW[3],
  })

// Шляпа-каса: соломенный конус с вогнутым скатом. Смотрим чуть сверху, поэтому край полей —
// дуга, а не прямая черта. tilt — наклон вперёд в градусах, вокруг середины полей
const HAT = { radius: 13.6, height: 6.6, squash: 0.1 }
const HAT_SEAMS = [0.45, 0.85, 1.3, 1.75, 2.2, 2.65]
function hatPart([x, y], tilt) {
  const layer = new Layer({ edge: EDGE.straw })
  const a = (tilt * Math.PI) / 180
  // точка на передней половине конуса: t — от верхушки (0) к полям (1), p — угол вокруг оси
  const at = (t, p) => {
    const r = HAT.radius * (0.8 * t + 0.2 * t ** 3) + 0.8
    const dx = r * Math.cos(p)
    const dy = HAT.height * (t - 1) + HAT.squash * r * Math.sin(p)
    return [
      16 + x + dx * Math.cos(a) - dy * Math.sin(a),
      1.8 + y + HAT.height + dx * Math.sin(a) + dy * Math.cos(a),
    ]
  }
  const tone = (t, p) => {
    const light = 0.2 * Math.cos(p) + 0.25 * Math.sin(p)
    const level = light > 0.3 ? 3 : light > 0.1 ? 2 : light > -0.1 ? 1 : 0
    return t > 0.97 ? level + 1 : level // край полей ловит свет
  }
  for (let t = 0; t <= 1; t += 0.02)
    for (let p = 0; p <= Math.PI; p += 0.02)
      layer.set(...at(t, p), STRAW[tone(t, p)])
  for (const p of HAT_SEAMS)
    for (let t = 0.2; t < 0.93; t += 0.02)
      layer.set(...at(t, p), STRAW[Math.max(0, tone(t, p) - 1)])
  return layer
}

// ---------- корпус ----------

// Торс по строкам 21…32, от и до по x: покатые плечи, широкая спина, живот выдаётся вперёд.
// Панда шире собственной головы — это крупный зверь
const TRUNK = [
  [11, 22],
  [8, 24],
  [6, 25],
  [6, 26],
  [5, 26],
  [5, 27],
  [5, 27],
  [5, 28],
  [5, 28],
  [5, 28],
  [6, 28],
  [6, 27],
]
/** Верх торса сдвигается с грудью, низ — с тазом: так корпус наклоняется, а не скользит */
function torsoPart(chest, hips) {
  const layer = new Layer({ edge: EDGE.kimono })
  TRUNK.forEach(([from, to], row) => {
    const [dx, dy] = mix(chest, hips, row / (TRUNK.length - 1))
    const middle = (from + to) / 2
    const half = (to - from) / 2 + 0.6
    for (let x = from; x <= to; x++) {
      const nx = ((x - middle) / half) * 0.96
      const ny = ((row - 6) / 8) * 0.8
      layer.set(x + dx, 21 + row + dy, KIMONO.near[toneLevel(nx, ny)])
    }
  })
  // запах кимоно: светлая кромка полы от шеи к поясу
  for (let k = 0; k < 7; k++) {
    const [x, y] = add([24.5 - k * 0.8, 24 + k], chest)
    layer.set(x, y, KIMONO.near[4]).set(x - 1, y, KIMONO.near[0])
  }
  return layer
}

// Шарф петлёй вокруг шеи: складки провисают дугами под подбородком
const SCARF_ROWS = [
  [8, 24],
  [8, 25],
  [9, 25],
  [11, 25],
  [13, 24],
  [16, 22],
]
function scarfPart([dx, dy]) {
  const layer = new Layer({ edge: EDGE.scarf })
  SCARF_ROWS.forEach(([from, to], row) => {
    for (let x = from; x <= to; x++) {
      const sag = Math.round(2.4 * (1 - ((x - 17.5) / 9) ** 2))
      const level = toneLevel(((x - 16.5) / 9) * 0.9, (row - 2) / 6)
      const fold = (row - sag + 9) % 3 === 0 ? 1 : 0
      layer.set(x + dx, 20 + row + dy, SCARF[Math.max(0, level - fold)])
    }
  })
  return layer
}

/**
 * Конец шарфа за спиной: лента, по которой от шеи к краю бежит волна (wave — её фаза, amp —
 * размах). angle — куда лента летит: 180 — назад, 270 — вниз. Складки светлеют и темнеют
 * вместе с волной
 */
function scarfTailPart(chest, { angle, wave, amp, length }) {
  const layer = new Layer({ edge: EDGE.scarf })
  const [x0, y0] = add([7.5, 22], chest)
  const a = (angle * Math.PI) / 180
  const dir = [Math.cos(a), -Math.sin(a)]
  const across = [-dir[1], dir[0]]
  for (let k = 0; k <= length; k += 0.25) {
    const s = k / length
    const phase = wave - s * 4.2
    const half = 0.9 + s * 0.45
    for (let j = -half; j <= half; j += 0.25) {
      if (length - k < 1.6 && Math.abs(j) < 0.4) continue // вырез на конце
      const shift = Math.sin(phase) * amp * s + j
      const fold =
        Math.cos(phase) * 0.9 - (j / half) * 0.35 * Math.sign(across[1] || 1)
      layer.set(
        x0 + dir[0] * k + across[0] * shift,
        y0 + dir[1] * k + across[1] * shift + s * s * 1.5,
        SCARF[fold > 0.7 ? 3 : fold > -0.45 ? 2 : 1],
      )
    }
  }
  return layer
}

/** Пояс хакама: огибает живот, поэтому посередине провисает */
function beltPart([dx, dy]) {
  const layer = new Layer({ edge: EDGE.hakama })
  for (let x = 6; x <= 27; x++) {
    const u = (x - 17) / 11.2
    const y = 30 + Math.round(1.6 * (1 - u * u))
    const level = u > 0.1 && u < 0.7 ? 4 : u > -0.5 ? 3 : 2
    layer
      .set(x + dx, y + dy, HAKAMA.near[level])
      .set(x + dx, y + 1 + dy, HAKAMA.near[level - 1])
  }
  return layer
}

// ---------- ноги ----------

const LEG = { thigh: 6.2, shin: 6 }
// Стопа в соломенной сандалии: rows — рисунок, x и y — его угол относительно щиколотки.
// 1…3 — тона чёрного меха, F — подошва и ремешок, f — подошва в тени
const FEET = {
  flat: { x: -2, y: 0, rows: [".1122...", "111F223.", "FFFFFFFF"] },
  // касание пяткой, носок поднят
  heel: { x: -2, y: -1, rows: [".11..3.", "111F22F", "1122FFf", "FFFf..."] },
  // толчок носком, пятка в воздухе
  push: {
    x: -2,
    y: -2,
    rows: [".112..", "F112..", ".F112.", "..F1F3", "...FFF"],
  },
  // стопа висит носком вниз
  hang: {
    x: -2,
    y: -1,
    rows: ["F112", "F112", "F1F2", ".F13", "..F."],
  },
  // голень отброшена назад, подошва смотрит вверх
  back: {
    x: -4,
    y: -2,
    rows: ["..FFF", ".F112", "F1112", "F212.", ".F..."],
  },
}
/**
 * Нога: штанина хакама собрана под коленом, ниже — голень в чёрном меху и стопа.
 * hip — бедренный сустав, foot — [x, y] щиколотки и положение стопы
 */
function legParts(side, hip, [x, y, step]) {
  const ankle = [x, y]
  const knee = joint(hip, ankle, LEG.thigh, LEG.shin, 1)
  const [, shadow, base, light] = FUR[side]
  const shin = limb(
    new Layer({ edge: EDGE.fur }),
    [mix(knee, ankle, 0.3), ankle],
    [2, 1.7],
    FUR[side],
  )
  const foot = FEET[step]
  drawRows(shin, foot.rows, Math.round(x) + foot.x, Math.round(y) + foot.y, {
    1: shadow,
    2: base,
    3: light,
    F: SANDAL[side],
    f: SANDAL.far,
  })
  const cloth = limb(
    new Layer({ edge: EDGE.hakama }),
    [hip, knee, mix(knee, ankle, 0.45)],
    [4.3, 3.7, 2.4],
    HAKAMA[side],
    { cutEnd: true },
  )
  // складки от пояса к колену
  for (const [top, bottom] of [
    [-1.5, -1.8],
    [1.5, 0.8],
  ])
    cloth.pixelLine(
      hip[0] + top,
      hip[1],
      knee[0] + bottom,
      knee[1] + 1,
      HAKAMA[side][1],
    )
  return [shin, cloth]
}

// ---------- руки и меч ----------

const ARM = { upper: 7.7, fore: 8.3 }
const FIST = {
  near: [".34.", "2344", "1233", ".11."],
  far: [".23.", "1234", "1123", ".11."],
}
/**
 * Рука: рукав подвязан выше локтя, как перед боем, ниже — чёрный мех, светлые обмотки
 * и кулак. По обмоткам видно, где какая рука. forearm и fist — отдельно от рукава:
 * у дальней руки они бывают перед корпусом, а рукав всегда за ним
 */
function armParts(side, shoulder, elbow, hand) {
  const forearm = limb(
    new Layer({ edge: EDGE.fur }),
    [mix(shoulder, elbow, 0.6), elbow, hand],
    [2, 2, 1.6],
    FUR[side],
    { bias: 0.05 },
  )
  limb(
    forearm,
    [mix(elbow, hand, 0.24), mix(elbow, hand, 0.8)],
    [2, 1.8],
    WRAP,
    { bias: side === "far" ? -0.15 : 0, cutStart: true, cutEnd: true },
  )
  const fist = drawRows(
    new Layer({ edge: EDGE.fur }),
    FIST[side],
    Math.round(hand[0]) - 2,
    Math.round(hand[1]) - 2,
    FUR.near, // оба кулака светлые: в тёмном меху дальней стороны второй пропадает
  )
  const sleeve = limb(
    new Layer({ edge: EDGE.kimono }),
    [shoulder, mix(shoulder, elbow, 0.82)],
    [3.1, 3.1],
    KIMONO[side],
    { cutEnd: true },
  )
  return { sleeve, forearm, fist }
}

// Точки вдоль меча, px от верхнего кулака: навершие, нижний кулак при хвате двумя руками,
// кулак одной руки, эмиттер, кончик клинка. Клинок длиной с руку, как у настоящего меча
const SWORD = { pommel: -8.5, lower: -5.9, single: -3, emitter: 3, tip: 24 }
/**
 * Световой меч: hand — кулак, который стоит в точке heldAt, angle — направление клинка
 * в градусах (0 — вперёд, 90 — вверх). Клинок — капсула: белая сердцевина, зелёные края
 * и свечение вместо контура
 */
function sword(hand, heldAt, angle) {
  const a = (angle * Math.PI) / 180
  const dir = [Math.cos(a), -Math.sin(a)]
  const at = (k) => [
    hand[0] + dir[0] * (k - heldAt),
    hand[1] + dir[1] * (k - heldAt),
  ]
  const hilt = new Layer({ edge: EDGE.fur })
  for (let k = SWORD.pommel; k < SWORD.emitter; k += 0.5) {
    const rib = k < -1 && Math.floor(k) % 2 !== 0
    hilt.set(
      ...at(k),
      k <= SWORD.pommel + 0.5 ? STEEL.dark : rib ? STEEL.base : STEEL.light,
    )
  }
  const emitter = at(SWORD.emitter)
  hilt.set(...emitter, STEEL.dark)
  hilt.set(emitter[0] - dir[1], emitter[1] + dir[0], STEEL.dark) // шире рукояти

  const blade = new Layer({ edge: SABER.glow, soft: true })
  const root = at(SWORD.emitter + 0.6)
  const tip = at(SWORD.tip)
  for (
    let y = Math.floor(Math.min(root[1], tip[1])) - 2;
    y <= Math.max(root[1], tip[1]) + 2;
    y++
  ) {
    for (
      let x = Math.floor(Math.min(root[0], tip[0])) - 2;
      x <= Math.max(root[0], tip[0]) + 2;
      x++
    ) {
      const d = distanceTo([root, tip], x, y)
      if (d <= 0.55) blade.set(x, y, SABER.core)
      else if (d <= 1.3) blade.set(x, y, SABER.edge)
    }
  }
  return { hilt, blade, axis: [root, tip], lower: at(SWORD.lower) }
}

/** Расстояние от точки до отрезка */
function distanceTo([a, b], x, y) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const k = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)
  const [cx, cy] = mix(a, b, Math.min(1, Math.max(0, k)))
  return Math.hypot(x - cx, y - cy)
}

const channels = (hex) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const SABER_LIGHT = [70, 235, 95]
/** Отсвет клинка на том, что рядом: ближе — ярче, светлые вещи отражают больше тёмных */
function lit(color, distance) {
  const power =
    distance < 3 ? 0.42 : distance < 4.6 ? 0.26 : distance < 6.6 ? 0.12 : 0
  if (!power) return color
  const mixed = channels(color).map((v, i) =>
    Math.min(
      255,
      v + (SABER_LIGHT[i] - v * 0.55) * power * (0.12 + (v / 255) * 0.88),
    ),
  )
  return `#${mixed.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`
}

// ---------- позы ----------

// Суставы в стойке. turn (0…1) разворачивает корпус боком: ближние и дальние сходятся
const HIP = { near: [12, 33.5], far: [21.5, 33.5] }
const SHOULDER = { near: [12, 24.6], far: [22, 24] }
const TURN = {
  hip: { near: 1.5, far: -3 },
  shoulder: { near: 1.5, far: -1.5 },
}

/*
 * Поля позы:
 *   tag, ms            анимация и длительность кадра
 *   turn               0 — стойка в три четверти, 1 — почти боком
 *   body               сдвиг таза [x, y] от стойки
 *   chest, head, hat   сдвиг груди от таза, головы от груди, шляпы от головы
 *   tilt               наклон шляпы вперёд, градусы
 *   face               таблица морды
 *   saber              направление клинка, градусы: 0 — вперёд, 90 — вверх
 *   grip               верхний кулак при хвате двумя руками; локти сгибаются сами
 *   near, far          рука, если меч в одной ближней руке: углы плеча и предплечья от
 *                      вертикали вниз, + вперёд
 *   nearFoot, farFoot  щиколотка [x, y] и положение стопы из FEET
 *   tail               конец шарфа, см. scarfTailPart
 */
const pose = (fields) => ({
  turn: 0,
  body: [0, 0],
  chest: [0, 0],
  head: [0, 0],
  hat: [0, 0],
  tilt: 3,
  face: FACE,
  ...fields,
})
const CYCLE = Math.PI * 2

// Стойка: меч обеими руками перед животом, клинок наклонён вперёд на 52° от вертикали.
// Дыхание: на вдохе грудь выше на 1 px, голова и меч запаздывают на кадр. Стопы стоят
const IDLE_FRAMES = 12
const idle = Array.from({ length: IDLE_FRAMES }, (_, i) => {
  const inhale = i >= 3 && i < 9 ? -1 : 0
  const late = i >= 4 && i < 10 ? -1 : 0
  const blink = i === 8
  return pose({
    tag: "idle",
    ms: blink ? 130 : 200,
    chest: [0, inhale],
    head: [0, late - inhale],
    face: blink ? SHUT_FACE : FACE,
    saber: 38,
    grip: [30, 27 + late],
    nearFoot: [8.5, 44, "flat"],
    farFoot: [24, 44, "flat"],
    tail: {
      angle: 212 + 4 * Math.sin((i / IDLE_FRAMES) * CYCLE),
      wave: (i / IDLE_FRAMES) * 2 * CYCLE,
      amp: 1.6,
      length: 13,
    },
  })
})

// Бег: стопа относительно бедра по кадрам, вторая нога — со сдвигом на полцикла.
// На земле стопа уходит назад на 8 px за кадр: герой за 45 мс при 178 px/с сдвигается
// ровно на столько же, и опорная стопа не скользит (RUN_ANIMATION_SPEED в Player.ts)
const STRIDE = [
  [8, 43, "heel"], // касание
  [0, 44, "flat"], // опора
  [-8, 42, "push"], // толчок
  [-10.5, 38, "hang"], // полёт
  [-8, 36, "back"], // пятка подтянута к бедру
  [-1, 37, "hang"], // вынос
  [6, 38.5, "flat"], // колено впереди
  [9, 40.5, "heel"], // стопа идёт к земле
]
const run = STRIDE.map((_, i) => {
  const step = (from, k) => {
    const [dx, y, foot] = STRIDE[k % STRIDE.length]
    return [from + dx, y, foot]
  }
  // 1 — ближняя нога впереди; руки машут навстречу ногам
  const swing = Math.cos((i / STRIDE.length) * CYCLE)
  const bob = [1, 1, 0, -1][i % 4]
  return pose({
    tag: "run",
    ms: 45,
    turn: 1,
    body: [-1, bob],
    chest: [3, 0],
    head: [1, 0],
    tilt: 5 + [0, 1, 0, -2][i % 4],
    // меч в ближней руке отведён назад
    saber: 166 + 3 * Math.sin((i / 4) * CYCLE),
    near: [-38 - 9 * swing, -22 - 10 * swing],
    far: [4 + 44 * swing, 70 + 42 * swing],
    nearFoot: step(12.5, i),
    farFoot: step(17.5, i + STRIDE.length / 2),
    tail: {
      angle: 172 + 5 * Math.sin((i / STRIDE.length) * CYCLE),
      wave: (i / 4) * CYCLE,
      amp: 1.8,
      length: 14,
    },
  })
})

const POSES = [
  ...idle,
  ...run,
  // Прыжок: толчок ближней ногой, затем колени поджаты; меч обеими руками идёт вверх
  pose({
    tag: "jump",
    ms: 80,
    turn: 0.6,
    body: [0, -1],
    chest: [1.5, 0],
    head: [0.5, 0],
    saber: 50,
    grip: [31, 26],
    nearFoot: [8, 43, "push"],
    farFoot: [25, 40.5, "flat"],
    tail: { angle: 215, wave: 0, amp: 1, length: 13 },
  }),
  pose({
    tag: "jump",
    ms: 100,
    turn: 0.6,
    body: [0, -1],
    chest: [1, 0],
    hat: [0, 1],
    saber: 62,
    grip: [30, 25],
    nearFoot: [8, 41, "hang"],
    farFoot: [23, 40.5, "push"],
    tail: { angle: 245, wave: 1, amp: 1, length: 13 },
  }),
  // Падение: меч занесён назад, дальняя рука впереди для равновесия, передняя нога тянется
  // к земле. Встречный воздух приподнимает шляпу и конец шарфа
  pose({
    tag: "fall",
    ms: 90,
    turn: 0.6,
    chest: [0.5, 0],
    tilt: 1,
    saber: 134,
    near: [-50, -96],
    far: [36, 96],
    nearFoot: [9, 42, "hang"],
    farFoot: [22, 42.5, "push"],
    tail: { angle: 170, wave: 0, amp: 1.2, length: 13 },
  }),
  pose({
    tag: "fall",
    ms: 100,
    turn: 0.6,
    chest: [0.5, 0],
    hat: [0, -1],
    tilt: -1,
    saber: 137,
    near: [-68, -138],
    far: [48, 122],
    nearFoot: [7.5, 41.5, "hang"],
    farFoot: [23.5, 43.5, "flat"],
    tail: { angle: 135, wave: 1, amp: 1.2, length: 13 },
  }),
  // Попадание: корпус откинут, шляпу сбивает назад, передняя нога отрывается от земли.
  // Потом герой оседает на согнутых ногах с опущенным мечом — в этой позе и остаётся
  // побеждённый
  pose({
    tag: "hurt",
    ms: 90,
    chest: [-3, 0],
    head: [-2, 0],
    hat: [-1, -1],
    tilt: -10,
    face: SHUT_FACE,
    saber: 15,
    near: [42, 92],
    far: [70, 145],
    nearFoot: [7, 44, "flat"],
    farFoot: [27, 41, "heel"],
    tail: { angle: 200, wave: 0, amp: 1, length: 9 },
  }),
  pose({
    tag: "hurt",
    ms: 100,
    body: [0, 2],
    chest: [-1, 0],
    head: [-1, 1],
    tilt: -4,
    face: SHUT_FACE,
    saber: -14,
    near: [32, 62],
    far: [30, 88],
    nearFoot: [6, 44, "flat"],
    farFoot: [26, 44, "flat"],
    tail: { angle: 235, wave: 0.6, amp: 1, length: 12 },
  }),
]

// ---------- сборка ----------

/** Расставляет руки и меч: при хвате двумя руками — от рукояти к плечам, иначе от плеч к мечу */
function armsAndSword(p, chest) {
  const shoulder = (side) =>
    add(SHOULDER[side], [TURN.shoulder[side] * p.turn, 0], chest)
  const near = shoulder("near")
  const far = shoulder("far")
  if (p.grip) {
    const saber = sword(p.grip, 0, p.saber)
    const bent = (from, hand) => joint(from, hand, ARM.upper, ARM.fore, -1)
    return {
      saber,
      near: armParts("near", near, bent(near, saber.lower), saber.lower),
      far: armParts("far", far, bent(far, p.grip), p.grip),
    }
  }
  const free = (side, from) => {
    const elbow = bone(from, p[side][0], ARM.upper)
    const hand = bone(elbow, p[side][1], ARM.fore)
    return { hand, parts: armParts(side, from, elbow, hand) }
  }
  const holding = free("near", near)
  return {
    saber: sword(holding.hand, SWORD.single, p.saber),
    near: holding.parts,
    far: free("far", far).parts,
  }
}

function drawPose(p) {
  const chest = add(p.body, p.chest)
  const head = add(chest, p.head)
  const hat = add(head, p.hat)
  const hip = (side) => add(HIP[side], [TURN.hip[side] * p.turn, 0], p.body)
  const { saber, near, far } = armsAndSword(p, chest)
  const twoHanded = Boolean(p.grip)
  // Сзади вперёд. Свободная дальняя рука целиком за корпусом, при хвате двумя руками её
  // предплечье и кулак — перед ним. Рукоять между кулаками, клинок поверх всего
  const { frame, clipped } = composite([
    scarfTailPart(chest, p.tail),
    ...(twoHanded ? [] : [far.forearm, far.fist]),
    ...legParts("far", hip("far"), p.farFoot),
    far.sleeve,
    torsoPart(chest, p.body),
    ...legParts("near", hip("near"), p.nearFoot),
    beltPart(p.body),
    scarfPart(chest),
    headPart(head, p.face),
    farEarPart(hat),
    hatPart(hat, p.tilt),
    nearEarPart(hat),
    earSlitPart(hat),
    ...(twoHanded ? [far.forearm] : []),
    saber.hilt,
    ...(twoHanded ? [far.fist] : []),
    near.forearm,
    near.fist,
    near.sleeve,
    saber.blade,
  ])
  return { frame, clipped, axis: saber.axis }
}

/** Лист кадров в одну строку и JSON в формате экспорта Aseprite (json-array, имена кадров "0", "1", …) */
export function buildHero() {
  const img = new Img(FW * POSES.length, FH)
  const bladeColors = new Set(Object.values(SABER))
  const clipped = []
  POSES.forEach((p, i) => {
    const name = `${p.tag} (кадр ${i})`
    let drawn
    try {
      drawn = drawPose(p)
    } catch (error) {
      throw new Error(`hero: ${name}: ${error.message}`, { cause: error })
    }
    if (drawn.clipped) clipped.push(name)
    for (const [key, color] of drawn.frame) {
      const x = key % FW
      const y = Math.floor(key / FW)
      img.set(
        x + i * FW,
        y,
        bladeColors.has(color)
          ? color
          : lit(color, distanceTo(drawn.axis, x - OX, y)),
      )
    }
  })
  // обрезанный краем кадра клинок, его свечение или шляпа на глаз почти незаметны, поэтому сборка падает
  if (clipped.length)
    throw new Error(
      `hero: детали выходят за кадр ${FW}×${FH}: ${clipped.join(", ")}`,
    )

  return { img, json: asepriteJson(POSES, FW, FH, "hero.png") }
}
