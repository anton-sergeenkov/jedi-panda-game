// Разбойник: противник, который кидает кинжалы. Плащ с капюшоном закрывает голову,
// из темноты капюшона горят только глаза. Кадры 48×48, фигура по центру, смотрит вправо.
// Кадр собирается из частей, как у героя (frameLayers в lib.mjs)
import { Img, asepriteJson, frameLayers } from "./lib.mjs"
import { RED, ROPE, STEEL } from "./palette.mjs"

export const FRAME = { width: 48, height: 48 }

// Координаты частей — для фигуры шириной 32 px, в кадре 48 она сдвинута на OX.
// Запас по бокам — под руку с кинжалом, отведённую назад или выброшенную вперёд
const OX = (FRAME.width - 32) / 2
const FW = FRAME.width
const FH = FRAME.height

export const PAL = {
  o: "#121116", // контур
  C: "#383140", // плащ
  c: "#26212b", // плащ в тени
  L: "#554b5c", // плащ на свету
  l: "#7a6c7e", // кромка под луной
  n: "#09070a", // темнота в капюшоне
  N: "#1b151d", // край темноты
  E: "#ffe3c8", // глаз, раскалённая сердцевина
  e: "#ff5a36", // глаз
  g: "#a8261e", // отсвет глаз
  S: RED.base, // шарф
  s: RED.dark,
  Q: RED.light,
  W: "#3b3236", // обмотки на ногах и кистях
  w: "#262024", // обмотки в тени
  U: "#5a4d52", // обмотки на свету
  F: "#2a1d18", // сандалии
  R: ROPE.base, // верёвочный пояс
  r: ROPE.shade,
  T: STEEL.light, // кинжал
  t: STEEL.base,
  X: STEEL.dark,
  H: RED.dark, // обмотка рукояти кинжала
}

const { Layer, composite } = frameLayers(FW, FH, OX)

/** Цвет ткани по доле ширины u (0 — левый край, 1 — правый): свет луны справа */
const cloth = (u) => (u < 0.22 ? "c" : u > 0.9 ? "l" : u > 0.78 ? "L" : "C")

// Капюшон 13×13 смотрит вправо: острый конец свисает назад, спереди — тёмный проём.
// Глаза дорисовывает eyes()
const HOOD = [
  "...cc........",
  "..cCCc.......",
  "..cCCCcc.....",
  ".cCCCCCCCc...",
  ".cCCCCCCCCCl.",
  "cCCCCCNNNNCLl",
  "cCCCCNnnnnNLl",
  "cCCCNnnnnnnNl",
  "cCCCNnnnnnnNl",
  "cCCCNnnnnnnNl",
  ".cCCCNnnnnNLl",
  ".ccCCCNNNNCL.",
  "..ccCCCCCCL..",
]
const hoodPart = (x, y) => new Layer().ascii(HOOD, 10 + x, 3 + y)

/** Глаза-угли в темноте капюшона, хмурые: внутренние концы ниже. flare — вспышка перед броском */
function eyes(x, y, flare) {
  const layer = new Layer({ edge: "n" })
  const px = (ex, ey, c) => layer.set(10 + x + ex, 3 + y + ey, c)
  // дальний глаз левее, ближний правее: голова в три четверти
  px(5, 8, "e")
  px(6, 9, "E")
  px(9, 9, "E")
  px(10, 8, "e")
  if (flare) {
    px(5, 9, "e")
    px(6, 8, "E")
    px(9, 8, "E")
    px(10, 9, "e")
    px(6, 10, "g")
    px(9, 10, "g")
  }
  return layer
}

/** Конец шарфа вьётся за спиной; wave — волна (0 или 1) */
function scarfTailPart(x, y, wave) {
  const tail = wave
    ? [
        [12, 16],
        [9, 17],
        [6, 17],
        [3, 19],
      ]
    : [
        [12, 16],
        [9, 18],
        [6, 19],
        [3, 20],
      ]
  return new Layer().line(
    tail.map(([tx, ty]) => [tx + x, ty + y]),
    0.8,
    "S",
  )
}

/** Шарф на шее, между капюшоном и накидкой. Лицо не закрывает: из-под капюшона видны только глаза */
function scarfPart(x, y) {
  const layer = new Layer()
  for (let col = 13; col <= 21; col++)
    layer.set(col + x, 16 + y, col > 18 ? "Q" : "S").set(col + x, 17 + y, "s")
  return layer
}

/** Накидка на плечах с рваным краем: делит тёмную фигуру на капюшон, плечи и плащ */
function mantlePart(x, y) {
  const layer = new Layer()
  for (let r = 0; r <= 6; r++) {
    const l = Math.round(11.5 - r * 0.55 + x)
    const rr = Math.round(21.5 + r * 0.5 + x)
    for (let col = l; col <= rr; col++) {
      if (r === 6 && col % 3 === 0) continue // рваный край
      if (r === 5 && col % 3 === 0 && col % 2 === 0) continue
      layer.set(col, 16 + y + r, cloth((col - l) / (rr - l)))
    }
  }
  return layer
}

// Плащ от плеч до голени, книзу шире, низ рваный. Складка посередине, правый край на свету
function cloakPart(x, y, sway) {
  const top = 19 + y
  const hem = 40 + y
  const layer = new Layer()
  const left = (r) => 10.5 - (r - top) * 0.2 + x
  const right = (r) => 21.5 + (r - top) * 0.17 + x
  for (let r = top; r <= hem; r++) {
    const l = Math.round(left(r) - (r > hem - 7 ? sway : 0))
    const rr = Math.round(right(r))
    for (let col = l; col <= rr; col++) {
      // рваный низ: зубцы разной длины
      const tooth = (col * 7 + sway * 3) % 5
      if (r >= hem - 1 && tooth < (r === hem ? 3 : 1)) continue
      let c = cloth((col - l) / (rr - l))
      if (r > top + 3 && Math.abs(col - (l + rr) / 2 - 1) < 0.5) c = "c" // складка
      layer.set(col, r, c)
    }
  }
  return layer
}

/** Нога в обмотках до щиколотки и сандалия носком вперёд */
function legPart(hipX, footX, y, far) {
  const layer = new Layer()
  layer.line(
    [
      [hipX, 37 + y],
      [footX, 44],
    ],
    1.3,
    far ? "w" : "W",
  )
  if (!far) layer.set(footX + 1, 41, "U").set(footX, 43, "U")
  layer.ascii(far ? ["FFF"] : ["FFFF"], footX - 1, 45)
  return layer
}

/**
 * Рука в рукаве плаща и кисть в обмотках. Рукав со светлым краем сверху: иначе тёмная
 * рука тонет в тёмном плаще. dagger — направление кинжала в руке в градусах (0 — вперёд, 90 — вверх)
 */
function armPart(shoulder, elbow, hand, dagger) {
  const layer = new Layer()
  const wrist = [
    elbow[0] + (hand[0] - elbow[0]) * 0.7,
    elbow[1] + (hand[1] - elbow[1]) * 0.7,
  ]
  layer.line([shoulder, elbow, wrist], 1.8, "L")
  const shade = ([px, py]) => [px - 0.5, py + 0.7]
  layer.line([shade(shoulder), shade(elbow), shade(wrist)], 1.4, "C")
  layer.disc(hand[0], hand[1], 1.2, "W").set(hand[0] + 1, hand[1] - 1, "U")
  if (dagger === undefined) return { arm: layer }
  // кинжал: обмотанная рукоять, гарда, клинок со светлой кромкой
  const a = (dagger * Math.PI) / 180
  const dir = [Math.cos(a), -Math.sin(a)]
  const knife = new Layer()
  for (let k = 1; k <= 7; k++) {
    const c = k <= 2 ? "H" : k === 3 ? "X" : k === 7 ? "t" : "T"
    knife.set(hand[0] + dir[0] * k, hand[1] + dir[1] * k, c)
  }
  return { arm: layer, knife }
}

/** Верёвочный пояс поверх плаща */
function beltPart(x, y) {
  const layer = new Layer({ edge: "c" })
  for (let col = 11; col <= 21; col++)
    layer.set(col + x, 29 + y, col % 3 ? "R" : "r")
  layer.set(19 + x, 30 + y, "R").set(19 + x, 31 + y, "r") // свисающий конец
  return layer
}

const POSES = [
  // idle: стоит, кинжал в опущенной ближней руке; плащ и шарф чуть колышутся
  ...[0, 1].map((sway) => ({
    tag: "idle",
    ms: 520,
    sway,
    lean: 0,
    bob: sway,
    arm: { shoulder: [20, 20], elbow: [22, 25], hand: [23, 30], dagger: -80 },
  })),
  // windup: замах — рука с кинжалом отведена назад и вверх, глаза вспыхивают
  {
    tag: "windup",
    ms: 100,
    sway: 1,
    lean: -1,
    bob: 0,
    flare: true,
    arm: { shoulder: [19, 20], elbow: [13, 18], hand: [8, 15], dagger: 80 },
  },
  // throw: бросок — рука выброшена вперёд, кинжал уже летит
  {
    tag: "throw",
    ms: 120,
    sway: 0,
    lean: 1,
    bob: 0,
    flare: true,
    arm: { shoulder: [20, 20], elbow: [25, 20], hand: [30, 20] },
  },
  {
    tag: "throw",
    ms: 180,
    sway: 0,
    lean: 1,
    bob: 1,
    arm: { shoulder: [20, 20], elbow: [24, 23], hand: [27, 27] },
  },
]

/** Лист кадров в одну строку и JSON в формате экспорта Aseprite */
export function buildBandit() {
  const img = new Img(FW * POSES.length, FH)
  const clipped = []
  POSES.forEach((p, i) => {
    const { lean, bob } = p
    const { arm, knife } = armPart(
      p.arm.shoulder,
      p.arm.elbow,
      p.arm.hand,
      p.arm.dagger,
    )
    const { frame, clipped: out } = composite([
      scarfTailPart(lean, bob, p.sway),
      legPart(13 + lean, 12, bob, true),
      legPart(19 + lean, 19, bob, false),
      cloakPart(lean, bob, p.sway),
      beltPart(lean, bob),
      mantlePart(lean, bob),
      hoodPart(lean, bob),
      scarfPart(lean, bob),
      eyes(lean, bob, p.flare),
      // кинжал за кистью: кулак сжимает рукоять
      ...(knife ? [knife] : []),
      arm,
    ])
    if (out) clipped.push(`${p.tag} (кадр ${i})`)
    for (const [key, c] of frame)
      img.set((key % FW) + i * FW, Math.floor(key / FW), PAL[c])
  })
  // обрезанные краем кадра кинжал или рука на глаз почти незаметны, поэтому сборка падает
  if (clipped.length)
    throw new Error(
      `bandit: детали выходят за кадр ${FW}×${FH}: ${clipped.join(", ")}`,
    )
  return { img, json: asepriteJson(POSES, FW, FH, "bandit.png") }
}

// ---------- кинжал в полёте ----------

export const DAGGER = { width: 14, height: 7 }

/**
 * Летящий кинжал-кунай остриём вправо: кольцо на конце, обмотанная рукоять, клинок-лист
 * со светлой кромкой. Яркая сталь с тёмным контуром видна и на светлом тумане, и на тёмной земле
 */
export function buildDagger() {
  const { width: w, height: h } = DAGGER
  const { Layer: Part, composite: compose } = frameLayers(w, h)
  const ring = new Part().ascii(["XX", "..", "XX"], 1, 2).set(0, 3, "X")
  const handle = new Part().ascii(["HsHs"], 3, 3)
  const blade = new Part()
    .ascii(["TTT..", "TTTTT", "ttt.."], 7, 2)
    .set(12, 3, "t")
  const { frame } = compose([ring, handle, blade])
  const img = new Img(w, h)
  for (const [key, c] of frame) img.set(key % w, Math.floor(key / w), PAL[c])
  return img
}
