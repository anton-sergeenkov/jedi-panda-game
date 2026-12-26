// Герой: медведь с чертами панды. Бурый мех, светлая маска с тёмными пятнами у глаз, светлые
// грудь и живот. Доспех зелёный с золотом: наплечники, наручи, щитки на голенях, под поясом
// с круглой пряжкой — юбка и полотнище. В руках зелёный световой меч.
// Облик взят с картинки @notes/references/panda/images.jpg.
// Кадры 96×64, фигура по центру у нижнего края, смотрит вправо.
//
// Корпус развёрнут к зрителю в три четверти: правые рука и нога — ближние, на картинке они
// слева; левые — дальние, справа, темнее и частично за корпусом. Позы стоят на скелете
// с постоянной длиной костей (figure.mjs), поэтому в движении руки и ноги не растягиваются
import { add, bladeTrail, bone, drawRows, joint, limb, mix } from "./figure.mjs"
import { Img, asepriteJson, frameLayers } from "./lib.mjs"
import { INK, STEEL } from "./palette.mjs"
import { shurikenPixels } from "./shuriken.mjs"

export const FRAME = { width: 96, height: 64 }
const FW = FRAME.width
const FH = FRAME.height

// Координаты частей ниже заданы для фигуры 32×48; в кадре 96×64 она сдвинута на OX вправо
// и на OY вниз: стоит ровно по центру, стопы на нижнем краю. Запас по бокам и сверху — под взмах
// меча
const OX = (FW - 32) / 2
const OY = FH - 48
/** Кадров в ряду листа: в одну строку он вышел бы шире 4096 px — предела старых видеокарт */
const COLUMNS = 12

const { Layer, composite } = frameLayers(FW, FH, OX, OY)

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

/** Последняя строка подошв: вприсядку ноги и полы доспеха ложатся на землю и ниже неё не идут */
const SOLE = 46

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
/** Рычит, глаза открыты: в ударе */
const ROAR_FACE = [
  ...FACE.slice(0, 12),
  ...SNARL_FACE.slice(12, 15),
  ...FACE.slice(15),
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
  const layer = new Layer({ edge: EDGE.jade, floor: SOLE })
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
    new Layer({ edge: EDGE.fur, floor: SOLE }),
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
  const skirt = new Layer({ edge: EDGE.jade, floor: SOLE })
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
    // лапа на земле смотрит вперёд, в воздухе — туда же, куда предплечье
    const to =
      claws === "ground" ? [1, 0.15] : [hand[0] - elbow[0], hand[1] - elbow[1]]
    const length = Math.hypot(...to)
    const [dx, dy] = [to[0] / length, to[1] / length]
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
 * и свечение вместо контура. visible — какая доля клинка видна: меньше 1 — он повёрнут к зрителю
 */
function sword(hand, heldAt, angle, visible = 1) {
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
  const tip = at(SWORD.emitter + (SWORD.tip - SWORD.emitter) * visible)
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

/** След клинка: у клинка плотный, к хвосту гаснет. Первый цвет — внешний край дуги */
const TRAIL = [
  { from: 0.6, colors: [SABER.core, SABER.edge, "#5ef06eb0"] },
  { from: 0.28, colors: [SABER.edge, "#5ef06e90", "#4fe06460"] },
  { from: 0, colors: ["#5ef06e90", "#4fe06450", "#4fe06430"] },
]
/** Сюрикен в кулаке: зажат за лезвие, поэтому торчит из него вверх */
const HELD_SHURIKEN = { tip: 3.7, notch: 1.6, hole: 0.5 }
function heldShurikenPart([x, y]) {
  const layer = new Layer({ edge: INK })
  for (const [dx, dy, color] of shurikenPixels(22.5, undefined, HELD_SHURIKEN))
    layer.set(x + dx + 1, y + dy - 4, color)
  return layer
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
 *   visible            какая доля клинка видна, если он повёрнут к зрителю; нет — весь
 *   trail              след клинка в ударе, см. bladeTrail в figure.mjs
 *   grip               верхний кулак при хвате двумя руками; локти сгибаются сами
 *   hand               кулак с мечом, если меч в одной ближней руке; локоть сгибается сам
 *   arm                то же в ударе, но рука задана углами плеча и предплечья от вертикали
 *                      вниз, + вперёд: кулак и меч идут за плечом
 *   far                свободная дальняя рука: углы плеча и предплечья от вертикали вниз,
 *                      + вперёд
 *   paw                вместо far: точка, в которую упирается её лапа; локоть сгибается сам
 *   shuriken           в свободной руке сюрикен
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

// ---------- удары ----------

// Удара два: сверху вниз (down) и снизу вверх (up). В серии они чередуются: один начинается
// там, где кончился другой. Рука, меч и корпус у каждого всегда одни и те же, а ноги — по
// движению: с места, на бегу или в воздухе. Кадров семь: два — замах, два — клинок достаёт врага,
// три — возврат меча. По кадрам все варианты совпадают: игра меняет ноги посреди взмаха.
// lean — наклон груди вперёд, остальное — поля позы. Длительность фаз задаёт swordTuning
const CUTS = {
  down: [
    { arm: [-70, -160], saber: 130, lean: [-1, 0], turn: 0.2, far: [40, 85] },
    {
      arm: [-115, 175],
      saber: 158,
      lean: [-1.6, 0],
      turn: 0.1,
      far: [55, 100],
    },
    {
      arm: [88, 80],
      saber: 12,
      lean: [2.6, 0.2],
      turn: 0.8,
      far: [-30, 0],
      trail: { radius: 39, sweep: 132, width: 14 },
    },
    {
      arm: [70, 64],
      saber: -24,
      lean: [3, 0.4],
      turn: 0.9,
      far: [-42, -10],
      trail: { radius: 39, sweep: 96, width: 9, fade: 1 },
    },
    { arm: [64, 58], saber: -22, lean: [2.8, 0.4], turn: 0.9, far: [-38, -8] },
    { arm: [44, 66], saber: 2, lean: [1.6, 0.2], turn: 0.6, far: [-10, 30] },
    { arm: [35, 75], saber: 24, lean: [0.6, 0], turn: 0.3, far: [15, 60] },
  ],
  up: [
    {
      arm: [-45, -40],
      saber: 178,
      lean: [-0.6, 0.2],
      turn: 0.4,
      far: [40, 85],
    },
    { arm: [-48, -38], saber: 188, lean: [0, 0.4], turn: 0.4, far: [55, 100] },
    {
      arm: [74, 86],
      saber: 10,
      lean: [2.4, 0.2],
      turn: 0.8,
      far: [-30, 0],
      trail: { radius: 39, sweep: -118, width: 13, squash: 0.44 },
    },
    {
      arm: [96, 112],
      saber: 46,
      lean: [2.6, -0.4],
      turn: 0.9,
      far: [-42, -10],
      trail: { radius: 39, sweep: -84, width: 9, squash: 0.8, fade: 1 },
    },
    { arm: [96, 120], saber: 58, lean: [2.4, -0.4], turn: 0.9, far: [-38, -8] },
    { arm: [80, 104], saber: 52, lean: [1.6, 0], turn: 0.6, far: [-10, 30] },
    { arm: [55, 88], saber: 42, lean: [0.6, 0], turn: 0.3, far: [15, 60] },
  ],
}
/** Последние два кадра удара на бегу: меч уходит низом за спину, туда же, где он в беге */
const SHEATHE = [
  { arm: [-32, 78], saber: -52, visible: 0.4, far: [10, 50] },
  { arm: [-38, -14], saber: 176, far: [30, 90] },
]

// Стоя — выпад: дальняя нога шагает вперёд, ближняя толкает
const LUNGE = [
  {
    body: [-0.5, 0.3],
    nearFoot: [7.4, 44, "flat"],
    farFoot: [24.2, 44, "flat"],
    cloth: { angle: 272, wave: 0 },
  },
  {
    body: [-1, 0.8],
    nearFoot: [7.4, 44, "flat"],
    farFoot: [24, 43.4, "heel"],
    cloth: { angle: 280, wave: 1 },
  },
  {
    body: [2, 1.3],
    nearFoot: [8.2, 43, "push"],
    farFoot: [27.6, 44, "flat"],
    cloth: { angle: 244, wave: 2 },
  },
  {
    body: [2.3, 1.6],
    nearFoot: [8.2, 43, "push"],
    farFoot: [27.6, 44, "flat"],
    cloth: { angle: 256, wave: 3 },
  },
  {
    body: [2.2, 1.5],
    nearFoot: [8.2, 43, "push"],
    farFoot: [27.6, 44, "flat"],
    cloth: { angle: 270, wave: 4 },
  },
  {
    body: [1.4, 1],
    nearFoot: [7.4, 44, "flat"],
    farFoot: [26, 44, "flat"],
    cloth: { angle: 276, wave: 5 },
  },
  {
    body: [0.6, 0.5],
    nearFoot: [7.4, 44, "flat"],
    farFoot: [25, 44, "flat"],
    cloth: { angle: 270, wave: 6 },
  },
]
const shift = ([x, y], k) => [x * k, y * k]
const upperBody = (cut, i) => {
  const { lean: chest, ...rest } = CUTS[cut][i]
  return {
    ...rest,
    chest,
    head: [0.4 - chest[0] * 0.1, chest[1]],
    face: i > 0 && i < 5 ? ROAR_FACE : FACE,
    beard: i === 2 ? -1 : i === 3 ? 1 : 0,
  }
}
const strikes = {
  strike: (cut, i) => ({ ...LUNGE[i], ...upperBody(cut, i) }),
  // Бег не прерывается: ноги и корпус идут по его кадрам, со второго по последний. После удара
  // он продолжится с первого
  runStrike: (cut, i) => {
    const { body, chest, nearFoot, farFoot, cloth } = run[i + 1]
    const upper = upperBody(cut, i)
    return {
      ...upper,
      ...SHEATHE[i - 5],
      body,
      chest: add(chest, shift(upper.chest, 0.4)),
      head: [0.8, 0],
      turn: 1,
      nearFoot,
      farFoot,
      cloth,
    }
  },
  airStrike: (cut, i) => ({
    ...upperBody(cut, i),
    ...(i < 3 ? AIR.tuck : AIR.drop),
    body: [0, -1],
  }),
}
const strikePoses = Object.entries(strikes).flatMap(([name, at]) =>
  [
    ["Down", "down"],
    ["Up", "up"],
  ].flatMap(([suffix, cut]) =>
    CUTS[cut].map((_, i) =>
      pose({ tag: name + suffix, ms: 45, ...at(cut, i) }),
    ),
  ),
)

// ---------- бросок сюрикена ----------

// Бросает свободная дальняя рука: замах над головой и рывок вперёд. Меч остаётся там, где был:
// спереди, но опущен, чтобы не закрывать руку, или позади, как в беге. Кадров пять: два — замах,
// с третьего сюрикена в руке уже нет. Ноги, как и в ударах, — по движению
const THROW = [
  { far: [125, 200], saber: 16, lean: [-0.8, 0], turn: 0.3, shuriken: true },
  { far: [142, 212], saber: 2, lean: [-1.6, 0], turn: 0.3, shuriken: true },
  { far: [94, 88], saber: -16, lean: [2.4, 0.2], turn: 0.7 },
  { far: [66, 54], saber: -14, lean: [2, 0.2], turn: 0.6 },
  { far: [36, 62], saber: 8, lean: [0.8, 0], turn: 0.3 },
]
const throwBody = (i) => {
  const { lean: chest, ...rest } = THROW[i]
  return {
    ...rest,
    chest,
    head: [0.4 - chest[0] * 0.1, chest[1]],
    face: i === 1 || i === 2 ? ROAR_FACE : FACE,
    beard: i === 2 ? -1 : 0,
  }
}
/** Рука с опущенным впереди мечом */
const LOWERED = { hand: [21.5, 35.6] }
const throws = {
  throw: (i) => ({ ...LUNGE[[0, 1, 2, 5, 6][i]], ...throwBody(i), ...LOWERED }),
  // Как и удар, бросок на бегу кончается последним кадром бега: дальше он идёт с первого
  runThrow: (i) => {
    const legs = run[i + 3]
    const { far, shuriken, face, chest } = throwBody(i)
    return {
      ...legs,
      far,
      shuriken,
      face,
      chest: add(legs.chest, shift(chest, 0.4)),
    }
  },
  airThrow: (i) => ({
    ...throwBody(i),
    ...LOWERED,
    ...(i < 2 ? AIR.tuck : AIR.drop),
    body: [0, -1],
  }),
  runAirThrow: (i) => ({
    ...throwBody(i),
    ...(i < 2 ? AIR.tuck : AIR.drop),
    body: [0, -1],
    saber: 196,
    hand: [5.2, 35],
  }),
}
const throwPoses = Object.entries(throws).flatMap(([tag, at]) =>
  THROW.map((_, i) => pose({ ...at(i), tag, ms: 45 })),
)

// ---------- вприсядку ----------

// Медведь припадает к земле: спина горбом, голова впереди, свободная лапа упирается в землю,
// меч отведён назад. Вместе с ушами он ниже двух тайлов (32 px): пролезает в низкий проход,
// а кинжал разбойника проходит у него над головой
const CROUCH = {
  turn: 0.9,
  body: [-1, 5.4],
  chest: [3.4, 5.6],
  head: [2.6, 4],
  saber: 175,
  hand: [-1.6, 40.4],
  paw: [33.6, 44],
  nearFoot: [7.4, 44, "flat"],
  farFoot: [20, 44, "flat"],
  cloth: { angle: 236, back: 194, wave: 0 },
}

// Замер: дышит так же, как в стойке, раз за цикл моргает
const CROUCH_FRAMES = 8
const crouch = Array.from({ length: CROUCH_FRAMES }, (_, i) => {
  const inhale = i >= 2 && i < 6 ? -1 : 0
  const late = i >= 3 && i < 7 ? -1 : 0
  const blink = i === 5
  const wave = (i / CROUCH_FRAMES) * CYCLE
  return pose({
    ...CROUCH,
    tag: "crouch",
    ms: blink ? 130 : 190,
    chest: add(CROUCH.chest, [0, inhale]),
    head: add(CROUCH.head, [0, late - inhale]),
    face: blink ? SHUT_FACE : FACE,
    hand: add(CROUCH.hand, [0, late]),
    cloth: { ...CROUCH.cloth, angle: 236 + 3 * Math.sin(wave), wave },
  })
})

// Крадётся на трёх лапах: свободная рука шагает вместе с дальней ногой, как у медведя.
// Стопа — относительно бедра, лапа — относительно плеча. На земле обе уходят назад на 5 px
// за кадр в 65 мс: это 77 px/с (SNEAK_ANIMATION_SPEED в Player.ts)
const CREEP = {
  foot: [
    [7, 44, "flat"],
    [2, 44, "flat"],
    [-3, 44, "flat"],
    [-8, 43, "push"],
    [-8.4, 41, "hang"],
    [-3, 40.6, "hang"],
    [3, 41.6, "flat"],
    [7.4, 42.6, "flat"],
  ],
  paw: [
    [6, 44],
    [1, 44],
    [-4, 44],
    [-9, 43.6],
    [-7, 40],
    [-1, 38.4],
    [5, 39],
    [8, 41.4],
  ],
}
const sneak = CREEP.foot.map((_, i) => {
  const at = (table, from, k) => {
    const [dx, ...rest] = table[k % table.length]
    return [from + dx, ...rest]
  }
  const wave = (i / 4) * CYCLE
  const bob = [0.6, 0, -0.6, 0][i % 4]
  return pose({
    ...CROUCH,
    tag: "sneak",
    ms: 65,
    body: [-1, 5 + bob],
    chest: [3.6, 5.6],
    head: [2.6, 4 - bob * 0.4],
    beard: -0.6 + 0.5 * Math.sin(wave),
    hand: [-1.4 + 1.4 * Math.sin(wave / 2), 40 + bob * 0.6],
    paw: at(CREEP.paw, 30.4, i + 1),
    nearFoot: at(CREEP.foot, 11, i),
    farFoot: at(CREEP.foot, 18, i + 4),
    cloth: {
      angle: 224 + 5 * Math.sin(wave),
      back: 190 + 4 * Math.sin(wave),
      wave,
    },
  })
})

// Удары вприсядку — те же семь кадров, что у остальных, но дуга низкая и плоская: под потолком
// не размахнуться. Меч позади, поэтому серию начинает удар снизу вверх. Кончается она там же
const CROUCH_CUTS = {
  down: [
    { arm: [78, 122], saber: 30, lean: [0.6, -0.2] },
    { arm: [66, 130], saber: 40, lean: [-0.6, -0.2] },
    {
      arm: [82, 80],
      saber: -10,
      lean: [2.4, 0.2],
      trail: { radius: 39, sweep: 78, width: 11, squash: 0.62 },
    },
    {
      arm: [78, 76],
      saber: -13,
      lean: [2.6, 0.2],
      trail: { radius: 39, sweep: 48, width: 7, squash: 0.62, fade: 1 },
    },
    { arm: [76, 78], saber: -11, lean: [2.4, 0.2] },
  ],
  up: [
    { arm: [-62, -88], saber: 184, visible: 0.9, lean: [-0.6, 0] },
    { arm: [-70, -98], saber: 178, visible: 0.88, lean: [-1.4, 0.2] },
    {
      arm: [78, 88],
      saber: 4,
      lean: [2.2, 0],
      trail: { radius: 39, sweep: -128, width: 10, squash: 0.26 },
    },
    {
      arm: [90, 104],
      saber: 22,
      lean: [2.4, -0.2],
      trail: { radius: 39, sweep: -80, width: 7, squash: 0.4, fade: 1 },
    },
    { arm: [90, 108], saber: 30, lean: [2.2, -0.2] },
  ],
}
/** Последние два кадра: меч низом возвращается за спину */
const CROUCH_SHEATHE = [
  { arm: [36, 96], saber: -4, visible: 0.5, lean: [1.4, 0] },
  { hand: [0.4, 40.4], saber: 178, lean: [0.4, 0] },
]
// Бросок вприсядку: рука взлетает не выше потолка в два тайла, сюрикен летит у самой земли
const CROUCH_THROW = [
  { far: [120, 190], lean: [-0.6, 0], shuriken: true },
  { far: [138, 206], lean: [-1.4, 0], shuriken: true },
  { far: [94, 88], lean: [2, 0.2] },
  { far: [70, 60], lean: [1.8, 0.2] },
  { far: [50, 76], lean: [0.8, 0] },
]
/** Поза удара или броска: lean — сдвиг груди, roars — в каком кадре герой рычит */
const crouchAttack = (tag, table, roars) =>
  table.map(({ lean: chest, ...rest }, i) =>
    pose({
      ...CROUCH,
      ...rest,
      // рука занята: в землю не упирается
      ...(rest.far && { paw: undefined }),
      tag,
      ms: 45,
      chest: add(CROUCH.chest, chest),
      face: roars(i) ? ROAR_FACE : FACE,
      beard: i === 2 ? -1 : 0,
    }),
  )
const crouchAttacks = [
  ...Object.entries({ Down: "down", Up: "up" }).flatMap(([suffix, cut]) =>
    crouchAttack(
      `crouchStrike${suffix}`,
      [...CROUCH_CUTS[cut], ...CROUCH_SHEATHE],
      (i) => i > 0 && i < 5,
    ),
  ),
  ...crouchAttack("crouchThrow", CROUCH_THROW, (i) => i === 1 || i === 2),
]

// Попадание под низким потолком: выпрямиться некуда, герой вздрагивает и вжимается в землю
const crouchHurt = [
  pose({
    ...CROUCH,
    tag: "crouchHurt",
    ms: 90,
    chest: [0.6, 5],
    head: [1, 3.6],
    face: SNARL_FACE,
    beard: 1,
    paw: [30, 41],
    farFoot: [21, 43, "heel"],
  }),
  pose({
    ...CROUCH,
    tag: "crouchHurt",
    ms: 100,
    head: [2, 4.6],
    face: SNARL_FACE,
  }),
]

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
  ...strikePoses,
  ...throwPoses,
  ...crouch,
  ...sneak,
  ...crouchAttacks,
  ...crouchHurt,
]

// ---------- сборка ----------

/** Плечо подаётся за рукой, если она не достаёт до меча, — не дальше чем на 2,4 px */
function lean(shoulder, hand) {
  const distance = Math.hypot(hand[0] - shoulder[0], hand[1] - shoulder[1])
  const lack = Math.max(0, distance - ARM.upper - ARM.fore)
  return mix(shoulder, hand, Math.min(lack, 2.4) / distance)
}

/**
 * Расставляет руки и меч: рука с мечом — от кулака к плечу, свободная и рука в ударе —
 * от плеча к кулаку
 */
function armsAndSword(p, chest) {
  const shoulder = (side) =>
    add(SHOULDER[side], [TURN.shoulder[side] * p.turn, 0], chest)
  // В ударе рука задана углами: сначала локоть и кулак, потом меч
  const swing = p.arm && bone(shoulder("near"), p.arm[0], ARM.upper)
  const held = swing ? bone(swing, p.arm[1], ARM.fore) : p.hand
  const saber = p.grip
    ? sword(p.grip, 0, p.saber)
    : sword(held, SWORD.single, p.saber, p.visible)

  const hand = p.grip ? saber.lower : held
  const near = swing ? shoulder("near") : lean(shoulder("near"), hand)
  const elbow = swing ?? joint(near, hand, ARM.upper, ARM.fore, -1)

  const far = shoulder("far")
  const k = p.grip ? FAR_ARM.grip + FAR_ARM.gripTurn * p.turn : FAR_ARM.free
  // При хвате двумя руками локоть отведён наружу: так рука не закрывает грудь с бородой
  const farElbow = p.grip
    ? joint(far, p.grip, ARM.upper * k, ARM.fore * k, 1)
    : p.paw
      ? joint(far, p.paw, ARM.upper * k, ARM.fore * k, -1)
      : bone(far, p.far[0], ARM.upper * k)
  const farHand = p.grip ?? p.paw ?? bone(farElbow, p.far[1], ARM.fore * k)
  return {
    saber,
    shoulders: { near, far },
    near: armParts("near", near, elbow, hand, false),
    far: {
      ...armParts(
        "far",
        far,
        farElbow,
        farHand,
        p.paw ? "ground" : !p.grip && !p.shuriken,
      ),
      hand: farHand,
    },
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
  // Сзади вперёд. След клинка — позади всего. Дальнее плечо — за корпусом. Свободная рука там же
  // целиком, а при хвате двумя руками предплечье выходит вперёд из-под наплечника.
  // Голова поверх ближнего плеча, но под наплечником: щека уходит за его край.
  // Рукоять между кулаками, клинок поверх всего
  const { frame, clipped } = composite([
    ...(p.trail
      ? [
          bladeTrail(
            new Layer({ edge: null }),
            saber.axis[1],
            p.saber,
            p.trail,
            TRAIL,
          ),
        ]
      : []),
    ...(back ? [clothPart("far", add([8.5, 32], p.body), backCloth)] : []),
    ...(p.shuriken ? [heldShurikenPart(far.hand)] : []),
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

/** Лист кадров и JSON в формате экспорта Aseprite (json-array, имена кадров "0", "1", …) */
export function buildHero() {
  const img = new Img(FW * COLUMNS, FH * Math.ceil(POSES.length / COLUMNS))
  const bladeColors = new Set([
    ...Object.values(SABER),
    ...TRAIL.flatMap(({ colors }) => colors),
  ])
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
        x + (i % COLUMNS) * FW,
        y + Math.floor(i / COLUMNS) * FH,
        bladeColors.has(color)
          ? color
          : lit(color, distanceTo(drawn.axis, x - OX, y - OY)),
      )
    }
  })
  // обрезанный краем кадра клинок или его свечение на глаз почти незаметны, поэтому сборка падает
  if (clipped.length)
    throw new Error(
      `hero: детали выходят за кадр ${FW}×${FH}: ${clipped.join(", ")}`,
    )

  return { img, json: asepriteJson(POSES, FW, FH, "hero.png", COLUMNS) }
}
