// Герой: медведь с чертами панды. Бурый мех, светлая маска с тёмными пятнами у глаз, светлые
// грудь и живот. Доспех зелёный с золотом: наплечники, наручи, щитки на голенях, под поясом
// с круглой пряжкой — юбка и полотнище. В руках зелёный световой меч.
// Облик взят с картинки @notes/references/panda/images.jpg.
// Кадры 80×48, фигура по центру, смотрит вправо.
//
// Корпус развёрнут к зрителю в три четверти: правые рука и нога — ближние, на картинке они
// слева; левые — дальние, справа, темнее и частично за корпусом. Позы стоят на скелете
// с постоянной длиной костей (figure.mjs), поэтому в движении руки и ноги не растягиваются
import { add, bone, drawRows, joint, limb, mix } from "./figure.mjs"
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
  near: ["#2a1a14", "#432c21", "#5e4030", "#7d5941", "#9c7455"],
  far: ["#1d120e", "#2f1f18", "#452f24", "#5c4132", "#755641"],
}
const CREAM = ["#8f6b55", "#ba9071", "#d9b18d", "#eed0ac", "#fbe7cb"]
const JADE = {
  near: ["#132a26", "#1f453c", "#2f6654", "#45876d", "#76b08c"],
  far: ["#0f211e", "#18352f", "#244e41", "#346653", "#4f8468"],
}
const GOLD = {
  near: ["#4a301b", "#74512d", "#a67d45", "#d0a864", "#f2d99a"],
  far: ["#352314", "#553b22", "#7b5c35", "#9d7e4b", "#bfa069"],
}
const CORD = ["#3a1411", "#642019", "#8f3226", "#b64e38", "#d9775a"]
/** Завитки на зелёном */
const ORNAMENT = { near: "#93bb8c", far: "#4f8468" }
const CLAW = "#1b1312"

/** Контур подкрашен под материал: одинаковые чёрные обводки резали бы фигуру на куски */
const EDGE = {
  fur: "#160d0a",
  jade: "#0b1715",
  gold: "#23160b",
  cord: "#1f0b09",
}

/** Световой клинок: сердцевина, края и полупрозрачное свечение вокруг */
export const SABER = { core: "#effff2", edge: "#5ef06e", glow: "#4fe06480" }

/** Буквы рисунка → тона материала, от тени к свету: tones("abcde", FUR.near) */
const tones = (letters, material) =>
  Object.fromEntries([...letters].map((c, i) => [c, material[i]]))

/** Буквы доспеха: A–E — зелёный, 0–4 — золото, l — завиток */
const armor = (side) => ({
  ...tones("ABCDE", JADE[side]),
  ...tones("01234", GOLD[side]),
  l: ORNAMENT[side],
})

// ---------- голова ----------

// Голова 18×17 в три четверти, развёрнута по ходу движения. Медведя в ней узнают по круглым
// ушам на широкой макушке, толстым щекам и короткой высокой морде, панду — по тёмным пятнам
// вокруг глаз. Пятна опускаются к носу, как сведённые брови, и закрывают глаза с трёх сторон:
// вплотную к светлой маске глаз в 1 px пропадает. Край маски рваный
const FACE = [
  "...ccc.....ccc....",
  "..cdedccccccdec...",
  "..cedccdddddccc...",
  ".ccdcdd22333cc....",
  ".bcccd12333333....",
  ".bcc1KKK2333KKK...",
  "bbcc1KKKKK33KKKK..",
  "bbcc12KKKgK3KgK...",
  "bbcd112KKK344143..",
  "abccd11122344nNnn.",
  "abccd1122344nnnn4.",
  "abbcc21123444nn444",
  ".abbc2211233334333",
  ".abbcc2211mmmmmm4.",
  "..abbc3221b33333..",
  "...abb3322........",
  "....ab33322.......",
]
const FACE_AT = [8, 7]
const SHUT_FACE = FACE.map((row) => row.replaceAll("g", "l"))
/** От удара жмурится и скалит клыки */
const SNARL_FACE = [
  ...SHUT_FACE.slice(0, 12),
  ".abbc2211wmmmwm33.",
  ".abbcc221mrrrrrrm.",
  "..abbc322mwmmmwm..",
  ...SHUT_FACE.slice(15),
]
// Борода — клин от угла рта к острому концу. Над ней светлая губа, вокруг светлые шея и грудь:
// без них борода похожа на тень под мордой или на открытую пасть
const BEARD = ["bcbbcb", ".bcbcb", "..bcb.", "..bcb.", "...b.."]
const BEARD_AT = [10, 15]
const FACE_COLORS = {
  ...tones("abcde", FUR.near),
  ...tones("01234", CREAM),
  K: "#1f1412", // пятна вокруг глаз
  g: "#d9f5d6", // глаза
  l: "#6a4a3c", // сомкнутые веки
  n: "#140e0e", // нос
  N: "#574641", // блик на носу
  m: "#3f221c", // рот
  r: "#7a2c28", // пасть
  w: "#fff6e4", // клыки
}
/** Голова с бородой; sway — насколько конец бороды отстаёт от головы, px: − назад, + вперёд */
function headPart([dx, dy], face, sway) {
  const [x, y] = add(FACE_AT, [dx, dy])
  const layer = new Layer({ edge: EDGE.fur })
  drawRows(layer, face, x, y, FACE_COLORS)
  BEARD.forEach((row, j) => {
    const bend = Math.round((sway * j) / (BEARD.length - 1))
    drawRows(
      layer,
      [row],
      x + BEARD_AT[0] + bend,
      y + BEARD_AT[1] + j,
      FACE_COLORS,
    )
  })
  return layer
}

/** Светлая шерсть на горле закрывает контур головы: маска переходит в грудь без шва */
const throatPart = ([x, y]) =>
  drawRows(
    new Layer({ edge: null }),
    ["332.", "3322", ".332"],
    15 + x,
    23 + y,
    FACE_COLORS,
  )

// ---------- корпус ----------

// Торс 27×16 по пикселям, левый верхний угол — в точке TORSO_AT. Слева бурый бок, справа
// светлые грудь и живот: тени под грудью и посередине показывают мышцы, край меха рваный
const TORSO = [
  ".....bbbcccccc.............",
  "...bbbccccccdddddddddcc....",
  "..bbbccccccdd2222222ddcc...",
  ".abbbcccccd12333333333dcc..",
  ".abbbccccc1223333343333cc..",
  "aabbbcccc12233344433443c...",
  "aabbbcccc12333444434443cb..",
  "aabbbccc112333444334433bb..",
  "aabbbccc11223333323333221..",
  "aabbbbcc21111222112221112..",
  ".aabbbcc12333333233333332..",
  ".aabbbcc233344434334443332.",
  "..aabbbc122333444344443322.",
  "..aabbbcc12233334333333222.",
  "...aabbbcc1122233333322221.",
  "....aabbbcc111122222221111.",
]
const TORSO_AT = [2, 16]
const TORSO_COLORS = { ...tones("abcde", FUR.near), ...tones("01234", CREAM) }
/** Верх торса сдвигается с грудью, низ — с тазом: так корпус наклоняется, а не скользит */
function torsoPart(chest, hips) {
  const layer = new Layer({ edge: EDGE.fur })
  TORSO.forEach((row, j) => {
    const [dx, dy] = mix(chest, hips, j / (TORSO.length - 1))
    drawRows(layer, [row], TORSO_AT[0] + dx, TORSO_AT[1] + j + dy, TORSO_COLORS)
  })
  return layer
}

// Наплечники: зелёный купол с завитком и золотыми краями, at — сдвиг от плеча.
// Дальний виден с ребра, из-за груди
const PAULDRON = {
  near: {
    at: [-7, -8],
    rows: [
      "....2333......",
      "..23CCDD33....",
      ".2BCCDDDDD3...",
      ".BCCllDDCD33..",
      "1BClCClDDll33.",
      "1BlCCCClllDD3.",
      "12BBCCCDDCD33.",
      ".1222BBCC2333.",
      "..11222223332.",
      "....1111222...",
    ],
  },
  far: {
    at: [-1, -6],
    rows: [
      ".333...",
      "2CDD3..",
      ".2CDD3.",
      ".2BClD3",
      "..2CDC3",
      "..2BCC3",
      "...2333",
      "....22.",
    ],
  },
}
function pauldronPart(side, shoulder) {
  const { at, rows } = PAULDRON[side]
  const [x, y] = shoulder.map(Math.round)
  return drawRows(
    new Layer({ edge: EDGE.gold }),
    rows,
    x + at[0],
    y + at[1],
    armor(side),
  )
}

/** Зелёная бусина и красная кисть у переднего угла ближнего наплечника */
const TASSEL = [".D.", "DED", ".2.", ".3.", "232", "121"]
function tasselPart(shoulder) {
  const [x, y] = shoulder.map(Math.round)
  return drawRows(new Layer({ edge: EDGE.cord }), TASSEL, x + 4, y - 1, {
    ...tones("ABCDE", JADE.near),
    ...tones("01234", CORD),
  })
}

/** Пояс: золотой край и красный витой шнур. Лежит на животе, поэтому посередине ниже */
function beltPart([dx, dy]) {
  const layer = new Layer({ edge: EDGE.cord })
  for (let x = 5; x <= 27; x++) {
    const u = (x - 16.5) / 11.5 // от −1 у ближнего бока до 1 у дальнего
    const y = 30 + Math.round(1.4 * (1 - u * u))
    const shade = u > 0 && u < 0.8 ? 0 : 1
    const strand = x % 3 === 0 ? 3 : 2
    layer.set(x + dx, y + dy, GOLD.near[3 - shade])
    layer.set(x + dx, y + 1 + dy, CORD[strand - shade])
    layer.set(x + dx, y + 2 + dy, CORD[1 - shade])
  }
  return layer
}

/** Круглая пряжка с отпечатком лапы */
const BUCKLE = [".3443.", "3DlED4", "3lDDl3", "2DEED3", "2CDDC2", ".1222."]
const bucklePart = ([dx, dy]) =>
  drawRows(
    new Layer({ edge: EDGE.gold }),
    BUCKLE,
    16 + dx,
    29 + dy,
    armor("near"),
  )

/**
 * Полотнище под поясом, с золотой каймой и красными кистями на углах. from — где пришито,
 * angle — куда висит: 270 — вниз, 180 — назад; half — полуширина. От пояса к краю бежит волна
 */
function clothPart(side, from, { angle, wave, length, half }) {
  const layer = new Layer({ edge: EDGE.jade })
  const a = (angle * Math.PI) / 180
  const dir = [Math.cos(a), -Math.sin(a)]
  const across = [-dir[1], dir[0]]
  for (let k = 0; k <= length; k += 0.25) {
    const s = k / length
    const phase = wave - s * 3.2
    const bend = Math.sin(phase) * 1.3 * s
    for (let j = -half; j <= half; j += 0.25) {
      const rim = Math.abs(j) > half - 0.6
      const hem = length - k < 1.2
      const material = rim && hem ? CORD : rim || hem ? GOLD[side] : JADE[side]
      const fold = Math.cos(phase) * 0.8 + (j / half) * 0.4
      layer.set(
        from[0] + dir[0] * k + across[0] * (bend + j),
        from[1] + dir[1] * k + across[1] * (bend + j),
        material[fold > 0.6 ? 3 : fold > -0.4 ? 2 : 1],
      )
    }
  }
  return layer
}

// ---------- ноги ----------

const LEG = { thigh: 5.4, shin: 5.2 }
// Лапа вместе со щитком на голени; x и y — сдвиг от щиколотки. Щиток нарисован для каждого
// положения отдельно: наклонённый вместе с голенью, он терял форму.
// 7 — светлые пальцы, K — когти, остальное — буквы меха и доспеха
const PAWS = {
  flat: {
    x: -3,
    y: -4,
    rows: [
      ".1233344.",
      ".2BCCDD3.",
      ".2BCDDC3.",
      "..223332.",
      ".bbccdd..",
      "bbccdd777",
      "abcc7K7K7K",
    ],
  },
  // касание пяткой, носок поднят
  heel: {
    x: -4,
    y: -5,
    rows: [
      ".123334..",
      ".2BCDD3..",
      ".2BCDC3.7K",
      "..2233.77",
      "..bccdd7K",
      ".bbccd77.",
      ".abbcc...",
      "..abb....",
    ],
  },
  // толчок носком, пятка в воздухе
  push: {
    x: -4,
    y: -6,
    rows: [
      "...12334",
      "..2BCDD3",
      ".12BCD3.",
      ".b2223..",
      ".bbcc...",
      ".abbccd.",
      "..abcc77",
      "....7K7K",
      "....K.K.",
    ],
  },
  // стопа висит носком вниз
  hang: {
    x: -4,
    y: -5,
    rows: [
      "...1234",
      "..2BCD3",
      ".12BD3.",
      ".b2223.",
      ".bbccd.",
      "..bccd.",
      "..b777.",
      "...K.K.",
    ],
  },
  // голень отброшена назад, подошва смотрит вверх
  back: {
    x: -6,
    y: -3,
    rows: [
      ".....124.",
      "K7bc2BC3.",
      ".7bcd2CD3",
      "K7bccd2D3",
      ".7bbcc23.",
      "K.abb....",
    ],
  },
}
/**
 * Нога: мех от бедра до щиколотки, лапа со щитком и пола юбки. Стопа ставится в точку [x, y],
 * колено сгибается само
 */
function legParts(side, hip, [x, y, step]) {
  const ankle = [x, y]
  const knee = joint(hip, ankle, LEG.thigh, LEG.shin, 1)
  const leg = limb(
    new Layer({ edge: EDGE.fur }),
    [hip, knee, mix(knee, ankle, 0.6)],
    [4.9, 4.2, 3.4],
    FUR[side],
    { bias: 0.08 },
  )

  const { rows, ...corner } = PAWS[step]
  const paw = drawRows(
    new Layer({ edge: EDGE.fur }),
    rows,
    Math.round(x) + corner.x,
    Math.round(y) + corner.y,
    {
      ...tones("abcde", FUR[side]),
      ...armor(side),
      7: side === "near" ? CREAM[3] : CREAM[1],
      K: CLAW,
    },
  )

  // Пола лежит на бедре, но идёт за ним только наполовину: у ткани есть свой вес
  const waist = add(hip, [0, -2])
  const hem = mix(mix(waist, knee, 0.56), add(waist, [0, 4.2]), 0.55)
  const down = (t) => mix(waist, hem, t)
  const skirt = new Layer({ edge: EDGE.jade })
  limb(skirt, [down(0), down(0.76)], [5.2, 5.2], JADE[side], { cutEnd: true })
  limb(skirt, [down(0.82), down(1)], [5.4, 5.4], GOLD[side], {
    cutStart: true,
    cutEnd: true,
  })
  return [leg, paw, skirt]
}

// ---------- руки и меч ----------

const ARM = { upper: 9.4, fore: 10.2 }
// Дальняя рука на картинке короче: она дальше от зрителя, а при хвате двумя руками ещё и
// вытянута в его сторону. gripTurn — насколько она длиннее, когда корпус повёрнут боком (turn)
const FAR_ARM = { free: 0.79, grip: 0.42, gripTurn: 0.2 }
// Наруч: зелёный между золотыми ободьями. Начало и конец — в долях от локтя до кулака
const BRACER = [
  { from: 0.02, to: 0.2, radii: [3.7, 3.6], material: GOLD },
  { from: 0.2, to: 0.58, radii: [3.2, 3], material: JADE },
  { from: 0.58, to: 0.74, radii: [3.2, 3.1], material: GOLD },
]
// Кулак, a — щели между пальцами. Оба кулака ближнего, светлого меха: в тёмном второй пропадает
const FIST = [".cdd.", "bdeed", "adada", "acaca", ".bbb."]
const FIST_COLORS = tones("abcde", FUR.near)
/**
 * Рука: upper — плечо, forearm — предплечье в наруче, fist — кулак.
 * claws — выпустить когти: для свободной руки
 */
function armParts(side, shoulder, elbow, hand, claws) {
  const upper = limb(
    new Layer({ edge: EDGE.fur }),
    [shoulder, elbow],
    side === "near" ? [4.4, 3.7] : [3.5, 3.1],
    FUR[side],
    { bias: 0.12 },
  )

  const forearm = limb(
    new Layer({ edge: EDGE.fur }),
    [elbow, mix(elbow, hand, 0.8)],
    [3.2, 2.6],
    FUR[side],
  )
  for (const { from, to, radii, material } of BRACER)
    limb(
      forearm,
      [mix(elbow, hand, from), mix(elbow, hand, to)],
      radii,
      material[side],
      { cutStart: true, cutEnd: true, bias: 0.1 },
    )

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
      fist.set(x + dx * 3 - dy * k, y + dy * 3 + dx * k, CLAW)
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
const HIP = { near: [10, 35.5], far: [22.4, 35.5] }
const SHOULDER = { near: [8.6, 23.9], far: [27.2, 24.2] }
const TURN = {
  hip: { near: 3.4, far: -3.7 },
  shoulder: { near: 2.4, far: -4.6 },
}

/*
 * Поля позы:
 *   tag, ms            анимация и длительность кадра
 *   turn               0 — стойка в три четверти, 1 — почти боком
 *   body               сдвиг таза [x, y] от стойки
 *   chest, head        сдвиг груди от таза, головы от груди
 *   face               таблица морды
 *   beard              насколько конец бороды отстаёт от головы, px: − назад, + вперёд
 *   saber              направление клинка, градусы: 0 — вперёд, 90 — вверх
 *   grip               верхний кулак при хвате двумя руками; локти сгибаются сами
 *   hand               кулак с мечом, если меч в одной ближней руке; локоть сгибается сам
 *   far                свободная дальняя рука: углы плеча и предплечья от вертикали вниз,
 *                      + вперёд
 *   nearFoot, farFoot  щиколотка [x, y] и положение лапы из PAWS
 *   cloth              полотнища под поясом: angle — куда висит переднее, back — заднее, если
 *                      его видно; 270 — вниз, 180 — назад; wave — фаза волны
 */
const pose = (fields) => ({
  turn: 0,
  body: [0, 0],
  chest: [0, 0],
  head: [0, 0],
  face: FACE,
  beard: 0,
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
    nearFoot: [7.4, 44, "flat"],
    farFoot: [24.4, 44, "flat"],
    cloth: {
      angle: 268 + 2 * Math.sin((i / IDLE_FRAMES) * CYCLE),
      wave: (i / IDLE_FRAMES) * CYCLE,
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
    beard: -0.9 + 0.5 * Math.sin((i / 4) * CYCLE),
    // меч отведён назад, кулак с ним качается, как маятник из двух звеньев
    saber: 166 + 3 * Math.sin((i / 4) * CYCLE),
    hand: bone(
      bone([15.5, 27.8 + bob], -38 - 9 * swing, 6.9),
      -22 - 10 * swing,
      7.5,
    ),
    far: [4 + 44 * swing, 70 + 42 * swing],
    nearFoot: step(12.8, i),
    farFoot: step(17.3, i + STRIDE.length / 2),
    cloth: {
      angle: 222 + 6 * Math.sin((i / 4) * CYCLE),
      back: 192 + 5 * Math.sin((i / 4) * CYCLE),
      wave: (i / 4) * CYCLE,
    },
  })
})

// В воздухе меч остаётся там же, где был на земле, и не поднимается выше пояса. Поэтому прыжка
// два: с места (jump, fall) меч впереди, в двух руках, с разбега (runJump, runFall) — позади,
// у бедра. Какой нужен, выбирает Player.ts. Клинок запаздывает за телом: на взлёте уходит вниз,
// в падении возвращается. После толчка ноги и полотнища у обоих прыжков одинаковые
const AIR = {
  // колени поджаты
  tuck: {
    nearFoot: [8.8, 41.5, "hang"],
    farFoot: [22.3, 41, "push"],
    cloth: { angle: 258, back: 232, wave: 1 },
  },
  // ноги разгибаются, встречный воздух приподнимает полотнища
  drop: {
    nearFoot: [9.7, 42.4, "hang"],
    farFoot: [21.4, 42.8, "push"],
    cloth: { angle: 228, back: 206, wave: 0 },
  },
  // передняя нога тянется к земле
  reach: {
    nearFoot: [8.4, 42, "hang"],
    farFoot: [22.7, 43.6, "flat"],
    cloth: { angle: 214, back: 188, wave: 1 },
  },
}

const POSES = [
  ...idle,
  ...run,
  // Прыжок с места: толчок ближней ногой. Последний кадр держится до верхней точки,
  // последний кадр падения — до приземления
  pose({
    tag: "jump",
    ms: 50,
    turn: 0.3,
    body: [0, -1],
    chest: [0.8, 0],
    head: [0.4, 0],
    saber: 8,
    grip: [28.6, 31],
    nearFoot: [9, 43.4, "push"],
    farFoot: [23.6, 42.4, "flat"],
    cloth: { angle: 262, wave: 0.4 },
  }),
  pose({
    ...AIR.tuck,
    tag: "jump",
    ms: 100,
    turn: 0.4,
    body: [0, -1],
    chest: [0.8, 0],
    saber: -24,
    grip: [27.6, 32.4],
  }),
  pose({
    ...AIR.drop,
    tag: "fall",
    ms: 90,
    turn: 0.4,
    chest: [0.5, 0],
    saber: -10,
    grip: [27.8, 32],
  }),
  pose({
    ...AIR.reach,
    tag: "fall",
    ms: 100,
    turn: 0.4,
    chest: [0.5, 0],
    saber: 4,
    grip: [28.2, 31.4],
  }),
  // Прыжок с разбега: корпус ещё наклонён, как в беге, дальняя рука взмахивает вперёд
  // и остаётся там для равновесия
  pose({
    tag: "runJump",
    ms: 50,
    turn: 0.8,
    body: [0, -1],
    chest: [1.8, 0],
    head: [0.7, 0],
    beard: -1,
    saber: 184,
    hand: [6.6, 37.4],
    far: [62, 118],
    nearFoot: [8.8, 43, "push"],
    farFoot: [24, 41, "flat"],
    cloth: { angle: 250, back: 218, wave: 0 },
  }),
  pose({
    ...AIR.tuck,
    tag: "runJump",
    ms: 100,
    turn: 0.6,
    body: [0, -1],
    chest: [1, 0],
    beard: -1,
    saber: 202,
    hand: [5.4, 35],
    far: [50, 100],
  }),
  pose({
    ...AIR.drop,
    tag: "runFall",
    ms: 90,
    turn: 0.6,
    chest: [0.5, 0],
    beard: -1,
    saber: 188,
    hand: [4.8, 34.6],
    far: [44, 104],
  }),
  pose({
    ...AIR.reach,
    tag: "runFall",
    ms: 100,
    turn: 0.6,
    chest: [0.5, 0],
    beard: -1,
    saber: 176,
    hand: [5, 35.6],
    far: [48, 122],
  }),
  // Попадание: корпус откинут, пасть оскалена, передняя нога отрывается от земли. Потом герой
  // оседает на согнутых ногах с опущенным мечом — в этой позе и остаётся побеждённый
  pose({
    tag: "hurt",
    ms: 90,
    chest: [-3, 0],
    head: [-2, 0],
    face: SNARL_FACE,
    beard: 1,
    saber: 15,
    hand: [21.4, 32.7],
    far: [70, 145],
    nearFoot: [8, 44, "flat"],
    farFoot: [25.8, 41.5, "heel"],
    cloth: { angle: 296, wave: 0 },
  }),
  pose({
    tag: "hurt",
    ms: 100,
    body: [0, 2],
    chest: [-1, 0],
    head: [-1, 1],
    face: SNARL_FACE,
    saber: -14,
    hand: [21.7, 39.2],
    far: [30, 88],
    nearFoot: [7, 44, "flat"],
    farFoot: [25, 44, "flat"],
    cloth: { angle: 274, wave: 0.6 },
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
  const elbow = joint(near, hand, ARM.upper, ARM.fore, -1)

  const far = shoulder("far")
  const k = p.grip ? FAR_ARM.grip + FAR_ARM.gripTurn * p.turn : FAR_ARM.free
  // При хвате двумя руками локоть отведён наружу: так рука не закрывает грудь с бородой
  const farElbow = p.grip
    ? joint(far, p.grip, ARM.upper * k, ARM.fore * k, 1)
    : bone(far, p.far[0], ARM.upper * k)
  const farHand = p.grip ?? bone(farElbow, p.far[1], ARM.fore * k)
  return {
    saber,
    shoulders: { near, far },
    near: armParts("near", near, elbow, hand, false),
    far: armParts("far", far, farElbow, farHand, !p.grip),
  }
}

function drawPose(p) {
  const chest = add(p.body, p.chest)
  const head = add(chest, p.head)
  const hip = (side) => add(HIP[side], [TURN.hip[side] * p.turn, 0], p.body)
  const { saber, near, far, shoulders } = armsAndSword(p, chest)
  const twoHanded = Boolean(p.grip)
  const { angle, back, wave } = p.cloth
  const frontCloth = { angle, wave, length: 8.5 - 1.5 * p.turn, half: 2 }
  const backCloth = { angle: back, wave, length: 11.5, half: 2.4 }
  // Сзади вперёд. Дальнее плечо — за корпусом. Свободная рука там же целиком, а при хвате двумя
  // руками предплечье выходит вперёд из-под наплечника.
  // Голова поверх ближнего плеча, но под наплечником: щека уходит за его край.
  // Рукоять между кулаками, клинок поверх всего
  const { frame, clipped } = composite([
    ...(back ? [clothPart("far", add([8.5, 32], p.body), backCloth)] : []),
    ...(twoHanded ? [] : [far.forearm, far.fist]),
    ...legParts("far", hip("far"), p.farFoot),
    far.upper,
    torsoPart(chest, p.body),
    ...legParts("near", hip("near"), p.nearFoot),
    clothPart("near", add([18.5, 34], p.body), frontCloth),
    beltPart(p.body),
    bucklePart(p.body),
    ...(twoHanded ? [far.forearm] : []),
    pauldronPart("far", shoulders.far),
    near.upper,
    headPart(head, p.face, p.beard),
    throatPart(head),
    tasselPart(shoulders.near),
    pauldronPart("near", shoulders.near),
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
  // обрезанный краем кадра клинок или его свечение на глаз почти незаметны, поэтому сборка падает
  if (clipped.length)
    throw new Error(
      `hero: детали выходят за кадр ${FW}×${FH}: ${clipped.join(", ")}`,
    )

  return { img, json: asepriteJson(POSES, FW, FH, "hero.png") }
}
