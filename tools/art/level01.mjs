// Карта level-01 «Бамбуковый храм». Мелкие правки делают в Tiled, и повторный запуск генератора
// их затрёт (build.mjs запускает его только с аргументом level). Поэтому перед запуском сверить
// карту с генератором и перенести сюда то, что изменили руками
import { rng } from "./lib.mjs"
import {
  COLUMNS,
  E,
  N,
  ROWS,
  S,
  TILE,
  TILE_DATA,
  TILES,
  W,
} from "./tileset.mjs"

/**
 * Уровень из четырёх частей: дорога до ворот, дорога к храму, двор храма и арена босса.
 * С какой колонки каждая
 */
const TEMPLE = 150
const YARD = 300
const ARENA = 440
const WIDTH = 474
const HEIGHT = 23
const TILESET = { name: "temple", image: "../tilesets/temple.png" }

/**
 * Участки земли: [первая колонка, последняя колонка, строка поверхности].
 * Полный прыжок с разбега — 7,6 тайла. От подножия ступени или глыбы до следующей ямы должно быть
 * не меньше 9: иначе прыжок через препятствие уносит прямо в яму
 */
const GROUND = [
  [0, 27, 19],
  [31, 44, 19],
  [45, 52, 17],
  [59, 65, 17],
  [66, 80, 19],
  [87, 100, 19],
  [101, 112, 18],
  [118, 166, 19],
  // вторая половина: холм в две ступени, мост, кладбище, ворота, долина, храм
  [171, 175, 18],
  [176, 180, 16],
  [181, 189, 14],
  [194, 199, 17],
  [218, 239, 19],
  [246, 256, 19],
  [257, 262, 16],
  [263, 272, 19],
  [277, 299, 19],
  // третья часть: терраса за воротами, стена, кладбище, решётка, холм со стеной, двор
  [300, 316, 17],
  [317, 340, 19],
  [347, 362, 18],
  [367, 385, 19],
  [386, 391, 17],
  [392, 404, 15],
  [410, 473, 19],
]

/** Каменная кладка: [первая колонка, последняя колонка, верхняя строка, нижняя строка] */
const STONE = [
  [38, 41, 16, 18],
  [83, 84, 17, 17],
  [92, 95, 16, 18],
  [104, 105, 16, 17],
  [222, 225, 16, 18],
  [249, 251, 17, 18],
  [291, 292, 18, 18],
  [293, 299, 17, 18],
  // арена: вымощена, справа упирается в стену храма
  [440, 470, 19, 19],
  [471, 473, 0, 19],
]

/**
 * Деревянные мостки (сквозь них можно запрыгнуть снизу): [первая колонка, последняя колонка, строка].
 * Сойдя с мостка, герой пролетает вперёд до 4 тайлов: под этим местом нужна земля
 */
const PLANKS = [
  [19, 23, 16],
  [53, 58, 17],
  [60, 63, 14],
  [96, 99, 13],
  [114, 116, 15],
  [172, 174, 14],
  [182, 184, 10],
  [200, 205, 17],
  [209, 213, 15],
  [228, 231, 13],
  [242, 243, 17],
  [253, 255, 13],
  [278, 280, 15],
  [343, 344, 17],
  [387, 389, 13],
]

/** Опоры под мостками: [колонка, верхняя строка] — до низа карты */
const POSTS = [
  [54, 18],
  [57, 18],
  [201, 18],
  [204, 18],
  [210, 16],
  [212, 16],
  [242, 18],
  [243, 18],
  [343, 18],
  [344, 18],
]

/**
 * Стены с низким проходом, в который нужно пролезать вприсядку: [первая колонка, последняя
 * колонка, верхняя строка, строка земли]. Проход — два тайла: стоя герой в него не помещается.
 * Стена лежит на балке с подпорками, а между ними виден фон: иначе непонятно, что тут можно пройти.
 * Верх — не меньше 9 тайлов над любой опорой рядом: полный прыжок — 5,5, ещё 3,5 — стопка ящиков.
 * Мостки вплотную к стене не ставить: на них герой упирается в неё и вынужден идти назад.
 * От выхода до ямы — хотя бы 3 тайла
 */
const PASSAGE = 2
const WALLS = [
  [128, 131, 8, 19],
  [267, 269, 7, 19],
  [322, 326, 7, 19],
  [396, 399, 3, 15],
]
/**
 * Ворота с застрявшей решёткой: [первая колонка, последняя колонка, верхняя строка, строка земли,
 * первая и последняя колонка решётки]. Решётка висит между столбами, сквозь неё виден фон;
 * сверху на столбах лежит кладка, под решёткой — тот же проход
 */
const GATES = [[372, 377, 6, 19, 374, 375]]
/**
 * Ворота на входе на арену, такие же, но решётки на карте нет: она падает за спиной у героя,
 * когда начинается бой (tools/art/gate.mjs, src/game/systems/BossFight.ts)
 */
const ARENA_GATE = [432, 437, 6, 19, 434, 435]
/** Высота кладки над проёмом ворот, тайлы */
const LINTEL = 4
/** Указатели «присядь»: колонка. Стоят перед первыми низкими проходами */
const SIGNS = [126, 320]

const SPAWN_COLUMN = 3

/** Разбойники: колонка. Стоят на земле, рядом нужно место, чтобы его перепрыгнуть */
const BANDITS = [18, 73, 158, 232, 286, 382, 426]

/** Скелеты: колонка. Ходят по своему участку земли, в ящики и стены упираются */
const SKELETONS = [149, 311, 334, 352, 359, 403, 418]

/** Контрольные точки: левый край колонки. 137 — середина ворот, которыми кончается первая часть */
const CHECKPOINTS = [137, 302, 369]

/**
 * Босс: левый край колонки, середина последних тории, — там он ждёт героя. Арена: [первая
 * колонка, последняя колонка]. Она ровно в экран шириной и начинается с решётки ARENA_GATE. Пол
 * ровный и без ям: босс ходит по всей арене
 */
const BOSS = 466
const BOSS_ARENA = [434, 473]

/** Сторона ящика, px */
const CRATE = 28
/**
 * Ящики: [колонка, строка поверхности, сколько друг на друге]. Колонка — середина ящика: он стоит
 * на ней и на соседней слева. Первый — за спиной у героя на старте, а на дороге к первому
 * разбойнику ящиков нет. Ящик могут не разбить, а перепрыгнуть, и полный прыжок не должен кончаться
 * у края ямы: на земле от ящика до неё не меньше 9 тайлов, а на мостках перед ямой ящик сдвинут
 * на полколонки и свешивается с левого края: встать слева от него и оттолкнуться негде
 */
const CRATES = [
  [1, 19, 1],
  [36, 19, 1],
  [40, 16, 1],
  [63, 14, 1],
  [69, 19, 1],
  [98, 13, 1],
  [124, 19, 2],
  [144, 19, 1],
  [153, 19, 1],
  [182.5, 10, 1],
  [228, 19, 1],
  [230, 13, 1],
  [251, 17, 1],
  [255, 13, 1],
  [282, 19, 1],
  [305, 17, 1],
  [329, 19, 1],
  [349, 18, 1],
  [380, 19, 1],
  [388, 13, 1],
  [393, 15, 1],
  [414, 19, 2],
  [430, 19, 1],
  // по краям арены: припасы на бой с боссом
  [445, 19, 1],
  [470, 19, 1],
]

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

  let random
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

  const tileGround = (from, to, top = 0, bottom = HEIGHT - 1) => {
    for (let r = top; r <= bottom; r++) {
      for (let c = from; c <= to; c++) {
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

  const decorateRoad = () => {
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
  }

  const decorateTemple = () => {
    bamboo(150, 9)
    bamboo(151, 5)
    stack(154, TILES.lantern)
    stack(161, TILES.banner)
    single(164, TILES.skull)
    single(172, TILES.sword)
    stack(174, TILES.lantern)
    bamboo(177, 7)
    bamboo(178, 5)
    stack(182, TILES.grave)
    single(184, TILES.skull)
    bamboo(186, 7)
    bamboo(187, 5)
    stack(189, TILES.lantern)
    stack(195, TILES.banner)
    bamboo(196, 8)
    bamboo(197, 6)
    stack(199, TILES.lantern)
    stack(219, TILES.lantern)
    single(221, TILES.sword)
    single(224, TILES.skull)
    stack(227, TILES.grave)
    stack(229, TILES.grave)
    stack(234, TILES.grave)
    single(235, TILES.sword)
    fence(236, 239)
    bamboo(246, 9)
    bamboo(247, 6)
    stack(253, TILES.lantern)
    torii(257)
    single(264, TILES.sword)
    stack(266, TILES.grave)
    bamboo(269, 7)
    bamboo(270, 5)
    stack(278, TILES.lantern)
    stack(282, TILES.banner)
    single(284, TILES.skull)
    stack(288, TILES.banner)
    stack(290, TILES.lantern)
    torii(293)
    bamboo(299, 8)
  }

  const pillar = (col, height) => {
    const { top, middle, base } = TILES.pillar
    stack(col, [top, ...new Array(height - 2).fill(middle), base])
  }

  const decorateYard = () => {
    stack(300, TILES.lantern)
    stack(304, TILES.jizo)
    stack(307, TILES.jizo)
    single(309, TILES.bones[1])
    stack(313, TILES.brazier)
    pillar(315, 4)
    bamboo(318, 7)
    single(328, TILES.skull)
    stack(331, TILES.grave)
    single(332, TILES.bones[0])
    stack(336, TILES.brazier)
    fence(337, 340)
    bamboo(347, 8)
    stack(350, TILES.grave)
    single(351, TILES.bones[0])
    stack(353, TILES.grave)
    single(354, TILES.sword)
    stack(356, TILES.grave)
    stack(357, TILES.jizo)
    single(358, TILES.bones[1])
    stack(360, TILES.grave)
    stack(361, TILES.brazier)
    bamboo(367, 6)
    stack(371, TILES.banner)
    stack(378, TILES.banner)
    single(379, TILES.skull)
    pillar(384, 5)
    stack(391, TILES.lantern)
    stack(394, TILES.brazier)
    stack(401, TILES.brazier)
    single(402, TILES.bones[1])
    bamboo(404, 5)
    pillar(410, 4)
    stack(412, TILES.brazier)
    single(416, TILES.bones[0])
    pillar(419, 6)
    single(420, TILES.sword)
    stack(423, TILES.brazier)
    pillar(425, 3)
    single(427, TILES.bones[1])
    stack(431, TILES.jizo)
    // ворота арены: здесь ничего больше не поставить
    for (let c = ARENA_GATE[0]; c <= ARENA_GATE[1]; c++) occupy(c, 18)
    stack(438, TILES.jizo)
    bamboo(439, 8)
  }

  // Середина арены открыта: перед тёмным декором босса и его замахов не разглядеть
  const decorateArena = () => {
    stack(441, TILES.brazier)
    stack(443, TILES.banner)
    pillar(447, 6)
    single(449, TILES.bones[1])
    single(452, TILES.sword)
    single(455, TILES.skull)
    single(457, TILES.sword)
    single(459, TILES.bones[0])
    pillar(461, 6)
    torii(463)
  }

  // ---------- мелкий декор на поверхности ----------
  const scatter = (from, to) => {
    for (let c = from; c <= to; c++) {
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
  }

  // У частей свои зёрна: правка одной не меняет случайный декор другой
  for (const [from, to, seed, decorate] of [
    [0, TEMPLE - 1, 2026, decorateRoad],
    [TEMPLE, YARD - 1, 2027, decorateTemple],
    [YARD, ARENA - 1, 2028, decorateYard],
    [ARENA, WIDTH - 1, 2030, decorateArena],
  ]) {
    random = rng(seed)
    tileGround(from, to)
    decorate()
    scatter(from, to)
  }
  for (const [col, top] of POSTS) {
    for (let r = top; r < HEIGHT; r++) put(back, col, r, TILES.post)
  }

  // Стены и ворота — после всего: они занимают место декора, а рельеф вокруг не меняют
  random = rng(2029)
  const clear = (c, r) => {
    put(front, c, r, -1)
    put(back, c, r, -1)
  }
  for (const [c0, c1, top, floor] of WALLS) {
    fill(c0, c1, top, floor - PASSAGE - 1, "stone")
    for (let r = floor - PASSAGE; r < floor; r++)
      for (let c = c0; c <= c1; c++) clear(c, r)
    // справа верх обвалился ступенькой
    fill(c1 - 1, c1, top, top, null)
    fill(c1, c1, top, top + 1, null)
  }
  const gates = [...GATES, ARENA_GATE]
  for (const gate of gates) {
    const [c0, c1, top, floor, g0, g1] = gate
    fill(c0, c1, top, top + LINTEL - 1, "stone")
    for (let r = top + LINTEL; r < floor; r++)
      for (let c = c0; c <= c1; c++) {
        clear(c, r)
        if (gate === ARENA_GATE || c < g0 || c > g1 || r >= floor - PASSAGE)
          continue
        const lowest = r === floor - PASSAGE - 1
        put(ground, c, r, lowest ? TILES.gate.bottom : TILES.gate.middle)
      }
  }
  for (const [c0, c1, top, floor] of [...WALLS, ...gates])
    tileGround(c0, c1, top, floor - 1)
  const beam = (c0, c1, r) => {
    const { left, middle, right } = TILES.beam
    for (let c = c0; c <= c1; c++)
      put(ground, c, r, c === c0 ? left : c === c1 ? right : middle)
  }
  const pillarAt = (c, r, floor) => {
    const { base, middle, plain } = TILES.pillar
    if (r === floor - 1) return base
    // трещины — изредка, и у соседних столбов на разной высоте
    return (r + c) % 5 === 0 ? middle : plain
  }
  for (const [c0, c1, , floor] of WALLS) {
    beam(c0, c1, floor - PASSAGE - 1)
    TILES.prop.left.forEach((id, i) => put(back, c0, floor - PASSAGE + i, id))
    TILES.prop.right.forEach((id, i) => put(back, c1, floor - PASSAGE + i, id))
  }
  for (const [c0, c1, top, floor, g0, g1] of gates) {
    beam(c0, c1, top + LINTEL - 1)
    for (const c of [g0 - 1, g1 + 1])
      for (let r = top + LINTEL; r < floor; r++)
        put(back, c, r, pillarAt(c, r, floor))
  }
  for (const c of SIGNS) {
    const r = surface(c) - 1
    put(back, c, r, TILES.sign)
    put(front, c, r, -1)
  }

  const point = (id, name, type, x, y) => ({
    id,
    name,
    type,
    point: true,
    x,
    y,
    width: 0,
    height: 0,
    rotation: 0,
    visible: true,
  })
  /** Прямоугольник от верха карты до земли */
  const area = (id, name, type, [c0, c1]) => ({
    ...point(id, name, type, c0 * TILE, 0),
    point: undefined,
    width: (c1 - c0 + 1) * TILE,
    height: surface(BOSS) * TILE,
  })
  const middle = (column) => column * TILE + TILE / 2
  const crates = CRATES.flatMap(([c, row, count]) =>
    Array.from({ length: count }, (_, i) => [c * TILE, row * TILE - i * CRATE]),
  )
  const objects = [
    ["spawn", "", middle(SPAWN_COLUMN), surface(SPAWN_COLUMN) * TILE - 30],
    ...BANDITS.map((c) => ["", "bandit", middle(c), surface(c) * TILE]),
    ...CHECKPOINTS.map((c) => ["", "checkpoint", c * TILE, surface(c) * TILE]),
    ...crates.map(([x, y]) => ["", "crate", x, y]),
    ...SKELETONS.map((c) => ["", "skeleton", middle(c), surface(c) * TILE]),
    ["", "boss", BOSS * TILE, surface(BOSS) * TILE],
  ].map(([name, type, x, y], i) => point(i + 1, name, type, x, y))
  objects.push(area(objects.length + 1, "", "arena", BOSS_ARENA))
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
    nextobjectid: objects.length + 1,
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
        objects,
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
    tiles: TILE_DATA,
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
