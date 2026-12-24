// Герой: панда-ронин — матёрый зверь, а не игрушка. Небольшая голова утоплена в покатые
// плечи, тяжёлые лапы с когтями. Соломенная шляпа-каса, кимоно спущено с правого плеча,
// верёвочный пояс, светлые хакама, зелёный световой меч.
// Кадры 80×48, фигура по центру, смотрит вправо.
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
  ribbon,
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
  near: ["#141217", "#1f1c22", "#322d35", "#524b56", "#827985"],
  far: ["#0f0e12", "#17151a", "#221f26", "#353139", "#4c464f"],
}
const WHITE_FUR = ["#6d6670", "#988f97", "#c2bab8", "#e3ddd4", "#f7f3eb"]
const KIMONO = {
  near: ["#171b2d", "#222843", "#313a5a", "#465279", "#6a7aa6"],
  far: ["#121526", "#1a1f34", "#252c46", "#323b5b", "#465279"],
}
const HAKAMA = {
  near: ["#4b4854", "#686570", "#8a8792", "#aba8b0", "#cfccd1"],
  far: ["#383641", "#4a4752", "#5f5c68", "#767380", "#8f8c97"],
}
const WRAP = ["#5f564b", "#857a6d", "#aea28e", "#d0c5ae", "#e8dfca"]
const STRAW = ["#4b321f", "#6d4a2a", "#94693b", "#b98d52", "#dcb87e"]
const SCARF = ["#573f20", "#7d5d2d", "#a57f3e", "#c69f56", "#e2c47f"]
const CORD = ["#43382b", "#675842", "#8f7e60", "#b5a380", "#d6c7a5"]
const CLAW = { near: "#efe6cf", far: "#b3a88e" }

/** Контур подкрашен под материал: одинаковые чёрные обводки резали бы фигуру на куски */
const EDGE = {
  fur: "#0e0d11",
  whiteFur: "#242028",
  straw: "#25170e",
  kimono: "#0d0f1c",
  hakama: "#24222c",
  scarf: "#33240f",
  cord: "#2b2012",
}

/** Световой клинок: сердцевина, края и полупрозрачное свечение вокруг */
export const SABER = { core: "#effff2", edge: "#5ef06e", glow: "#4fe06480" }

/** Буквы рисунка → тона материала, от тени к свету: tones("abcde", FUR.near) */
const tones = (letters, material) =>
  Object.fromEntries([...letters].map((c, i) => [c, material[i]]))

// ---------- голова ----------

// Голова 16×11 в три четверти, развёрнута по ходу движения; верх закрывают поля шляпы.
// Верхний край пятен опускается к носу, как сведённые брови, внутренний угол глаза ниже
// внешнего — взгляд злой. Пятна сплошные: в масштабе игры панду узнают по ним, поэтому шрам
// почти в тон пятна. Между дальним пятном и носом — строка белого меха, иначе они сливаются
const FACE = [
  "....000000000...",
  "...00000000000..",
  "..1KKK111111KK..",
  ".12KKqK1221KKK2.",
  "12SKKKeK23KeKK3.",
  "12KSKKK23334443.",
  "12KKSK23334nnnn4",
  "012KKs233344nn44",
  "012222233mmmmmm3",
  ".011222m1f11223.",
  "..00111111122...",
]
/** Глаза закрыты: герой моргает */
const SHUT_FACE = FACE.map((row) =>
  row.replaceAll("q", "K").replaceAll("e", "l"),
)
/** Оскал от удара: глаза зажмурены, пасть раскрыта, видны клыки */
const SNARL_FACE = [
  ...SHUT_FACE.slice(0, 8),
  "0122222333333333",
  ".01122fmmmfm333.",
  "..0011mmmmmm33..",
  "....001f11f2....",
]
const FACE_COLORS = {
  ...tones("01234", WHITE_FUR),
  K: FUR.near[1], // пятна вокруг глаз
  q: "#c9a24a", // внешний угол глаза, в тени
  e: "#fff3c4", // внутренний, на свету
  l: "#6a5a4a", // сомкнутые веки
  S: "#6b4745", // шрам на чёрном мехе
  s: "#b08a84", // и на белом
  n: "#131015", // нос
  m: "#3a2c33", // рот
  f: "#fffdf2", // клык
}
const headPart = ([x, y], face) =>
  drawRows(new Layer({ edge: EDGE.whiteFur }), face, 9 + x, 12 + y, FACE_COLORS)

// Уши торчат сквозь прорези в шляпе: видное из-под полей ухо читалось как пучок волос
const farEarPart = ([x, y]) =>
  ball(new Layer({ edge: EDGE.fur }), [23.2 + x, 9.2 + y], 1.9, FUR.far)
const nearEarPart = ([x, y]) =>
  ball(new Layer({ edge: EDGE.fur }), [11.8 + x, 9.4 + y], 2.3, FUR.near, {
    bias: -0.1,
  })
/** Край прорези закрывает низ ближнего уха: ухо выходит из соломы, а не лежит на ней */
const earSlitPart = ([x, y]) =>
  drawRows(
    new Layer({ edge: null }),
    ["1111222", ".22223."],
    8 + x,
    11 + y,
    tones("01234", STRAW),
  )

// Шляпа-каса: соломенный конус с вогнутым скатом. Смотрим чуть сверху, поэтому край полей —
// дуга, а не прямая черта. Поля у́же плеч: рядом с ними голова кажется меньше, а корпус
// тяжелее. tilt — наклон вперёд в градусах, вокруг середины полей
const HAT = { x: 17.6, y: 6.9, radius: 10.4, height: 4.7, squash: 0.1 }
const HAT_SEAMS = [0.45, 0.85, 1.3, 1.75, 2.2, 2.65]
/** Соломинки, торчащие из-под края полей по бокам: над глазами они бы пестрили */
const HAT_STRAWS = [0.34, 0.66, 2.36, 2.7]
function hatPart([x, y], tilt) {
  const layer = new Layer({ edge: EDGE.straw })
  const a = (tilt * Math.PI) / 180
  // точка на передней половине конуса: t — от верхушки (0) к полям (1), p — угол вокруг оси
  const at = (t, p) => {
    const r = HAT.radius * (0.8 * t + 0.2 * t ** 3) + 0.8
    const dx = r * Math.cos(p)
    const dy = HAT.height * (t - 1) + HAT.squash * r * Math.sin(p)
    return [
      HAT.x + x + dx * Math.cos(a) - dy * Math.sin(a),
      HAT.y + y + HAT.height + dx * Math.sin(a) + dy * Math.cos(a),
    ]
  }
  const tone = (p) => {
    const light = 0.2 * Math.cos(p) + 0.25 * Math.sin(p)
    return light > 0.3 ? 3 : light > 0.1 ? 2 : light > -0.1 ? 1 : 0
  }
  for (let t = 0; t <= 1; t += 0.02)
    for (let p = 0; p <= Math.PI; p += 0.02)
      layer.set(...at(t, p), STRAW[tone(p)])
  for (const p of HAT_SEAMS)
    for (let t = 0.2; t < 0.93; t += 0.02)
      layer.set(...at(t, p), STRAW[Math.max(0, tone(p) - 1)])
  // край полей ловит свет; рисуется последним, чтобы швы его не разрывали
  for (let p = 0; p <= Math.PI; p += 0.02)
    layer.set(...at(1, p), STRAW[tone(p) + 1])
  for (const p of HAT_STRAWS) {
    const [strawX, strawY] = at(1, p)
    layer.set(strawX, strawY + 1, STRAW[Math.max(0, tone(p) - 1)])
  }
  return layer
}

// ---------- корпус ----------

// Торс 26×16 по пикселям, левый верхний угол — в точке TORSO_AT. Слева чёрные плечо и бок,
// в середине белая грудь, справа кимоно: оно спущено с ближнего плеча, и светлая кромка
// запаха (E) идёт наискось от дальнего плеча к ближнему бедру
const TORSO = [
  ".......bbccccccccc........",
  ".....bbccdd111111111E.....",
  "....bbccddd1111111111EDD..",
  "...abbbccdd11222222211EDD.",
  "..aabbbcc1122333332333EAD.",
  "..aabbbc11233444432344ECD.",
  ".aaabbbc1233444443234EBCD.",
  ".aaabbb1123333443233EBCCDD",
  ".aaabbb112233332222EBCCCDE",
  ".aaabbb00111122211EBBCCCDE",
  "..aabbb0011222222EABBCBCDD",
  "..aabbb00122233EABBCCCBCDC",
  "..aaabbb0122EEABBCCCCCBCDC",
  "...aaabb001EABBBCCCCCCBCB.",
  "...aaabb01EABBBCCCCCCCBB..",
  "....aabb0EAABBBBCCCCCBBB..",
]
const TORSO_AT = [3, 18]
const TORSO_COLORS = {
  ...tones("abcde", FUR.near),
  ...tones("01234", WHITE_FUR),
  ...tones("ABCDE", KIMONO.near),
}
/** Верх торса сдвигается с грудью, низ — с тазом: так корпус наклоняется, а не скользит */
function torsoPart(chest, hips) {
  const layer = new Layer({ edge: EDGE.fur })
  TORSO.forEach((row, j) => {
    const [dx, dy] = mix(chest, hips, j / (TORSO.length - 1))
    drawRows(layer, [row], TORSO_AT[0] + dx, TORSO_AT[1] + j + dy, TORSO_COLORS)
  })
  return layer
}

// Шарф петлёй вокруг шеи: складки провисают дугами. Шея утоплена в плечи, поэтому видны
// только края петли у затылка и под подбородком
const SCARF_ROWS = [
  [9, 24],
  [8, 25],
  [9, 25],
  [12, 25],
  [15, 23],
]
function scarfPart([dx, dy]) {
  const layer = new Layer({ edge: EDGE.scarf })
  SCARF_ROWS.forEach(([from, to], row) => {
    for (let x = from; x <= to; x++) {
      const sag = Math.round(2 * (1 - ((x - 18) / 8) ** 2))
      const level = toneLevel(((x - 17) / 8.6) * 0.9, (row - 1.2) / 4.4)
      const fold = (row - sag + 9) % 3 === 0 ? 1 : 0
      layer.set(x + dx, 18 + row + dy, SCARF[Math.max(0, level - fold)])
    }
  })
  return layer
}

/** Конец шарфа за спиной; tail — параметры ленты, см. ribbon в figure.mjs */
const scarfTailPart = (chest, tail) =>
  ribbon(
    new Layer({ edge: EDGE.scarf }),
    add([9.6, 18.4], chest),
    tail,
    [0.85, 1.25],
    SCARF,
  )

/** Верёвочный пояс огибает живот, поэтому посередине провисает. Пряди косые, как у каната */
const STRAND = [0, 4, 3, 2]
function beltPart([dx, dy]) {
  const layer = new Layer({ edge: EDGE.cord })
  for (let x = 7; x <= 27; x++) {
    const u = (x - 17.2) / 10.6
    const y = 31 + Math.round(1.6 * (1 - u * u))
    for (let row = 0; row < 3; row++) {
      const shade = (u > 0 && u < 0.8 ? 0 : 1) + (row === 2 ? 1 : 0)
      const level = Math.max(0, STRAND[(x + row) % STRAND.length] - shade)
      layer.set(x + dx, y + row + dy, CORD[level])
    }
  }
  return layer
}

// ---------- ноги ----------

const LEG = { thigh: 5.4, shin: 5.2 }
// Лапа с когтями: rows — рисунок, x и y — его угол относительно щиколотки.
// 1…4 — тона чёрного меха, W — когти
const PAWS = {
  flat: { x: -3, y: 0, rows: ["..1233..", ".1223343", "1122W3W3W"] },
  // касание пяткой, носок поднят
  heel: { x: -3, y: -1, rows: ["..12.3W", ".12234W", "112233.", ".112..."] },
  // толчок носком, пятка в воздухе
  push: {
    x: -3,
    y: -2,
    rows: ["..12...", ".1123..", "..1223.", "...1234", "....W.W"],
  },
  // стопа висит носком вниз
  hang: { x: -2, y: -1, rows: [".12.", "122.", "1223", ".123", ".W.W"] },
  // голень отброшена назад, подошва смотрит вверх
  back: { x: -4, y: -2, rows: ["...12", "W1122", ".1223", "W122."] },
}
/**
 * Нога: штанина хакама собрана под коленом, ниже — голень в чёрном меху. Лапа поверх штанины,
 * иначе ткань закрывает когти. hip — бедренный сустав, foot — [x, y] щиколотки и положение лапы
 */
function legParts(side, hip, [x, y, step]) {
  const ankle = [x, y]
  const knee = joint(hip, ankle, LEG.thigh, LEG.shin, 1)
  const shin = limb(
    new Layer({ edge: EDGE.fur }),
    [mix(knee, ankle, 0.3), ankle],
    [2.7, 2.3],
    FUR[side],
  )
  const cloth = limb(
    new Layer({ edge: EDGE.hakama }),
    [hip, knee, mix(knee, ankle, 0.2)],
    [4.7, 3.9, 3.7],
    HAKAMA[side],
    { cutEnd: true },
  )
  // складки от пояса к колену
  for (const [top, bottom] of [
    [-1.6, -2],
    [1.6, 0.9],
  ])
    cloth.pixelLine(
      hip[0] + top,
      hip[1],
      knee[0] + bottom,
      knee[1] + 1,
      HAKAMA[side][1],
    )
  const { rows, ...corner } = PAWS[step]
  const paw = drawRows(
    new Layer({ edge: EDGE.fur }),
    rows,
    Math.round(x) + corner.x,
    Math.round(y) + corner.y,
    { ...tones("01234", FUR[side]), W: CLAW[side] },
  )
  return [shin, cloth, paw]
}

// ---------- руки и меч ----------

const ARM = { upper: 8.2, fore: 9 }
// Дальняя рука на картинке короче: она дальше от зрителя, а при хвате двумя руками ещё и
// вытянута в его сторону
const FAR_ARM = { free: 0.9, grip: 0.62 }
/** Обмотка предплечья: витков, начало и конец — в долях от локтя до кулака */
const WRAPPING = { turns: 5, from: 0.06, to: 0.86 }
// Кулак, 0 — щели между пальцами. Оба кулака ближнего, светлого меха: в тёмном второй пропадает
const FIST = [".334.", "23443", "10303", "10202", ".111."]
const FIST_COLORS = tones("01234", FUR.near)
/**
 * Рука: upper — плечо, forearm — предплечье, fist — кулак. Ближняя голая, на дальней рукав
 * кимоно до локтя. Предплечья в светлых обмотках: по ним видно, где какая рука.
 * claws — выпустить когти: для свободной руки
 */
function armParts(side, shoulder, elbow, hand, claws) {
  const upper = new Layer({ edge: side === "near" ? EDGE.fur : EDGE.kimono })
  if (side === "near") {
    limb(upper, [mix(shoulder, elbow, 0.3), elbow], [3.9, 3.5], FUR.near, {
      bias: 0.16,
    })
    // дельта клином сходит к середине плеча: без неё голая рука похожа на рукав футболки
    limb(upper, [shoulder, mix(shoulder, elbow, 0.45)], [4.8, 2.6], FUR.near, {
      bias: 0.2,
    })
  } else {
    limb(
      upper,
      [shoulder, mix(shoulder, elbow, 0.85)],
      [4.1, 3.4],
      KIMONO.far,
      { bias: 0.1, cutEnd: true },
    )
  }

  const forearm = new Layer({ edge: EDGE.fur })
  const { turns, from, to } = WRAPPING
  for (let i = 0; i < turns; i++) {
    const at = (k) => mix(elbow, hand, from + ((to - from) * k) / turns)
    const radius = (k) => 3.2 - (0.8 * k) / turns
    limb(forearm, [at(i), at(i + 1)], [radius(i), radius(i + 1)], WRAP, {
      // светлые витки чередуются с тёмными, на дальней руке всё темнее
      bias: (side === "far" ? -0.2 : 0) - (i % 2 ? 0.3 : 0),
      cutStart: i > 0,
      cutEnd: true,
    })
  }

  const [x, y] = hand.map(Math.round)
  const fist = drawRows(
    new Layer({ edge: EDGE.fur }),
    FIST,
    x - 2,
    y - 2,
    FIST_COLORS,
  )
  if (claws) {
    const length = Math.hypot(hand[0] - elbow[0], hand[1] - elbow[1])
    const [dx, dy] = [
      (hand[0] - elbow[0]) / length,
      (hand[1] - elbow[1]) / length,
    ]
    for (const k of [-1.6, 0.2, 2])
      fist.set(x + dx * 3 - dy * k, y + dy * 3 + dx * k, CLAW.near)
  }
  return { upper, forearm, fist }
}

// Точки вдоль меча, px от верхнего кулака: навершие, нижний кулак при хвате двумя руками,
// кулак одной руки, эмиттер, кончик клинка. Клинок длиной с руку, как у настоящего меча.
// Рукоять длинная: между двумя большими кулаками должен быть виден металл
const SWORD = {
  pommel: -9.6,
  lower: -7.4,
  single: -2.8,
  emitter: 2.8,
  tip: 21.8,
}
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
const HIP = { near: [12, 35.5], far: [21.4, 35.5] }
const SHOULDER = { near: [9, 23.9], far: [24, 24.2] }
const TURN = {
  hip: { near: 1.4, far: -2.7 },
  shoulder: { near: 2, far: -1.4 },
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
 *   hand               кулак с мечом, если меч в одной ближней руке; локоть сгибается сам
 *   raised             меч за плечом: локоть этой руки смотрит вниз, а не назад
 *   far                свободная дальняя рука: углы плеча и предплечья от вертикали вниз,
 *                      + вперёд
 *   claws              видны ли когти свободной руки
 *   nearFoot, farFoot  щиколотка [x, y] и положение лапы из PAWS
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
  claws: true,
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
    grip: [29, 29.4 + late],
    nearFoot: [7.6, 44, "flat"],
    farFoot: [24.4, 44, "flat"],
    tail: {
      angle: 212 + 4 * Math.sin((i / IDLE_FRAMES) * CYCLE),
      wave: (i / IDLE_FRAMES) * 2 * CYCLE,
      amp: 1.5,
      length: 11.7,
    },
  })
})

// Бег: стопа относительно бедра по кадрам, вторая нога — со сдвигом на полцикла.
// На земле стопа уходит назад на 7 px за кадр: герой за 45 мс при 156 px/с сдвигается
// ровно на столько же, и опорная стопа не скользит (RUN_ANIMATION_SPEED в Player.ts)
const STRIDE = [
  [7, 43, "heel"], // касание
  [0, 44, "flat"], // опора
  [-7, 42, "push"], // толчок
  [-9.5, 39, "hang"], // полёт
  [-7.2, 37.2, "back"], // пятка подтянута к бедру
  [-1, 38, "hang"], // вынос
  [5.4, 39.4, "flat"], // колено впереди
  [8, 41, "heel"], // стопа идёт к земле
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
    chest: [2.7, 0],
    head: [1, 0],
    tilt: 5 + [0, 1, 0, -2][i % 4],
    // меч отведён назад, кулак с ним качается, как маятник из двух звеньев
    saber: 166 + 3 * Math.sin((i / 4) * CYCLE),
    hand: bone(
      bone([15.5, 27.8 + bob], -38 - 9 * swing, 6.9),
      -22 - 10 * swing,
      7.5,
    ),
    far: [4 + 44 * swing, 70 + 42 * swing],
    claws: swing > -0.5, // за бедром виден только кулак, когти торчали бы светлыми крошками
    nearFoot: step(12.8, i),
    farFoot: step(17.3, i + STRIDE.length / 2),
    tail: {
      angle: 172 + 5 * Math.sin((i / STRIDE.length) * CYCLE),
      wave: (i / 4) * CYCLE,
      amp: 1.6,
      length: 12.6,
    },
  })
})

const POSES = [
  ...idle,
  ...run,
  // Прыжок: меч идёт вверх вместе с толчком ног и остаётся над плечом до приземления.
  // Первый кадр — только для прыжка с места: меч впереди, в двух руках, и поднимается перед
  // лицом. На бегу меч уже за спиной, и игра начинает со второго кадра (jump в Player.ts)
  pose({
    tag: "jump",
    ms: 50,
    turn: 0.4,
    body: [0, -1],
    chest: [1, 0],
    head: [0.5, 0],
    tilt: 1,
    saber: 86,
    grip: [28.6, 24.3],
    nearFoot: [9, 43.4, "push"],
    farFoot: [23.6, 42.4, "flat"],
    tail: { angle: 222, wave: 0.4, amp: 1, length: 11.7 },
  }),
  // толчок ближней ногой, меч уходит за плечо, дальняя рука взмахивает вперёд
  pose({
    tag: "jump",
    ms: 50,
    turn: 0.6,
    body: [0, -1],
    chest: [1.5, 0],
    head: [0.5, 0],
    tilt: 5,
    saber: 116,
    hand: [2.3, 27.6],
    raised: true,
    far: [62, 118],
    nearFoot: [8.8, 43, "push"],
    farFoot: [24, 41, "flat"],
    tail: { angle: 215, wave: 0, amp: 1, length: 11.7 },
  }),
  // колени поджаты; кадр держится до верхней точки
  pose({
    tag: "jump",
    ms: 100,
    turn: 0.6,
    body: [0, -1],
    chest: [1, 0],
    hat: [0, 1],
    saber: 138,
    hand: [4.8, 19.5],
    raised: true,
    far: [50, 100],
    nearFoot: [8.8, 41.5, "hang"],
    farFoot: [22.3, 41, "push"],
    tail: { angle: 245, wave: 1, amp: 1, length: 11.7 },
  }),
  // Падение: меч по-прежнему над плечом, дальняя рука впереди для равновесия, передняя нога
  // тянется к земле. Встречный воздух приподнимает шляпу и конец шарфа
  pose({
    tag: "fall",
    ms: 90,
    turn: 0.6,
    chest: [0.5, 0],
    tilt: 1,
    saber: 133,
    hand: [3.36, 21.9],
    raised: true,
    far: [44, 104],
    nearFoot: [9.7, 42.4, "hang"],
    farFoot: [21.4, 42.8, "push"],
    tail: { angle: 170, wave: 0, amp: 1.1, length: 11.7 },
  }),
  pose({
    tag: "fall",
    ms: 100,
    turn: 0.6,
    chest: [0.5, 0],
    hat: [0, -1],
    tilt: -1,
    saber: 128,
    hand: [2.8, 23],
    raised: true,
    far: [48, 122],
    nearFoot: [8.4, 42, "hang"],
    farFoot: [22.7, 43.6, "flat"],
    tail: { angle: 135, wave: 1, amp: 1.1, length: 11.7 },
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
    face: SNARL_FACE,
    saber: 15,
    hand: [21.4, 32.7],
    far: [70, 145],
    nearFoot: [8, 44, "flat"],
    farFoot: [25.8, 41.5, "heel"],
    tail: { angle: 200, wave: 0, amp: 1, length: 8 },
  }),
  pose({
    tag: "hurt",
    ms: 100,
    body: [0, 2],
    chest: [-1, 0],
    head: [-1, 1],
    tilt: -4,
    face: SNARL_FACE,
    saber: -14,
    hand: [21.7, 39.2],
    far: [30, 88],
    nearFoot: [7, 44, "flat"],
    farFoot: [25, 44, "flat"],
    tail: { angle: 235, wave: 0.6, amp: 1, length: 10.8 },
  }),
]

// ---------- сборка ----------

/** Плечо подаётся за рукой, если она не достаёт до меча, — не дальше чем на 2,4 px */
function lean(shoulder, hand) {
  const distance = Math.hypot(hand[0] - shoulder[0], hand[1] - shoulder[1])
  const lack = Math.max(0, distance - ARM.upper - ARM.fore)
  return mix(shoulder, hand, Math.min(lack, 2.4) / distance)
}

/** Расставляет руки и меч: рука с мечом — от кулака к плечу, свободная — от плеча к кулаку */
function armsAndSword(p, chest) {
  const shoulder = (side) =>
    add(SHOULDER[side], [TURN.shoulder[side] * p.turn, 0], chest)
  const saber = p.grip
    ? sword(p.grip, 0, p.saber)
    : sword(p.hand, SWORD.single, p.saber)

  const hand = p.grip ? saber.lower : p.hand
  const near = lean(shoulder("near"), hand)
  const elbow = joint(near, hand, ARM.upper, ARM.fore, p.raised ? 1 : -1)

  const far = shoulder("far")
  const k = p.grip ? FAR_ARM.grip : FAR_ARM.free
  const farElbow = p.grip
    ? joint(far, p.grip, ARM.upper * k, ARM.fore * k, -1)
    : bone(far, p.far[0], ARM.upper * k)
  const farHand = p.grip ?? bone(farElbow, p.far[1], ARM.fore * k)
  return {
    saber,
    near: armParts("near", near, elbow, hand, false),
    far: armParts("far", far, farElbow, farHand, !p.grip && p.claws),
  }
}

function drawPose(p) {
  const chest = add(p.body, p.chest)
  const head = add(chest, p.head)
  const hat = add(head, p.hat)
  const hip = (side) => add(HIP[side], [TURN.hip[side] * p.turn, 0], p.body)
  const { saber, near, far } = armsAndSword(p, chest)
  const twoHanded = Boolean(p.grip)
  // Сзади вперёд. Свободная дальняя рука — за корпусом, при хвате двумя руками — перед ним.
  // Голова поверх ближнего плеча: морду ничто не закрывает, а щёки лежат на загривке.
  // Рукоять между кулаками, клинок поверх всего
  const { frame, clipped } = composite([
    scarfTailPart(chest, p.tail),
    ...(twoHanded ? [] : [far.forearm, far.fist]),
    ...legParts("far", hip("far"), p.farFoot),
    ...(twoHanded ? [] : [far.upper]),
    torsoPart(chest, p.body),
    ...legParts("near", hip("near"), p.nearFoot),
    beltPart(p.body),
    ...(twoHanded ? [far.upper] : []),
    near.upper,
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
