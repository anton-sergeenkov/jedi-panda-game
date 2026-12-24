// Герой: панда-ронин в соломенной шляпе-касе, тёмном кимоно и светлых хакама,
// с зелёным световым мечом.
// Кадры 64×48, фигура по центру, смотрит вправо. Кадр собирается из частей, у каждой части
// свой контур 1 px
import { Img, asepriteJson, frameLayers } from "./lib.mjs"
import { STEEL } from "./palette.mjs"

export const FRAME = { width: 64, height: 48 }

// Координаты частей ниже заданы для фигуры шириной 32 px; в кадре 64 она сдвинута вправо на OX
// и стоит ровно по центру. Запас по бокам — под меч, наклонённый вперёд или отведённый назад
const OX = (FRAME.width - 32) / 2

export const PAL = {
  o: "#121116", // контур, нос
  K: "#2b2a33", // чёрный мех
  D: "#1d1c22", // чёрный мех, дальняя сторона
  k: "#4a4855", // блик на чёрном мехе
  W: "#e6e2da", // белый мех
  w: "#b3ada6", // тень на белом мехе
  E: "#fbf6ea", // блик в глазу
  S: "#d0877d", // шрам
  B: "#c48a52", // солома на свету
  A: "#a06a3c", // солома
  a: "#7a4c2b", // солома в тени
  b: "#573520", // швы плетения, край полей
  M: "#3c3e4f", // кимоно
  m: "#2a2b38", // кимоно в тени
  L: "#666a86", // кимоно на свету
  C: "#c49a58", // шарф
  c: "#94733f", // шарф в тени
  Q: "#e0bf80", // шарф на свету
  H: "#8f8f9e", // хакама
  h: "#6a6a79", // хакама в тени, дальняя штанина
  J: "#b6b6c4", // складки хакама на свету
  F: "#6b4430", // сандалии
  f: "#47291c", // тень сандалий
  T: STEEL.light, // рукоять меча, блик
  t: STEEL.base, // рукоять меча
  X: STEEL.dark, // рукоять меча, тень
  Z: "#effff2", // световой клинок, сердцевина
  Y: "#5ef06e", // световой клинок
  V: "#4fe06480", // свечение вокруг клинка, полупрозрачное
}

const FW = FRAME.width
const FH = FRAME.height

const { Layer, composite } = frameLayers(FW, FH, OX)

// Шляпа-каса 26×7: соломенный конус, к полям положе. Свет справа сверху,
// плетение — радиальные швы
const HAT_HALF = [2, 3, 5, 7, 9, 11, 13]
function hatPart(x, y) {
  const layer = new Layer()
  const cx = 16 + x
  HAT_HALF.forEach((hw, r) => {
    const brim = r === HAT_HALF.length - 1
    for (let i = -hw; i < hw; i++) {
      const u = (i + 0.5) / hw // -1 слева … 1 справа
      let c = u < -0.3 ? "a" : u > 0.15 ? "B" : "A"
      for (const seam of [-0.6, 0.05, 0.62])
        if (Math.abs(u - seam) * hw < 0.5) c = c === "B" ? "A" : "b"
      if (brim) c = u > 0.15 ? "A" : "b"
      layer.set(cx + i, 2 + y + r, c)
    }
  })
  return layer
}

// Голова 17×10 в три четверти, развёрнута по ходу движения. Ближнее пятно — капля у середины
// головы, уходит назад-вниз, по её заднему краю — шрам; дальнее пятно прижато к контуру.
// Нос — широкий чёрный треугольник под дальним глазом, морда чуть выступает за контур.
// Верхний ряд закрыт контуром полей шляпы, под ними тень, из неё блестят глаза. Свет справа
const FACE = [
  "wwwwwwwwwwwwwwww.",
  ".wwwKKKKwwwwKKKw.",
  "wwwKSKKEKwwwKEKK.",
  "wWWKSKKKKWWWWKKK.",
  "wWKKSKKWWWWWWWKKW",
  "wWWKSWWWWWWoooWWW",
  "wWWWSWWWWWWWoWWWW",
  ".wWWWWWWWWWWWWWW.",
  "..wwWWWWWWWWWWw..",
  "....wwwwwwwwww...",
]
// При попадании глаза зажмурены: без блика
const HURT_FACE = FACE.map((row) => row.replaceAll("E", "K"))
const headPart = (x, y, face = FACE) => new Layer().ascii(face, 8 + x, 9 + y)
// Ближнее ухо выглядывает из-под полей шляпы у затылка
const earPart = (x, y) =>
  new Layer().disc(6.5 + x, 11 + y, 2.4, "K").set(6 + x, 10 + y, "k")

// Торс 18×13: тёмное кимоно, на груди охристый шарф широким треугольником, внизу пояс хакама
const TORSO_SPAN = [
  [5, 12],
  [3, 14],
  [1, 16],
  [0, 17],
  [0, 17],
  [0, 17],
  [0, 17],
  [0, 17],
  [0, 17],
  [0, 17],
  [1, 16],
  [1, 16],
  [1, 16],
]
function torsoPart(x, y) {
  const layer = new Layer()
  const apex = 10 // острый конец шарфа сдвинут вправо: корпус в три четверти
  TORSO_SPAN.forEach(([from, to], r) => {
    for (let col = from; col <= to; col++) {
      let c = col < from + 3 ? "m" : col > to - 2 ? "L" : "M"
      // шарф: петля вокруг шеи и треугольник до середины живота
      const half = r <= 1 ? 4.6 : (8 - r) * 0.8
      if (r <= 8 && col >= apex - half && col <= apex + half)
        c = col < apex - 1 ? "c" : col > apex + 1 ? "Q" : "C"
      // складки кимоно продолжают края шарфа вниз
      if (r >= 6 && r <= 9 && col === apex + 3 + Math.floor((r - 6) / 2))
        c = "L"
      if (r >= 6 && r <= 9 && col === apex - 3 - Math.floor((r - 6) / 2))
        c = "m"
      if (r >= 10) c = r === 10 ? "h" : "H" // верх хакама с завязками
      layer.set(7 + x + col, 19 + y + r, c)
    }
  })
  return layer
}

/** Нога в хакама: широкая штанина от бедра до щиколотки, под ней сандалия */
function legPart(points, far) {
  const layer = new Layer().taper(points, 3.2, 4.3, far ? "h" : "H")
  const [hx, hy] = points[0]
  const [ax, ay] = points.at(-1)
  if (!far) {
    layer.pixelLine(hx + 1, hy + 3, ax + 1, ay + 1, "J")
    layer.pixelLine(hx - 1, hy + 4, ax - 2, ay + 1, "h")
  }
  layer.ascii(far ? ["ffff", "fffff"] : ["FFFF.", "FFFFf"], ax - 1, ay + 3) // носок вперёд
  return layer
}

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/** Кулак: чёрный мех с бликом */
const fist = (layer, hand) =>
  layer.disc(hand[0], hand[1], 1.5, "K").set(hand[0] + 1, hand[1] - 1, "k")

/**
 * Рукав от локтя до запястья, кисть и кулак. У дальней руки эта часть рисуется поверх торса:
 * при хвате двумя руками дальняя рука выходит из-за корпуса и тянется к рукояти перед животом
 */
function forearmPart(elbow, hand, far) {
  const layer = new Layer()
  const wrist = lerp(elbow, hand, 0.6)
  layer.line([wrist, hand], 1.2, "K") // кисть, видна между рукавом и кулаком
  // рукав со светлым краем сверху: иначе он и чёрный кулак тонут в тёмном кимоно
  const shade = ([x, y]) => [x - 0.6, y + 0.6]
  layer.line([elbow, wrist], 2, "L")
  layer.line(
    [shade(lerp(elbow, wrist, 0.1)), shade(wrist)],
    1.2,
    far ? "m" : "M",
  )
  return fist(layer, hand)
}

/**
 * Рука: широкий рукав кимоно от плеча до запястья, свисающий мешок рукава у локтя, кулак.
 * Ближний рукав со светлым краем сверху справа, иначе он сливается с тёмным кимоно
 */
function armPart(shoulder, elbow, hand, far) {
  const layer = new Layer()
  const sleeve = [elbow[0] - 0.5, elbow[1] + 1.5] // свисающий рукав
  layer.line([shoulder, elbow], 2.6, far ? "m" : "L")
  layer.disc(sleeve[0], sleeve[1], 2.3, far ? "m" : "L")
  if (!far) {
    const shade = ([x, y]) => [x - 0.7, y + 0.7]
    layer.line([shade(shoulder), shade(elbow)], 1.9, "M")
    layer.disc(...shade(sleeve), 1.6, "M")
  }
  for (const [key, c] of forearmPart(elbow, hand, far).px) layer.px.set(key, c)
  return layer
}

/**
 * Световой меч: grip — ближняя к клинку рука, angle — направление клинка в градусах
 * (0 — вперёд, 90 — вверх). Дальняя рука держит рукоять ниже. Рукоять — металл с чёрными
 * рёбрами хвата; клинок — белая сердцевина, зелёные края и свечение вместо контура
 */
function sword(grip, angle, length = 17) {
  const a = (angle * Math.PI) / 180
  const dir = [Math.cos(a), -Math.sin(a)]
  const perp = [-dir[1], dir[0]]
  const at = (k) => [grip[0] + dir[0] * k, grip[1] + dir[1] * k]
  const hilt = new Layer()
  for (let k = -7; k <= 1.5; k += 0.5) {
    const [x, y] = at(k)
    // навершие, светлый металл у дальней руки, чёрные рёбра хвата под ближней, металл у эмиттера
    const c =
      k <= -6.5 ? "X" : k < -2 ? (k % 1 === 0 ? "t" : "T") : k < 0 ? "K" : "T"
    hilt.set(x, y, c)
  }
  const [ex, ey] = at(2)
  hilt.set(ex, ey, "X").set(ex + perp[0], ey + perp[1], "X") // эмиттер чуть шире рукояти

  // клинок — капсула вдоль оси: цвет по расстоянию до оси, кончик скруглён сам
  const blade = new Layer({ edge: "V", soft: true })
  const from = 2.5
  const [bx, by] = at(from)
  const [tx, ty] = at(length)
  for (
    let y = Math.floor(Math.min(by, ty)) - 2;
    y <= Math.max(by, ty) + 2;
    y++
  ) {
    for (
      let x = Math.floor(Math.min(bx, tx)) - 2;
      x <= Math.max(bx, tx) + 2;
      x++
    ) {
      const k = (x - grip[0]) * dir[0] + (y - grip[1]) * dir[1]
      const kk = Math.min(Math.max(k, from), length)
      const d = Math.hypot(x - at(kk)[0], y - at(kk)[1])
      if (d <= 0.5) blade.set(x, y, "Z")
      else if (d <= 1.3) blade.set(x, y, "Y")
    }
  }
  return { hilt, blade, farHand: at(-4.5) }
}

// Плечи и бёдра без наклона и дыхания
const NEAR_SHOULDER = [22, 22]
const FAR_SHOULDER = [11, 22]
const FAR_HIP = [12, 33]
const NEAR_HIP = [20, 33]
const add = ([x, y], dx, dy) => [x + dx, y + dy]

const POSES = [
  // idle: стойка, меч обеими руками перед животом, клинок наклонён вперёд (52° от вертикали).
  // Дыхание — лёгкое приседание: бёдра ниже на 1 px, колени уходят вперёд, стопы на месте
  ...[0, 1].map((bob) => ({
    tag: "idle",
    ms: 450,
    bob,
    lean: 0,
    twoHanded: true,
    sword: { grip: [28, 29 + bob], angle: 38, length: 15 },
    nearElbow: [24, 26 + bob],
    farElbow: [18, 29 + bob],
    farLeg: bob ? [FAR_HIP, [12.5, 38], [10, 42]] : [FAR_HIP, [10, 42]],
    nearLeg: bob ? [NEAR_HIP, [22.5, 38], [22, 42]] : [NEAR_HIP, [22, 42]],
  })),
  // run: клинок в ближней руке опущен назад, дальняя рука работает
  {
    tag: "run",
    ms: 90,
    bob: 1,
    lean: 1,
    sword: { grip: [21, 32], angle: 196 },
    nearElbow: [23, 28],
    farElbow: [19, 26],
    farHand: [24, 25],
    farLeg: [FAR_HIP, [9, 39], [6, 41]],
    nearLeg: [NEAR_HIP, [24, 42]],
  },
  {
    tag: "run",
    ms: 90,
    bob: 0,
    lean: 1,
    sword: { grip: [22, 31], angle: 192 },
    nearElbow: [24, 27],
    farElbow: [16, 27],
    farHand: [20, 29],
    farLeg: [FAR_HIP, [15, 39], [12, 40]],
    nearLeg: [NEAR_HIP, [19, 42]],
  },
  {
    tag: "run",
    ms: 90,
    bob: 1,
    lean: 1,
    sword: { grip: [23, 32], angle: 200 },
    nearElbow: [24, 28],
    farElbow: [12, 27],
    farHand: [8, 30],
    farLeg: [FAR_HIP, [22, 42]],
    nearLeg: [NEAR_HIP, [14, 39], [9, 41]],
  },
  {
    tag: "run",
    ms: 90,
    bob: 0,
    lean: 1,
    sword: { grip: [22, 31], angle: 194 },
    nearElbow: [24, 27],
    farElbow: [15, 27],
    farHand: [17, 31],
    farLeg: [FAR_HIP, [13, 42]],
    nearLeg: [NEAR_HIP, [21, 39], [17, 40]],
  },
  // jump: восходящий удар обеими руками, колени поджаты
  {
    tag: "jump",
    ms: 100,
    bob: 0,
    lean: 0,
    twoHanded: true,
    sword: { grip: [26, 25], angle: 80, length: 15 },
    nearElbow: [26, 23],
    farElbow: [19, 27],
    farLeg: [FAR_HIP, [15, 39], [11, 40]],
    nearLeg: [NEAR_HIP, [24, 38], [21, 40]],
  },
  // fall: клинок в ближней руке, дальняя рука отведена назад для равновесия
  {
    tag: "fall",
    ms: 100,
    bob: 0,
    lean: 0,
    sword: { grip: [26, 26], angle: 84, length: 15 },
    nearElbow: [26, 22],
    farElbow: [7, 22],
    farHand: [4, 19],
    farLeg: [FAR_HIP, [10, 40], [9, 42]],
    nearLeg: [NEAR_HIP, [21, 40], [21, 41]],
  },
  // hurt: попадание отбрасывает героя назад — корпус откинут, глаза зажмурены, руки раскинуты:
  // ближняя с мечом вперёд-вниз, дальняя отлетает назад; ноги врозь
  {
    tag: "hurt",
    ms: 100,
    bob: 0,
    lean: -2,
    face: HURT_FACE,
    sword: { grip: [27, 30], angle: -25, length: 14 },
    nearElbow: [25, 26],
    farElbow: [7, 23],
    farHand: [3, 20],
    farLeg: [FAR_HIP, [8, 40], [5, 42]],
    nearLeg: [NEAR_HIP, [24, 40], [26, 42]],
  },
]

/** Лист кадров в одну строку и JSON в формате экспорта Aseprite (json-array, имена кадров "0", "1", …) */
export function buildHero() {
  const img = new Img(FW * POSES.length, FH)
  const clipped = []
  POSES.forEach((p, i) => {
    const { bob, lean } = p
    const saber = sword(p.sword.grip, p.sword.angle, p.sword.length)
    // если дальняя рука не задана, она держит рукоять ниже ближней
    const farHand = p.farHand ?? saber.farHand
    // бёдра опускаются вместе с корпусом, стопы стоят: приседание — за счёт ног
    const hips = (leg) => [add(leg[0], lean, bob), ...leg.slice(1)]
    const { frame, clipped: out } = composite([
      legPart(hips(p.farLeg), true),
      legPart(hips(p.nearLeg), false),
      // дальняя рука за торсом; при хвате двумя руками её предплечье с кулаком — поверх
      armPart(add(FAR_SHOULDER, lean, bob), p.farElbow, farHand, true),
      torsoPart(lean, bob),
      earPart(lean, bob),
      headPart(lean, bob, p.face),
      hatPart(lean, bob),
      ...(p.twoHanded ? [forearmPart(p.farElbow, farHand, true)] : []),
      // рукоять поверх дальнего кулака: сквозь него виден металл, кулаки не сливаются
      saber.hilt,
      armPart(add(NEAR_SHOULDER, lean, bob), p.nearElbow, p.sword.grip, false),
      // клинок перед рукавом: меч держат перед собой
      saber.blade,
    ])
    if (out) clipped.push(`${p.tag} (кадр ${i})`)
    for (const [key, c] of frame)
      img.set((key % FW) + i * FW, Math.floor(key / FW), PAL[c])
  })
  // обрезанный краем кадра клинок, его свечение или шляпа на глаз почти незаметны, поэтому сборка падает
  if (clipped.length)
    throw new Error(
      `hero: детали выходят за кадр ${FW}×${FH}: ${clipped.join(", ")}`,
    )

  return { img, json: asepriteJson(POSES, FW, FH, "hero.png") }
}
