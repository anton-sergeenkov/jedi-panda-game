// Логотип для страницы с проектами: одноцветный SVG в одном формате с логотипами других проектов.
// Скрещённые мечи, как на иконке сайта, в рамке, под ней название. Всё на одной пиксельной сетке

/** Сторона рамки в клетках. По её ширине выровнены и обе строки названия */
const FRAME = 37
/**
 * Клетка в единицах viewBox. При показе в 200 px это ровно 2 экранных пикселя, а сдвиг AT ставит
 * сетку на целые пиксели: края чёткие. Рамка — того же размера и на том же месте, что у других
 */
const CELL = 5.5
const AT = { x: 173.25, y: 67.25 }

const JEDI = {
  J: [
    "....##.##",
    "....##.##",
    ".......##",
    ".......##",
    ".......##",
    ".......##",
    ".......##",
    "########.",
    "#######..",
  ],
  E: [
    "########",
    "########",
    "........",
    "#######.",
    "#######.",
    "##......",
    "##......",
    "########",
    "########",
  ],
  D: [
    "########.",
    "#########",
    ".......##",
    "##.....##",
    "##.....##",
    "##.....##",
    "##.....##",
    "#########",
    "########.",
  ],
  I: ["##", "##", "##", "##", "##", "##", "##", "##", "##"],
}
const PANDA = {
  P: ["####.", "....#", "####.", "#....", "#...."],
  A: [".###.", "#...#", "#####", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#"],
  D: ["####.", "....#", "#...#", "#...#", "####."],
}

/** Клетки, закрашенные цветом логотипа */
class Cells {
  constructor() {
    this.set = new Set()
  }
  add(x, y) {
    this.set.add(`${x},${y}`)
  }
  has(x, y) {
    return this.set.has(`${x},${y}`)
  }

  /** Контуры закрашенного одной строкой path. Цельные, без стыков клеток: иначе в них видны щели */
  path() {
    // стороны клеток, за которыми пусто; обход по часовой стрелке
    const next = new Map()
    const side = (x0, y0, x1, y1) => {
      const from = `${x0},${y0}`
      if (!next.has(from)) next.set(from, [])
      next.get(from).push([x1, y1])
    }
    for (const key of this.set) {
      const [x, y] = key.split(",").map(Number)
      if (!this.has(x, y - 1)) side(x, y, x + 1, y)
      if (!this.has(x + 1, y)) side(x + 1, y, x + 1, y + 1)
      if (!this.has(x, y + 1)) side(x + 1, y + 1, x, y + 1)
      if (!this.has(x - 1, y)) side(x, y + 1, x, y)
    }
    let path = ""
    for (const start of next.keys()) {
      while (next.get(start).length) {
        const [sx, sy] = start.split(",").map(Number)
        path += `M${sx} ${sy}`
        let [x, y] = [sx, sy]
        let run = null
        do {
          const ways = next.get(`${x},${y}`)
          // клетки касаются углом: поворачиваем направо, чтобы контуры не слиплись
          const right =
            run &&
            ways.findIndex(([a, b]) => a - x === -run.dy && b - y === run.dx)
          const [nx, ny] = ways.splice(right > 0 ? right : 0, 1)[0]
          const [dx, dy] = [nx - x, ny - y]
          if (run && run.dx === dx && run.dy === dy) run.length++
          else {
            if (run) path += step(run)
            run = { dx, dy, length: 1 }
          }
          ;[x, y] = [nx, ny]
        } while (x !== sx || y !== sy)
        path += "z"
      }
    }
    return path
  }
}
const step = ({ dx, dy, length }) =>
  dx ? `h${dx * length}` : `v${dy * length}`

function drawFrame() {
  const cells = new Cells()
  const last = FRAME - 1
  for (let k = 3; k <= last - 3; k++)
    for (const [x, y] of [
      [k, 0],
      [k, last],
      [0, k],
      [last, k],
    ])
      cells.add(x, y)
  for (const [x, y] of [
    [1, 1],
    [2, 1],
    [1, 2],
  ])
    for (const [a, b] of [
      [x, y],
      [last - x, y],
      [x, last - y],
      [last - x, last - y],
    ])
      cells.add(a, b)
  return cells
}

/** Мечи: along — вдоль меча от середины рамки, к острию — плюс, across — поперёк */
function drawSwords() {
  const cells = new Cells()
  const middle = (FRAME - 1) / 2
  for (let y = 1; y < FRAME - 1; y++)
    for (let x = 1; x < FRAME - 1; x++) {
      const [dx, dy] = [x - middle, y - middle]
      if (saber(dx - dy, dx + dy) ?? katana(-dx - dy, dx - dy)) cells.add(x, y)
    }
  return cells
}
/** Катана остриём влево вверх: сплошной клинок, цуба, рукоять в оплётке. true — закрашено */
function katana(along, across) {
  const a = Math.abs(across)
  if (along >= -12)
    return along <= 28 && across >= -2 && across <= 2 - Math.max(0, along - 24)
  if (along >= -14) return a <= 6
  if (along >= -28)
    return a <= 2 && !(across === 0 && (along === -18 || along === -22))
  return false
}
/** Световой меч остриём вправо вверх, поверх катаны. undefined — здесь его нет */
function saber(along, across) {
  const a = Math.abs(across)
  if (along >= -11) {
    // клинок полый: светится. Вокруг него зазор, чтобы не слился с катаной
    const width = 3 - Math.max(0, along - 25)
    if (a > width) return a <= 5 && along < 14 ? false : undefined
    return a >= 2 || along >= 25
  }
  if (along >= -15) return a <= 3 || undefined // эмиттер
  if (along >= -17) return a <= 3 ? false : undefined
  if (along >= -28) return a <= 2 ? across !== 0 || along !== -22 : undefined
  return undefined
}

function drawText(font, text, gap, top) {
  const cells = new Cells()
  let left = 0
  for (const letter of text) {
    font[letter].forEach((row, y) =>
      [...row].forEach((c, x) => c === "#" && cells.add(left + x, top + y)),
    )
    left += font[letter][0].length + gap
  }
  return cells
}

export function buildSvgLogo() {
  const parts = [
    drawFrame(),
    drawSwords(),
    drawText(JEDI, "JEDI", 3, 44),
    drawText(PANDA, "PANDA", 3, 57),
  ]
  return `<svg
    xmlns="http://www.w3.org/2000/svg"
    version="1.1"
    viewBox="0 0 550 470"
    width="200px"
    height="200px"
    style="background-color: #f6f7f7"
>
    <g
        fill="#2e2e2e"
        transform="translate(${AT.x},${AT.y}) scale(${CELL})"
    >
${parts.map((cells) => `        <path d="${cells.path()}"></path>`).join("\n")}
    </g>
</svg>
`
}
