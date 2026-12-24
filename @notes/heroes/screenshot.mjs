// Скрин версии персонажа: его кадры на фоне уровня 1 — те же картинки и тот же масштаб, что в игре.
// Персонажа рисует скрипт из папки версии, фон и опоры — нынешние генераторы из tools/art/.
//   node @notes/heroes/screenshot.mjs @notes/heroes/panda/v2/hero.mjs
// Сохраняет screenshot.png рядом со скриптом версии
import { dirname, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { BG, buildBackgrounds } from "../../tools/art/backgrounds.mjs"
import { Img, enlarge } from "../../tools/art/lib.mjs"
import {
  COLUMNS,
  N,
  TILE,
  TILES,
  buildTileset,
} from "../../tools/art/tileset.mjs"

const SCALE = 3
/** Земля — на той же высоте, что в начале уровня; ряды выше стоят на мостках */
const GROUND_Y = 19 * TILE
const ROW_STEP = 7 * TILE
const MAX_ROWS = 3
/** В прыжке и падении персонаж приподнят над опорой, px */
const LIFT = { jump: 20, fall: 20, runJump: 20, runFall: 20 }

const script = resolve(process.argv[2])
const generator = await import(pathToFileURL(script))
// лист кадров отдаёт та из функций build…, что возвращает его вместе с JSON
const { img, json } = Object.entries(generator)
  .filter(([name]) => name.startsWith("build"))
  .map(([, build]) => build())
  .find((built) => built.json)
const { w, h } = json.frames[0].frame

const scene = new Img(BG.width, BG.height)
for (const layer of Object.values(buildBackgrounds())) scene.blit(layer, 0, 0)

const tileset = buildTileset()
const putTile = (id, x, y) =>
  scene.blit(tileset, x, y, {
    sx: (id % COLUMNS) * TILE,
    sy: Math.floor(id / COLUMNS) * TILE,
    w: TILE,
    h: TILE,
  })
for (let x = 0; x < BG.width; x += TILE)
  for (let y = GROUND_Y; y < BG.height; y += TILE)
    putTile(TILES.earth(y === GROUND_Y ? N : 0), x, y)

/** Мостки под рядом шириной width, по центру экрана */
function putPlanks(width, y) {
  const { left, middle, right } = TILES.plank
  const count = Math.ceil(width / TILE / 2) * 2
  for (let i = 0; i < count; i++)
    putTile(
      i === 0 ? left : i === count - 1 ? right : middle,
      BG.width / 2 + (i - count / 2) * TILE,
      y,
    )
}

const framesOf = ({ name, from, to }) =>
  // в стойке кадры почти одинаковые, хватит первого
  Array.from({ length: name === "idle" ? 1 : to - from + 1 }, (_, i) => ({
    index: from + i,
    lift: LIFT[name] ?? 0,
  }))
const { frameTags } = json.meta
const run = frameTags.filter(({ name }) => name === "run").flatMap(framesOf)
const others = frameTags.filter(({ name }) => name !== "run").flatMap(framesOf)

// Ряды снизу вверх: бег по земле, остальные анимации — на мостках. Если в один ряд они
// не помещаются, прыжки и падения стоят отдельно
const perRow = Math.floor(BG.width / w)
const airborne = others.filter(({ lift }) => lift > 0)
const standing = others.filter(({ lift }) => lift === 0)
const groups =
  others.length > perRow ? [run, airborne, standing] : [run, others]
const rows = []
for (const frames of groups)
  for (let i = 0; i < frames.length; i += perRow)
    rows.push(frames.slice(i, i + perRow))
if (rows.length > MAX_ROWS)
  throw new Error(
    `кадры не помещаются на экран: рядов ${rows.length}, а влезает ${MAX_ROWS}`,
  )
rows.forEach((row, i) => {
  const y = GROUND_Y - i * ROW_STEP
  const width = row.length * w
  if (i > 0) putPlanks(width, y)
  row.forEach(({ index, lift }, k) =>
    scene.blit(img, (BG.width - width) / 2 + k * w, y - h - lift, {
      sx: index * w,
      sy: 0,
      w,
      h,
    }),
  )
})

const out = join(dirname(script), "screenshot.png")
enlarge(scene, SCALE).save(out)
console.log(out)
