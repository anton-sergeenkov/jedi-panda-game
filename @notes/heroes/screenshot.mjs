// Скрин версии персонажа: его кадры на фоне уровня 1 — те же картинки и тот же масштаб, что в игре.
// Персонажа рисует скрипт из папки версии, фон и опоры — нынешние генераторы из tools/art/.
//   node @notes/heroes/screenshot.mjs @notes/heroes/panda/v2/hero.mjs
// Сохраняет рядом со скриптом версии screenshot.png, а если у персонажа есть удары мечом —
// ещё и strikes.png: на нём удары и бросок сюрикена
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
/**
 * Место под кадр по ширине. Кадр шире — его пустые края заходят на соседние: рисунок
 * помещается и так. Клинку в ударе нужно больше места
 */
const CELL = 80
const STRIKE_CELL = 91
/** В прыжке и падении персонаж приподнят над опорой, px */
const LIFT = { jump: 20, fall: 20, runJump: 20, runFall: 20 }
/** Атаки героя с места. На бегу и в воздухе (runStrike…, airThrow…) другие только ноги */
const ATTACKS = ["strikeDown", "strikeUp", "throw"]

const script = resolve(process.argv[2])
const generator = await import(pathToFileURL(script))
// лист кадров отдаёт та из функций build…, что возвращает его вместе с JSON
const { img, json } = Object.entries(generator)
  .filter(([name]) => name.startsWith("build"))
  .map(([, build]) => build())
  .find((built) => built.json)
const { w, h } = json.frames[0].frame

const background = new Img(BG.width, BG.height)
for (const layer of Object.values(buildBackgrounds()))
  background.blit(layer, 0, 0)
const tileset = buildTileset()

/**
 * Кадр поверх фона. Img.blit копирует полупрозрачные пиксели как есть, а след и свечение клинка
 * надо смешать с фоном, как в игре
 */
function putFrame(scene, index, left, top) {
  const { x: sx, y: sy } = json.frames[index].frame
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const from = ((sy + y) * img.w + sx + x) * 4
      const alpha = img.px[from + 3] / 255
      if (alpha === 0 || !scene.inside(left + x, top + y)) continue
      const to = ((top + y) * scene.w + left + x) * 4
      for (let c = 0; c < 3; c++)
        scene.px[to + c] = Math.round(
          img.px[from + c] * alpha + scene.px[to + c] * (1 - alpha),
        )
    }
}

/** Скрин: ряды кадров снизу вверх, первый — на земле, остальные — на мостках. cell — место под кадр */
function shoot(file, rows, cell) {
  if (rows.length > MAX_ROWS)
    throw new Error(
      `кадры не помещаются на экран: рядов ${rows.length}, а влезает ${MAX_ROWS}`,
    )
  const scene = new Img(BG.width, BG.height)
  scene.blit(background, 0, 0)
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
  const putPlanks = (width, y) => {
    const { left, middle, right } = TILES.plank
    const count = Math.ceil(width / TILE / 2) * 2
    for (let i = 0; i < count; i++)
      putTile(
        i === 0 ? left : i === count - 1 ? right : middle,
        BG.width / 2 + (i - count / 2) * TILE,
        y,
      )
  }

  rows.forEach((row, i) => {
    const y = GROUND_Y - i * ROW_STEP
    const width = row.length * cell
    if (i > 0) putPlanks(width, y)
    const left = Math.floor((BG.width - width) / 2) - (w - cell) / 2
    row.forEach(({ index, lift }, k) =>
      putFrame(scene, index, Math.round(left + k * cell), y - h - lift),
    )
  })

  const out = join(dirname(script), file)
  enlarge(scene, SCALE).save(out)
  console.log(out)
}

const framesOf = ({ name, from, to }) =>
  // в стойке кадры почти одинаковые, хватит первого
  Array.from({ length: name === "idle" ? 1 : to - from + 1 }, (_, i) => ({
    index: from + i,
    lift: LIFT[name] ?? 0,
  }))
const { frameTags } = json.meta
// Бросок есть и у разбойника, но у него он один и стоит среди остальных движений
const hasStrikes = frameTags.some(({ name }) => name === "strikeDown")
const isAttack = (name) => hasStrikes && /strike|throw/i.test(name)
const moves = frameTags.filter(({ name }) => !isAttack(name))
const run = moves.filter(({ name }) => name === "run").flatMap(framesOf)
const others = moves.filter(({ name }) => name !== "run").flatMap(framesOf)

// Ряды снизу вверх: бег по земле, остальные анимации — на мостках. Если в один ряд они
// не помещаются, прыжки и падения стоят отдельно
const cell = Math.min(w, CELL)
const perRow = Math.floor(BG.width / cell)
const airborne = others.filter(({ lift }) => lift > 0)
const standing = others.filter(({ lift }) => lift === 0)
const groups =
  others.length > perRow ? [run, airborne, standing] : [run, others]
const rows = []
for (const frames of groups)
  for (let i = 0; i < frames.length; i += perRow)
    rows.push(frames.slice(i, i + perRow))
shoot("screenshot.png", rows, cell)

if (hasStrikes) {
  const attacks = frameTags.filter(({ name }) => ATTACKS.includes(name))
  shoot("strikes.png", attacks.map(framesOf), STRIKE_CELL)
}
