// Контрольная точка — каменный фонарь в воротах. Погашен, пока герой не прошёл мимо, потом
// горит зелёным, как световой меч: так его не спутать с обычными фонарями уровня, у них огонь тёплый
import { SABER } from "./hero.mjs"
import { Img, asepriteJson } from "./lib.mjs"
import { INK, MOSS, STONE } from "./palette.mjs"

const FRAME = { width: 48, height: 48 }
/** Левый верхний угол фонаря в кадре: стоит по центру, на нижнем крае */
const AT = { x: 14, y: 8 }
/** Окошко с огнём внутри фонаря */
const WINDOW = { x: 6, y: 13, width: 8, height: 7 }

const LANTERN = [
  ".........hl.........",
  "........lbbl........",
  "........dbbl........",
  ".........bb.........",
  "........mbll........",
  "......mMbbblll......",
  "....mMMbbbbbllll....",
  "h..bbbbbbbbbbbllll.h",
  "bbbbbbbbbbbbbbbbllll",
  "dbbbbbbbbbbbbbbbbbbl",
  "..dddddddddddddddd..",
  "....dbbbbbbbbbbl....",
  "....dbddddddddbl....",
  "....db........bl....",
  "....db........bl....",
  "....db........bl....",
  "....db........bl....",
  "....db........bl....",
  "....db........bl....",
  "....db........bl....",
  "....dbllllllllbl....",
  "...dbbbbbbbbbbbbl...",
  "...ddbbbbbbbbbbll...",
  ".....dddddddddd.....",
  ".......dbbbbl.......",
  ".......dbbbbl.......",
  ".......dbbbbl.......",
  "......ddbbbbll......",
  ".......dbbbbl.......",
  ".......dbbbbl.......",
  ".......dbbbml.......",
  ".......dbbbMl.......",
  ".......dbbbbl.......",
  ".....dbbbbbbbbl.....",
  "....dbbbbbbbbbbl....",
  "..ddbbbbbbbbbbbbll..",
  "..mddbbbbbbbbbbbbl..",
  ".mMmdddddddddddddd..",
  ".dddddddddddddddddd.",
]
const TONES = {
  h: STONE.high,
  l: STONE.light,
  b: STONE.base,
  d: STONE.dark,
  m: MOSS.base,
  M: MOSS.light,
}

// Огонь в окошке 8×7: W — сердцевина, g — пламя, G — отсвет на стенках, точка — темнота
const FIRE = {
  off: Array(7).fill("........"),
  spark: [
    "........",
    "........",
    "........",
    "...GG...",
    "..GggG..",
    "..GggG..",
    "...GG...",
  ],
  flash: [
    "GggggggG",
    "ggWWWWgg",
    "gWWWWWWg",
    "gWWWWWWg",
    "gWWWWWWg",
    "ggWWWWgg",
    "GggggggG",
  ],
  a: [
    "GG.gGGGG",
    "GGGggGGG",
    "GGggggGG",
    "GggWggGG",
    "GggWWggG",
    "GggWWggG",
    "GGggggGG",
  ],
  b: [
    "GGGGg.GG",
    "GGGggGGG",
    "GGggggGG",
    "GGgWWggG",
    "GggWWggG",
    "GggWWggG",
    "GGggggGG",
  ],
  c: [
    "GGGG.GGG",
    "GGGgGGGG",
    "GGgggGGG",
    "GGggggGG",
    "GggWWggG",
    "GggWWggG",
    "GGggggGG",
  ],
}
const FIRE_TONES = {
  W: SABER.core,
  g: SABER.edge,
  G: "#1f6b3a",
  ".": STONE.mortar,
}

/** Кадры: огонь, радиус зарева вокруг окошка, длительность */
const FRAMES = [
  { tag: "off", fire: "off", glow: 0, ms: 100 },
  { tag: "light", fire: "spark", glow: 8, ms: 70 },
  { tag: "light", fire: "flash", glow: 20, ms: 90 },
  { tag: "light", fire: "flash", glow: 23, ms: 70 },
  { tag: "light", fire: "b", glow: 19, ms: 90 },
  { tag: "lit", fire: "a", glow: 16, ms: 140 },
  { tag: "lit", fire: "b", glow: 17, ms: 120 },
  { tag: "lit", fire: "c", glow: 15, ms: 150 },
  { tag: "lit", fire: "b", glow: 16, ms: 120 },
]

function drawFrame({ fire, glow }) {
  const lantern = new Img(FRAME.width, FRAME.height)
  LANTERN.forEach((row, y) =>
    [...row].forEach(
      (c, x) => c !== "." && lantern.set(AT.x + x, AT.y + y, TONES[c]),
    ),
  )
  FIRE[fire].forEach((row, y) =>
    [...row].forEach((c, x) =>
      lantern.set(AT.x + WINDOW.x + x, AT.y + WINDOW.y + y, FIRE_TONES[c]),
    ),
  )
  lantern.outline(INK)

  // зарево — ступенями прозрачности вокруг окошка, позади фонаря
  const img = new Img(FRAME.width, FRAME.height)
  const cx = AT.x + WINDOW.x + WINDOW.width / 2 - 0.5
  const cy = AT.y + WINDOW.y + WINDOW.height / 2 - 0.5
  for (let y = 0; y < FRAME.height; y++)
    for (let x = 0; x < FRAME.width; x++) {
      const k = Math.hypot(x - cx, y - cy) / glow
      if (glow && k <= 1)
        img.set(x, y, "#4fe064" + (k > 0.8 ? "20" : k > 0.6 ? "3a" : "58"))
    }
  return img.blit(lantern, 0, 0)
}

/** Лист контрольной точки и его JSON в формате экспорта Aseprite */
export function buildCheckpoint() {
  const { width, height } = FRAME
  const img = new Img(width * FRAMES.length, height)
  FRAMES.forEach((frame, i) => img.blit(drawFrame(frame), i * width, 0))
  return { img, json: asepriteJson(FRAMES, width, height, "checkpoint.png") }
}
