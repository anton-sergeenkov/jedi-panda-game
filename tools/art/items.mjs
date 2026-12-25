// Предметы из ящиков: сердце, щит (неуязвимость от оружия) и сюрикен. Висят над самой землёй,
// покачиваются и слабо светятся: так их видно в траве и среди обломков. Последний тег, take, —
// блёстки на месте взятого предмета
import { Img, asepriteJson } from "./lib.mjs"
import { INK, RED } from "./palette.mjs"
import { drawShuriken } from "./shuriken.mjs"

const FRAME = { width: 26, height: 28 }
/** Середина предмета в кадре: 13 px над землёй */
const CENTER = { x: 13, y: 14 }

const HEART = [
  "..RRR...QQQ..",
  ".RRRRR.QQQQQ.",
  "RRRRRRRQQWWQQ",
  "RRRRRRRQQQWQQ",
  "RRRRRRRRQQQQQ",
  "rRRRRRRRRQQQR",
  ".rRRRRRRRRRR.",
  "..rRRRRRRRR..",
  "...rRRRRRR...",
  "....rRRRR....",
  ".....rRR.....",
  "......r......",
]
// Щит в цветах доспеха панды: зелёный с золотым краем, на нём золотой отпечаток лапы
const SHIELD = [
  ".....GGH.....",
  "..GGGLLLHHH..",
  "GGJLLLLLLllHH",
  "GJJLGLLLGLlLH",
  "GJJLGLLLGLLLH",
  "GJGLLLLLLLGLH",
  "GJGLLGGGLLGLH",
  "GJJLGGGGGLLLH",
  "GJJJGGGGGLLLG",
  ".GJJJGLGLLLG.",
  ".GJJJJLLLLLG.",
  "..GJJJJLLLG..",
  "...GGJJJGG...",
  ".....GGG.....",
]
const TONES = {
  R: RED.base,
  r: RED.dark,
  Q: RED.light,
  W: "#f3d6c8",
  G: "#d9a842",
  H: "#f7dc8c",
  J: "#2f6654",
  L: "#45876d",
  l: "#76b08c",
}

const rows = (table) => (img, y) => {
  const x = CENTER.x - Math.floor(table[0].length / 2)
  const top = y - Math.floor(table.length / 2)
  const item = new Img(img.w, img.h)
  table.forEach((row, j) =>
    [...row].forEach((c, i) => c !== "." && item.set(x + i, top + j, TONES[c])),
  )
  img.blit(item.outline(INK), 0, 0)
}

/** Предметы: tag — имя из src/game/logic/loot.ts, glow — цвет свечения, glint — где вспыхивает блик */
const ITEMS = [
  { tag: "heart", draw: rows(HEART), glow: "#ff5a48", glint: [4, -5] },
  { tag: "shield", draw: rows(SHIELD), glow: "#ffcf5a", glint: [4, -4] },
  {
    tag: "shuriken",
    draw: (img, y) => drawShuriken(img, [CENTER.x, y], 22.5),
    glow: "#a9c8ff",
    glint: [2, -5],
  },
]
/** Покачивание: на сколько предмет поднят в кадре; glint — длина лучей блика */
const BOB = [
  { lift: 0, ms: 180 },
  { lift: 1, ms: 140 },
  { lift: 2, ms: 180, glint: 1 },
  { lift: 2, ms: 90, glint: 2 },
  { lift: 1, ms: 140, glint: 1 },
]

/** Крестик-блёстка: size — длина лучей */
function sparkle(img, x, y, size, color) {
  img.set(x, y, "#ffffff")
  for (let k = 1; k <= size; k++)
    for (const [dx, dy] of [
      [k, 0],
      [-k, 0],
      [0, k],
      [0, -k],
    ])
      img.set(x + dx, y + dy, k === size ? color : "#ffffff")
}

function drawItem({ draw, glow, glint }, bob) {
  const img = new Img(FRAME.width, FRAME.height)
  const y = CENTER.y - bob.lift
  for (let py = 0; py < FRAME.height; py++)
    for (let px = 0; px < FRAME.width; px++) {
      const d = Math.hypot(px - CENTER.x, py - y)
      if (d <= 12.4)
        img.set(px, py, glow + (d > 10.4 ? "16" : d > 8.4 ? "28" : "40"))
    }
  draw(img, y)
  if (bob.glint)
    sparkle(img, CENTER.x + glint[0], y + glint[1], bob.glint, "#fff3cf")
  return img
}

/** Блёстки разлетаются от предмета: из середины, поднимаясь и угасая */
const SPARKLES = 7
const TAKE = [
  { r: 3, size: 2, ms: 45 },
  { r: 6, size: 2, ms: 50 },
  { r: 9, size: 1, ms: 60 },
  { r: 11, size: 1, ms: 60 },
  { r: 12, size: 0, ms: 70 },
]
function drawTake({ r, size }) {
  const img = new Img(FRAME.width, FRAME.height)
  for (let i = 0; i < SPARKLES; i++) {
    const a = ((i + 0.25) / SPARKLES) * Math.PI * 2
    const k = i % 2 ? 1 : 0.7
    sparkle(
      img,
      CENTER.x + Math.cos(a) * r * k,
      CENTER.y - Math.sin(a) * r * k * 0.9 - r * 0.1,
      size,
      "#ffe6a0",
    )
  }
  return img
}

/** Лист кадров в одну строку и JSON в формате экспорта Aseprite */
export function buildItems() {
  const { width, height } = FRAME
  const frames = [
    ...ITEMS.flatMap((item) =>
      BOB.map((bob) => ({
        tag: item.tag,
        ms: bob.ms,
        picture: drawItem(item, bob),
      })),
    ),
    ...TAKE.map((take) => ({
      tag: "take",
      ms: take.ms,
      picture: drawTake(take),
    })),
  ]
  const img = new Img(width * frames.length, height)
  frames.forEach(({ picture }, i) => img.blit(picture, i * width, 0))
  return { img, json: asepriteJson(frames, width, height, "items.png") }
}
