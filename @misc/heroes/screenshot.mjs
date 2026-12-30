// Скрин версии персонажа: его кадры на фоне уровня 1 — те же картинки и тот же масштаб, что в игре.
// Персонажа рисует скрипт из папки версии, фон и опоры — нынешние генераторы из tools/art/.
//   node @misc/heroes/screenshot.mjs @misc/heroes/panda/v2/hero.mjs
// Сохраняет рядом со скриптом версии screenshot.png, а у героя ещё и strikes.png — удары мечом
// и бросок сюрикена, и crouch.png — всё, что он делает вприсядку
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
/** Если рядов четыре, они стоят теснее */
const CLOSE_ROW_STEP = 5 * TILE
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
/**
 * Все кадры босса не поместятся: по одному из главных движений, [анимация, номер кадра]. Ряды
 * снизу вверх
 */
const BOSS_ROWS = [
  [
    ["walk", 2],
    ["sweepCharge", 0],
    ["sweep", 1],
    ["slamCharge", 0],
    ["impact", 0],
  ],
  [
    ["sit", 0],
    ["highWindup", 3],
    ["lowWindup", 3],
    ["plunge", 0],
    ["guard", 0],
    ["die", 10],
  ],
]
const BOSS_ROW_STEP = 9 * TILE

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

/** Кадры на равных расстояниях; если ряд длинный, стоят теснее, чем через maxCell */
const evenly = (maxCell) => (row) => {
  const cell = Math.min(maxCell, Math.floor(BG.width / row.length))
  const width = row.length * cell
  const left = Math.floor((BG.width - width) / 2) - (w - cell) / 2
  return { width, lefts: row.map((_, k) => Math.round(left + k * cell)) }
}

/** Равные промежутки между самими рисунками: у босса они очень разной ширины */
function byShape(row) {
  const shapes = row.map(({ index }) => {
    const { x: sx, y: sy } = json.frames[index].frame
    const filled = Array.from({ length: w }, (_, x) => x).filter((x) =>
      Array.from({ length: h }, (_, y) => y).some(
        (y) => img.px[((sy + y) * img.w + sx + x) * 4 + 3] > 0,
      ),
    )
    return { from: filled[0], width: filled.at(-1) - filled[0] + 1 }
  })
  const taken = shapes.reduce((sum, { width }) => sum + width, 0)
  const gap = (BG.width - taken) / (row.length + 1)
  let x = 0
  const lefts = shapes.map(({ from, width }) => {
    x += gap + width
    return Math.round(x - width - from)
  })
  return { width: BG.width, lefts }
}

/** Скрин: ряды кадров снизу вверх, первый — на земле, остальные — на мостках */
function shoot(file, rows, place, step = ROW_STEP) {
  const maxRows = Math.floor((GROUND_Y - h) / step) + 1
  if (rows.length > maxRows)
    throw new Error(
      `кадры не помещаются на экран: рядов ${rows.length}, а влезает ${maxRows}`,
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
    const y = GROUND_Y - i * step
    const { width, lefts } = place(row)
    if (i > 0) putPlanks(width, y)
    row.forEach(({ index, lift }, k) =>
      putFrame(scene, index, lefts[k], y - h - lift),
    )
  })

  const out = join(dirname(script), file)
  enlarge(scene, SCALE).save(out)
  console.log(out)
}

const isStill = (name) => name === "idle" || name === "crouch"
const framesOf = ({ name, from, to }) =>
  // в стойке кадры почти одинаковые, хватит первого
  Array.from({ length: isStill(name) ? 1 : to - from + 1 }, (_, i) => ({
    index: from + i,
    lift: LIFT[name] ?? 0,
  }))
const { frameTags } = json.meta
if (frameTags.some(({ name }) => name === "guard")) {
  const frame = ([tag, i]) => ({
    index: frameTags.find(({ name }) => name === tag).from + i,
    lift: 0,
  })
  const rows = BOSS_ROWS.map((row) => row.map(frame))
  shoot("screenshot.png", rows, byShape, BOSS_ROW_STEP)
  process.exit()
}
// Бросок есть и у разбойника, но у него он один и стоит среди остальных движений
const hasStrikes = frameTags.some(({ name }) => name === "strikeDown")
const isAttack = (name) => hasStrikes && /strike|throw/i.test(name)
const isCrouched = (name) => /^crouch|^sneak/.test(name)
const isStep = (name) => name === "run" || name === "walk"
const moves = frameTags.filter(
  ({ name }) => !isAttack(name) && !isCrouched(name),
)
const steps = moves.filter(({ name }) => isStep(name)).map(framesOf)
const others = moves.filter(({ name }) => !isStep(name)).map(framesOf)

// Ряды снизу вверх: бег или шаг по земле, остальные анимации — на мостках. Если в один ряд они
// не помещаются, прыжки и падения стоят отдельно
const cell = Math.min(w, CELL)
const perRow = Math.floor(BG.width / cell)
const isAirborne = ([{ lift }]) => lift > 0
const airborne = others.filter(isAirborne)
const standing = others.filter((frames) => !isAirborne(frames))
const groups =
  others.flat().length > perRow ? [steps, airborne, standing] : [steps, others]
const rows = []
for (const group of groups) {
  let row = null
  // анимацию не разрывать: не поместилась целиком — начинает новый ряд
  for (const frames of group) {
    if (!row || row.length + frames.length > perRow) rows.push((row = []))
    row.push(...frames)
  }
}
shoot(
  "screenshot.png",
  rows,
  evenly(cell),
  rows.length > 3 ? CLOSE_ROW_STEP : ROW_STEP,
)

if (hasStrikes) {
  const attacks = frameTags.filter(({ name }) => ATTACKS.includes(name))
  shoot("strikes.png", attacks.map(framesOf), evenly(STRIKE_CELL))
}

// Вприсядку снизу вверх: шаг, удары, стойка с броском и попаданием
const crouched = frameTags.filter(({ name }) => isCrouched(name))
if (crouched.length > 0) {
  const rowOf = (...names) =>
    crouched.filter(({ name }) => names.includes(name)).flatMap(framesOf)
  const rows = [
    rowOf("sneak"),
    rowOf("crouchStrikeDown"),
    rowOf("crouchStrikeUp"),
    rowOf("crouch", "crouchThrow", "crouchHurt"),
  ]
  shoot("crouch.png", rows, evenly(STRIKE_CELL), CLOSE_ROW_STEP)
}
