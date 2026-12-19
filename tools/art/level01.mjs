// Первая версия карты level-01 «Бамбуковый храм». Дальше карту правят в Tiled:
// повторный запуск генератора затрёт ручные правки (build.mjs запускает его только с аргументом level)
import { rng } from "./lib.mjs"
import {
  COLUMNS,
  E,
  N,
  ROWS,
  S,
  TILE,
  TILE_PROPERTIES,
  TILES,
  W,
} from "./tileset.mjs"

const WIDTH = 150
const HEIGHT = 23
const TILESET = { name: "temple", image: "../tilesets/temple.png" }

/** Участки земли: [первая колонка, последняя колонка, строка поверхности] */
const GROUND = [
  [0, 27, 19],
  [31, 44, 19],
  [45, 52, 17],
  [59, 65, 17],
  [66, 80, 19],
  [87, 100, 19],
  [101, 112, 18],
  [118, 149, 19],
]

/** Каменная кладка: [первая колонка, последняя колонка, верхняя строка, нижняя строка] */
const STONE = [
  [38, 41, 16, 18],
  [83, 84, 17, 17],
  [92, 95, 16, 18],
  [104, 105, 16, 17],
]

/** Деревянные мостки (сквозь них можно запрыгнуть снизу): [первая колонка, последняя колонка, строка] */
const PLANKS = [
  [19, 23, 16],
  [53, 58, 17],
  [60, 63, 14],
  [96, 99, 13],
  [114, 116, 15],
]

/** Опоры под мостками: [колонка, верхняя строка] — до низа карты */
const POSTS = [
  [54, 18],
  [57, 18],
]

const SPAWN_COLUMN = 3

export function buildLevel01() {
  const terrain = Array.from({ length: HEIGHT }, () =>
    new Array(WIDTH).fill(null),
  )
  const fill = (c0, c1, r0, r1, kind) => {
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) terrain[r][c] = kind
  }
  for (const [c0, c1, top] of GROUND) fill(c0, c1, top, HEIGHT - 1, "earth")
  for (const [c0, c1, top, bottom] of STONE) fill(c0, c1, top, bottom, "stone")
  for (const [c0, c1, row] of PLANKS) fill(c0, c1, row, row, "plank")

  const random = rng(2026)
  const ground = new Array(WIDTH * HEIGHT).fill(0)
  const back = new Array(WIDTH * HEIGHT).fill(0)
  const front = new Array(WIDTH * HEIGHT).fill(0)
  const put = (layer, c, r, id) => {
    if (c >= 0 && c < WIDTH && r >= 0 && r < HEIGHT)
      layer[r * WIDTH + c] = id + 1
  }

  // Края: сторона открыта, если сосед — не земля и не камень. За краями карты по бокам и снизу — твёрдо
  const solid = (c, r) => {
    if (r < 0) return false
    if (c < 0 || c >= WIDTH || r >= HEIGHT) return true
    return terrain[r][c] === "earth" || terrain[r][c] === "stone"
  }
  const pick = (list) => list[Math.floor(random() * list.length)]

  for (let r = 0; r < HEIGHT; r++) {
    for (let c = 0; c < WIDTH; c++) {
      const kind = terrain[r][c]
      if (!kind) continue
      if (kind === "plank") {
        const left = terrain[r][c - 1] === "plank"
        const right = terrain[r][c + 1] === "plank"
        const { plank } = TILES
        put(
          ground,
          c,
          r,
          left && right
            ? plank.middle
            : left
              ? plank.right
              : right
                ? plank.left
                : plank.single,
        )
        continue
      }
      const mask =
        (solid(c, r - 1) ? 0 : N) |
        (solid(c + 1, r) ? 0 : E) |
        (solid(c, r + 1) ? 0 : S) |
        (solid(c - 1, r) ? 0 : W)
      let id = kind === "earth" ? TILES.earth(mask) : TILES.stone(mask)
      if (kind === "earth" && mask === 0 && random() < 0.14)
        id = pick(TILES.earthFill)
      if (kind === "earth" && mask === N && random() < 0.3)
        id = pick(TILES.earthTop)
      if (kind === "stone" && mask === 0 && random() < 0.3)
        id = pick(TILES.stoneFill)
      if (kind === "stone" && mask === N && random() < 0.4)
        id = pick(TILES.stoneTop)
      put(ground, c, r, id)
    }
  }

  // ---------- крупный декор ----------
  const busy = new Set()
  const surface = (c) => {
    for (let r = 0; r < HEIGHT; r++)
      if (solid(c, r) && c >= 0 && c < WIDTH) return r
    return HEIGHT
  }
  const occupy = (c, r) => busy.add(`${c},${r}`)

  const torii = (col) => {
    const top = surface(col) - TILES.torii.height
    for (let j = 0; j < TILES.torii.height; j++) {
      for (let i = 0; i < TILES.torii.width; i++) {
        put(
          back,
          col + i,
          top + j,
          (TILES.torii.row + j) * COLUMNS + TILES.torii.col + i,
        )
      }
    }
    // под тории — только трава у столбов
    for (let i = 0; i < TILES.torii.width; i++)
      occupy(col + i, top + TILES.torii.height - 1)
  }
  const stack = (col, ids) => {
    const top = surface(col) - ids.length
    ids.forEach((id, j) => {
      put(back, col, top + j, id)
      occupy(col, top + j)
    })
  }
  const bamboo = (col, height) => {
    const middles = Array.from({ length: height - 2 }, () =>
      random() < 0.3 ? TILES.bamboo.leafy : TILES.bamboo.middle,
    )
    stack(col, [TILES.bamboo.top, ...middles, TILES.bamboo.base])
  }
  const fence = (c0, c1) => {
    for (let c = c0; c <= c1; c++) {
      const { fence: f } = TILES
      stack(c, [c === c0 ? f.left : c === c1 ? f.right : f.middle])
    }
  }
  const single = (col, id) => stack(col, [id])

  bamboo(0, 6)
  bamboo(1, 8)
  bamboo(2, 5)
  stack(6, TILES.lantern)
  torii(9)
  stack(17, TILES.lantern)
  stack(25, TILES.banner)
  bamboo(33, 7)
  bamboo(34, 5)
  single(36, TILES.skull)
  stack(43, TILES.banner)
  bamboo(47, 6)
  stack(50, TILES.lantern)
  bamboo(61, 9)
  stack(64, TILES.banner)
  stack(68, TILES.grave)
  single(69, TILES.sword)
  stack(71, TILES.grave)
  single(72, TILES.skull)
  stack(74, TILES.grave)
  single(75, TILES.sword)
  fence(76, 79)
  stack(89, TILES.lantern)
  single(91, TILES.skull)
  bamboo(98, 6)
  bamboo(99, 8)
  stack(103, TILES.banner)
  single(107, TILES.sword)
  stack(109, TILES.grave)
  bamboo(111, 7)
  bamboo(120, 6)
  stack(125, TILES.banner)
  bamboo(128, 7)
  stack(131, TILES.lantern)
  torii(134)
  stack(142, TILES.lantern)
  stack(145, TILES.banner)
  bamboo(147, 8)
  bamboo(148, 6)
  bamboo(149, 7)

  for (const [col, top] of POSTS) {
    for (let r = top; r < HEIGHT; r++) put(back, col, r, TILES.post)
  }

  // ---------- мелкий декор на поверхности ----------
  for (let c = 0; c < WIDTH; c++) {
    for (let r = 1; r < HEIGHT; r++) {
      if (!solid(c, r) || solid(c, r - 1) || terrain[r - 1][c]) continue
      const roll = random()
      if (!busy.has(`${c},${r - 1}`)) {
        if (roll < 0.3) put(back, c, r - 1, pick(TILES.grass))
        else if (roll < 0.4) put(back, c, r - 1, pick(TILES.lily))
        else if (roll < 0.44) put(back, c, r - 1, TILES.rocks)
      }
      // немного травы перед героем — для глубины
      if (random() < 0.12) put(front, c, r - 1, pick(TILES.grass))
    }
  }

  const spawnTop = surface(SPAWN_COLUMN)
  const tileLayer = (id, name, data) => ({
    id,
    name,
    type: "tilelayer",
    width: WIDTH,
    height: HEIGHT,
    x: 0,
    y: 0,
    opacity: 1,
    visible: true,
    data,
  })

  return {
    compressionlevel: -1,
    width: WIDTH,
    height: HEIGHT,
    infinite: false,
    orientation: "orthogonal",
    renderorder: "right-down",
    tiledversion: "1.12.2",
    version: "1.10",
    type: "map",
    tilewidth: TILE,
    tileheight: TILE,
    nextlayerid: 5,
    nextobjectid: 2,
    layers: [
      tileLayer(1, "decor-back", back),
      tileLayer(2, "ground", ground),
      tileLayer(3, "decor-front", front),
      {
        id: 4,
        name: "objects",
        type: "objectgroup",
        draworder: "topdown",
        x: 0,
        y: 0,
        opacity: 1,
        visible: true,
        objects: [
          {
            id: 1,
            name: "spawn",
            type: "",
            point: true,
            x: SPAWN_COLUMN * TILE + TILE / 2,
            y: spawnTop * TILE - 30,
            width: 0,
            height: 0,
            rotation: 0,
            visible: true,
          },
        ],
      },
    ],
    tilesets: [tilesetJson(1)],
  }
}

/** Wang-набор «по краям»: в Tiled землю и кладку можно рисовать кистью террейна */
function wangSet(name, color, tileOf, variants) {
  const wangid = (mask) => [
    mask & N ? 0 : 1,
    0,
    mask & E ? 0 : 1,
    0,
    mask & S ? 0 : 1,
    0,
    mask & W ? 0 : 1,
    0,
  ]
  const wangtiles = []
  for (let mask = 0; mask < 16; mask++)
    wangtiles.push({ tileid: tileOf(mask), wangid: wangid(mask) })
  for (const [mask, ids] of variants)
    for (const id of ids) wangtiles.push({ tileid: id, wangid: wangid(mask) })
  return {
    name,
    type: "edge",
    tile: tileOf(0),
    colors: [{ name, color, tile: tileOf(0), probability: 1 }],
    wangtiles,
  }
}

/** Тайлсет в формате Tiled (JSON). В карту встраивается: Phaser не читает внешние тайлсеты */
export function tilesetJson(firstgid) {
  const json = {
    name: TILESET.name,
    image: TILESET.image,
    imagewidth: COLUMNS * TILE,
    imageheight: ROWS * TILE,
    tilewidth: TILE,
    tileheight: TILE,
    tilecount: COLUMNS * ROWS,
    columns: COLUMNS,
    margin: 0,
    spacing: 0,
    tiles: TILE_PROPERTIES,
    wangsets: [
      wangSet("earth", "#7a5a4b", TILES.earth, [
        [0, TILES.earthFill],
        [N, TILES.earthTop],
      ]),
      wangSet("stone", "#8c8aa2", TILES.stone, [
        [0, TILES.stoneFill],
        [N, TILES.stoneTop],
      ]),
    ],
  }
  return firstgid === undefined ? json : { firstgid, ...json }
}

/** JSON карты с данными слоёв по строкам: так дифф в git читается */
export function stringifyMap(map) {
  const placeholders = []
  const copy = {
    ...map,
    layers: map.layers.map((layer) => {
      if (!layer.data) return layer
      const rows = []
      for (let r = 0; r < layer.height; r++)
        rows.push(
          layer.data.slice(r * layer.width, (r + 1) * layer.width).join(","),
        )
      placeholders.push(`[\n    ${rows.join(",\n    ")}\n   ]`)
      return { ...layer, data: `@@${placeholders.length - 1}@@` }
    }),
  }
  return (
    JSON.stringify(copy, null, 1).replace(
      /"@@(\d+)@@"/g,
      (_, i) => placeholders[Number(i)],
    ) + "\n"
  )
}
