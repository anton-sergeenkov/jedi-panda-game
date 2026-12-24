// Минимальный TrueType из пиксельных букв: каждая буква — ломаный контур по границам пикселей.
// Готовые библиотеки не нужны: кривых, хинтинга и кернинга в таком шрифте нет

/** Единиц шрифта в одном пикселе буквы. Кегль равен высоте кадра: font-size в N px — N пикселей */
const UNIT = 64

/** Обводит закрашенные пиксели: замкнутые контуры, закрашенное — справа по ходу. Ось y — вверх */
function outlines(grid, baseline) {
  const filled = (x, y) => grid[y]?.[x] ?? false
  const next = new Map()
  const edge = (x0, y0, x1, y1) => {
    const key = `${x0},${y0}`
    next.set(key, [...(next.get(key) ?? []), [x1, y1]])
  }
  grid.forEach((row, y) =>
    row.forEach((on, x) => {
      if (!on) return
      if (!filled(x, y - 1)) edge(x, y, x + 1, y)
      if (!filled(x + 1, y)) edge(x + 1, y, x + 1, y + 1)
      if (!filled(x, y + 1)) edge(x + 1, y + 1, x, y + 1)
      if (!filled(x - 1, y)) edge(x, y + 1, x, y)
    }),
  )
  const contours = []
  for (const start of next.keys()) {
    while (next.get(start).length) {
      const points = []
      let at = start.split(",").map(Number)
      do {
        points.push(at)
        at = next.get(at.join()).pop()
      } while (at.join() !== start)
      // середины прямых отрезков не нужны
      const corners = points.filter(([x, y], i) => {
        const [px, py] = points.at(i - 1)
        const [nx, ny] = points[(i + 1) % points.length]
        return (x - px) * (ny - y) !== (y - py) * (nx - x)
      })
      contours.push(corners.map(([x, y]) => [x * UNIT, (baseline - y) * UNIT]))
    }
  }
  return contours
}

/** Собирает таблицу из полей [размер в байтах со знаком минус для знаковых, значение] */
const fields = (...list) => {
  const out = Buffer.alloc(list.reduce((n, [size]) => n + Math.abs(size), 0))
  let at = 0
  for (const [size, value] of list) {
    if (size < 0) out.writeIntBE(value, at, -size)
    else out.writeUIntBE(value, at, size)
    at += Math.abs(size)
  }
  return out
}
const u16 = (v) => [2, v]
const i16 = (v) => [-2, v]
const u32 = (v) => [4, v]

function glyphData(contours) {
  if (!contours.length) return Buffer.alloc(0)
  const points = contours.flat()
  const [xs, ys] = [points.map((p) => p[0]), points.map((p) => p[1])]
  let last = -1
  const delta = (list) => list.map((v, i) => i16(v - (i ? list[i - 1] : 0)))
  const data = fields(
    i16(contours.length),
    ...[Math.min(...xs), Math.min(...ys)].map(i16),
    ...[Math.max(...xs), Math.max(...ys)].map(i16),
    ...contours.map((c) => u16((last += c.length))),
    u16(0), // без инструкций
    ...points.map(() => [1, 1]), // точка на контуре, координаты по 2 байта
    ...delta(xs),
    ...delta(ys),
  )
  return Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4)])
}

/** Символ → номер глифа, формат 4: по отрезку на каждый символ */
function cmapTable(codes) {
  const segments = [...codes.map((c, i) => [c, i + 1 - c]), [0xffff, 1]]
  const n = segments.length
  const power = Math.floor(Math.log2(n))
  const body = fields(
    ...[4, 16 + n * 8, 0, n * 2].map(u16),
    ...[2 ** (power + 1), power, n * 2 - 2 ** (power + 1)].map(u16),
    ...segments.map(([c]) => u16(c)),
    u16(0),
    ...segments.map(([c]) => u16(c)),
    ...segments.map(([, d]) => u16(d & 0xffff)),
    ...segments.map(() => u16(0)),
  )
  return Buffer.concat([fields(u16(0), u16(1), u16(3), u16(1), u32(12)), body])
}

function nameTable(family) {
  const names = [
    [1, family],
    [2, "Regular"],
    [3, family],
    [4, family],
    [6, family],
  ].map(([id, text]) => [id, Buffer.from(text, "utf16le").swap16()])
  let offset = 0
  const records = names.flatMap(([id, text]) => {
    const record = [3, 1, 0x409, id, text.length, offset].map(u16)
    offset += text.length
    return record
  })
  return Buffer.concat([
    fields(u16(0), u16(names.length), u16(6 + names.length * 12), ...records),
    ...names.map(([, text]) => text),
  ])
}

const checksum = (data) => {
  let sum = 0
  for (let i = 0; i < data.length; i += 4)
    sum =
      (sum + [0, 1, 2, 3].reduce((v, k) => v * 256 + (data[i + k] ?? 0), 0)) >>>
      0
  return sum
}

/** glyphs — Map: символ → сетка из true/false; size — высота кадра, gap — просвет между буквами */
export function encodeTtf(family, glyphs, { size, baseline, gap }) {
  const list = [...glyphs].sort(
    ([a], [b]) => a.codePointAt(0) - b.codePointAt(0),
  )
  const codes = list.map(([char]) => char.codePointAt(0))
  // глиф 0 — «нет такого символа»: пустое место
  const grids = [[[]], ...list.map(([, grid]) => grid)]
  const contours = grids.map((grid) => outlines(grid, baseline))
  const advance = grids.map((grid) => (grid[0].length + gap) * UNIT)
  const data = contours.map(glyphData)
  const offsets = [0]
  for (const d of data) offsets.push(offsets.at(-1) + d.length)

  const ascent = baseline * UNIT
  const descent = (baseline - size) * UNIT
  const width = Math.max(...advance)
  const count = grids.length
  const maxPoints = Math.max(...contours.map((c) => c.flat().length))
  const maxContours = Math.max(...contours.map((c) => c.length))
  const left = contours.map((c) => Math.min(...c.flat().map((p) => p[0]), 1e4))

  const tables = {
    "OS/2": fields(
      ...[4, Math.round(width / 2), 400, 5, 0].map(u16),
      ...[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0].map(i16),
      ...Array.from({ length: 10 }, () => [1, 0]),
      ...[1 | (1 << 9), 0, 0, 0].map(u32), // латиница и кириллица
      u32(0x20202020),
      ...[0x40, codes[0], codes.at(-1)].map(u16),
      ...[ascent, descent, 0].map(i16),
      ...[ascent, -descent].map(u16),
      ...[1 | (1 << 2), 0].map(u32),
      ...[0, 0].map(i16),
      ...[0, 32, 1].map(u16),
    ),
    cmap: cmapTable(codes),
    glyf: Buffer.concat(data),
    head: fields(
      ...[0x10000, 0x10000, 0, 0x5f0f3cf5].map(u32),
      ...[0b1011, size * UNIT].map(u16),
      ...[0, 0, 0, 0].map(u32), // даты пустые: файл не меняется от сборки к сборке
      ...[0, descent, width, ascent].map(i16),
      ...[0, size].map(u16),
      ...[2, 1, 0].map(i16),
    ),
    hhea: fields(
      u32(0x10000),
      ...[ascent, descent, 0].map(i16),
      u16(width),
      ...[0, 0, width, 1, 0, 0, 0, 0, 0, 0, 0].map(i16),
      u16(count),
    ),
    hmtx: fields(
      ...advance.flatMap((a, i) => [
        u16(a),
        i16(left[i] === 1e4 ? 0 : left[i]),
      ]),
    ),
    loca: fields(...offsets.map(u32)),
    maxp: fields(
      u32(0x10000),
      ...[count, maxPoints, maxContours, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0].map(
        u16,
      ),
    ),
    name: nameTable(family),
    post: fields(u32(0x30000), ...[0, 0, 0, 0, 0, 0, 0].map(u32)),
  }

  const names = Object.keys(tables)
  const power = Math.floor(Math.log2(names.length))
  const range = 16 * 2 ** power
  let offset = 12 + names.length * 16
  const directory = []
  const body = []
  let headAt = 0
  for (const name of names) {
    const table = tables[name]
    if (name === "head") headAt = offset
    directory.push(
      Buffer.from(name),
      fields(...[checksum(table), offset, table.length].map(u32)),
    )
    const padding = Buffer.alloc((4 - (table.length % 4)) % 4)
    body.push(table, padding)
    offset += table.length + padding.length
  }
  const file = Buffer.concat([
    fields(
      u32(0x10000),
      ...[names.length, range, power, names.length * 16 - range].map(u16),
    ),
    ...directory,
    ...body,
  ])
  file.writeUInt32BE((0xb1b0afba - checksum(file)) >>> 0, headAt + 8)
  return file
}
