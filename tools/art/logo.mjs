// Логотип: эмблема-мон (красный круг, катана, голова панды) и надпись JEDI PANDA.
// Иконка сайта — отдельная и проще эмблемы: скрещённые катана и световой меч
import { SABER } from "./hero.mjs"
import { Img, enlarge } from "./lib.mjs"
import { BONE, GOLD, INK, LACQUER, RED, SKY, STEEL } from "./palette.mjs"

const FUR = {
  black: "#2b2a33",
  rim: "#4a4855",
  white: "#eeeae0",
  shade: "#c4bcae",
  scar: "#d0877d",
}
const TEXT = { light: "#f3ede0", base: "#ddd3bf", shade: "#b5a98f" }

/** Слой, который потом обводится контуром и кладётся поверх предыдущих */
function part(w, h, draw) {
  const img = new Img(w, h)
  draw(img)
  return img.outline(INK)
}

function ellipse(img, cx, cy, rx, ry, angle, color) {
  const a = (angle * Math.PI) / 180
  const r = Math.max(rx, ry)
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const dx = x - cx
      const dy = y - cy
      const u = dx * Math.cos(a) + dy * Math.sin(a)
      const v = -dx * Math.sin(a) + dy * Math.cos(a)
      if ((u * u) / (rx * rx) + (v * v) / (ry * ry) <= 1) img.set(x, y, color)
    }
  }
}

// ---------- эмблема ----------

export function buildEmblem() {
  const S = 32
  const out = new Img(S, S)
  const cx = 16
  const cy = 16

  // красный круг с бликом справа сверху и тенью слева снизу
  out.blit(
    part(S, S, (t) => {
      t.disc(cx, cy, 13.7, RED.base)
      for (let y = 0; y < S; y++) {
        for (let x = 0; x < S; x++) {
          const d = Math.hypot(x - cx, y - cy)
          if (d > 13.71 || d < 12.4) continue
          const side = (x - cx - (y - cy)) / 14
          if (side > 0.45) t.set(x, y, RED.light)
          else if (side < -0.3) t.set(x, y, RED.dark)
        }
      }
    }),
    0,
    0,
  )

  // катана поверх круга, но под мордой: рукоять слева внизу, остриё справа вверху
  out.blit(
    part(S, S, (t) => {
      for (let i = 0; i < 5; i++) {
        t.set(2 + i, 29 - i, i % 2 ? STEEL.dark : LACQUER.base)
        t.set(3 + i, 29 - i, i % 2 ? LACQUER.base : TEXT.base)
      }
      t.set(1, 30, GOLD.base)
      t.line(6, 26, 9, 23, GOLD.base) // цуба
      t.line(9, 23, 29, 3, STEEL.light)
      t.line(9, 22, 28, 3, STEEL.base)
    }),
    0,
    0,
  )

  // уши, левое рваное
  const ears = part(S, S, (t) => {
    t.disc(9.5, 11, 3, FUR.black)
    t.disc(22.5, 11, 3, FUR.black)
    t.set(9, 10, FUR.rim).set(22, 10, FUR.rim)
  })
  // вырез в верхнем крае левого уха — после обводки, иначе контур зальёт его обратно
  ears.clear(8, 8).clear(9, 8).set(8, 9, INK).set(9, 9, INK)
  out.blit(ears, 0, 0)

  // морда
  out.blit(
    part(S, S, (t) => {
      ellipse(t, cx, 18, 8.6, 7, 0, FUR.white)
      for (let x = 8; x <= 24; x++) {
        if (t.isSet(x, 25)) t.set(x, 25, FUR.shade)
        if (t.isSet(x, 24) && (x < 11 || x > 21)) t.set(x, 24, FUR.shade)
      }
      // пятна у глаз — капли, опущенные наружу
      ellipse(t, 11.8, 18.2, 3, 2.1, 32, FUR.black)
      ellipse(t, 20.2, 18.2, 3, 2.1, -32, FUR.black)
      // хмурые глаза: щёлки с бликом, внутренний край ниже
      t.set(11, 18, FUR.white).set(12, 19, "#f6f2e8")
      t.set(21, 18, FUR.white).set(20, 19, "#f6f2e8")
      // шрам через левый глаз
      t.set(11, 13, FUR.scar)
        .set(11, 14, FUR.scar)
        .set(11, 15, FUR.scar)
        .set(10, 21, FUR.scar)
      // нос и рот
      t.set(15, 21, INK).set(16, 21, INK).set(17, 21, INK).set(16, 22, INK)
      t.set(16, 23, FUR.shade).set(15, 23, FUR.shade).set(17, 23, FUR.shade)
    }),
    0,
    0,
  )
  return out
}

// ---------- шрифт надписи ----------

const BIG = {
  J: [
    "..######",
    "..######",
    ".....###",
    ".....###",
    ".....###",
    ".....###",
    "###..###",
    "###..###",
    "########",
    ".######.",
  ],
  E: [
    "########",
    "########",
    "###.....",
    "###.....",
    "#######.",
    "#######.",
    "###.....",
    "###.....",
    "########",
    "########",
  ],
  D: [
    "#######.",
    "########",
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "########",
    "#######.",
  ],
  I: ["###", "###", "###", "###", "###", "###", "###", "###", "###", "###"],
  S: [
    ".#######",
    "########",
    "###.....",
    "###.....",
    "#######.",
    ".#######",
    ".....###",
    ".....###",
    "########",
    "#######.",
  ],
  A: [
    "..####..",
    ".######.",
    "###..###",
    "###..###",
    "###..###",
    "########",
    "########",
    "###..###",
    "###..###",
    "###..###",
  ],
  M: [
    "##.....##",
    "###...###",
    "####.####",
    "#########",
    "###.#.###",
    "###...###",
    "###...###",
    "###...###",
    "###...###",
    "###...###",
  ],
  U: [
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "########",
    ".######.",
  ],
  R: [
    "#######.",
    "########",
    "###..###",
    "###..###",
    "###..###",
    "#######.",
    "#######.",
    "###.###.",
    "###..###",
    "###..###",
  ],
  O: [
    ".######.",
    "########",
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "###..###",
    "########",
    ".######.",
  ],
}

const SMALL = {
  P: ["#####.", "######", "##..##", "######", "#####.", "##....", "##...."],
  A: [".####.", "######", "##..##", "######", "######", "##..##", "##..##"],
  N: ["##..##", "###.##", "######", "######", "##.###", "##..##", "##..##"],
  D: ["#####.", "######", "##..##", "##..##", "##..##", "######", "#####."],
}

function textWidth(font, text, gap) {
  return [...text].reduce(
    (w, ch, i) => w + font[ch][0].length + (i ? gap : 0),
    0,
  )
}

/** Надпись: заливка по строкам (светлый верх, тёмный низ), тень и контур */
function lettering(font, text, gap, colorAt, shadow) {
  const height = font[text[0]].length
  const w = textWidth(font, text, gap) + 3
  const h = height + 3
  const fill = new Img(w, h)
  let x = 1
  for (const ch of text) {
    font[ch].forEach((row, y) =>
      [...row].forEach(
        (c, i) =>
          c === "#" && fill.set(x + i, 1 + y, colorAt(y / (height - 1))),
      ),
    )
    x += font[ch][0].length + gap
  }
  const out = new Img(w, h)
  if (shadow) {
    // тень на 1 px вправо-вниз
    for (let y = 0; y < h; y++)
      for (let i = 0; i < w; i++)
        if (fill.isSet(i, y)) out.set(i + 1, y + 1, shadow)
  }
  out.blit(fill, 0, 0)
  return out.outline(INK)
}

// ---------- сборка ----------

export function buildLogo() {
  const emblem = buildEmblem()
  const title = lettering(
    BIG,
    "JEDI",
    3,
    (k) => (k < 0.35 ? TEXT.light : k < 0.75 ? TEXT.base : TEXT.shade),
    RED.dark,
  )
  const subtitle = lettering(
    SMALL,
    "PANDA",
    3,
    (k) => (k < 0.4 ? RED.light : RED.base),
    null,
  )

  // заголовок и подзаголовок центрируются по более широкому из них
  const textX = 36
  const textW = Math.max(title.w, subtitle.w)
  const width = textX + textW + 1
  const height = 34
  const logo = new Img(width, height)
  logo.blit(emblem, 1, 1)
  logo.blit(title, textX + Math.round((textW - title.w) / 2), 2)

  // под заголовком — катана, лежащая горизонтально
  const lineY = 19
  const blade = part(width, height, (t) => {
    for (let x = textX + 1; x < textX + 6; x++)
      t.set(x, lineY, x % 2 ? LACQUER.base : TEXT.base)
    t.set(textX + 6, lineY - 1, GOLD.base)
      .set(textX + 6, lineY, GOLD.base)
      .set(textX + 6, lineY + 1, GOLD.base)
    for (let x = textX + 7; x < width - 3; x++) t.set(x, lineY, STEEL.light)
    t.set(width - 3, lineY, STEEL.base)
  })
  logo.blit(blade, 0, 0)

  logo.blit(subtitle, textX + Math.round((textW - subtitle.w) / 2), 22)
  return logo
}

// ---------- иконка сайта ----------

// Скрещённые мечи рукоятями вниз, на сетке 16×16, по пикселю: катана остриём влево вверх,
// световой меч поверх неё — остриём вправо вверх. Во вкладке браузера иконка занимает 16 px
// (на Retina — 32), поэтому только крупные формы. Без фона: крест в круге читается как знак
// «запрещено» — так было с эмблемой
const ICON_COLORS = {
  o: INK, // контур катаны и рукояти меча
  s: STEEL.light, // сталь на свету
  t: STEEL.base, // сталь
  d: STEEL.dark, // рёбра и эмиттер рукояти меча
  g: GOLD.base, // цуба
  G: GOLD.shade, // цуба в тени
  h: LACQUER.light, // оплётка рукояти катаны, навершие
  H: BONE.base, // ромбы оплётки
  Z: SABER.core, // световой клинок, сердцевина — как у героя
  Y: SABER.edge, // световой клинок
  // Ободок клинка вместо полупрозрачного свечения: в 16 px свечение размывает клинок
  // в зелёное пятно. На светлой вкладке ободок работает как контур, на тёмной — как свечение
  q: "#2f9a45",
}
const ICON = [
  ".o...........qq.",
  "oso.........qYYq",
  "otso.......qYZYq",
  ".otso.....qYZYq.",
  "..otso...qYZYq..",
  "...otso.qYZYq...",
  "....otsqYZYq....",
  ".....otYZYq.....",
  ".....qYZYqgo....",
  ".....oddqgo.....",
  "....otsoGhHo....",
  "...oddo.ooHho...",
  "..otso....ohHo..",
  ".oddo......oHho.",
  "otso........ohho",
  ".oo..........oo.",
]

/** Иконка сайта 16×16 */
export function buildIcon() {
  const icon = new Img(16, 16)
  ICON.forEach((row, y) =>
    [...row].forEach((c, x) => c !== "." && icon.set(x, y, ICON_COLORS[c])),
  )
  return icon
}

/** Иконка для iOS 180×180: иконка сайта ×10 на тёмном небе */
export function buildTouchIcon() {
  const icon = new Img(180, 180)
  icon.rect(0, 0, 180, 180, SKY[0])
  return icon.blit(enlarge(buildIcon(), 10), 10, 10)
}
