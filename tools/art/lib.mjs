// Общие инструменты процедурной пиксельной графики: PNG, холст, дизеринг, контур
import { deflateSync } from "node:zlib"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname } from "node:path"

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, "ascii"), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

export function encodePng(width, height, rgba) {
  const stride = width * 4 + 1
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4)
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8 // 8 бит на канал
  header[9] = 6 // RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ])
}

const colorCache = new Map()
export function rgb(hex) {
  let color = colorCache.get(hex)
  if (!color) {
    // #rrggbb или #rrggbbaa (полупрозрачный)
    color = [1, 3, 5, 7].map((i) =>
      i < hex.length ? parseInt(hex.slice(i, i + 2), 16) : 255,
    )
    colorCache.set(hex, color)
  }
  return color
}

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]

/** Упорядоченный дизеринг: true — пиксель берёт «следующий» цвет при доле t (0..1) */
export const dither = (x, y, t) => t * 16 > BAYER[y & 3][x & 3] + 0.5

/** Детерминированный шум 0..1 для координаты */
export function hash(x, y, seed = 0) {
  let h =
    (Math.imul(x, 374761393) +
      Math.imul(y, 668265263) +
      Math.imul(seed, 1274126177)) |
    0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Детерминированный генератор случайных чисел 0..1 */
export function rng(seed) {
  let s = seed >>> 0 || 1
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296
}

export class Img {
  constructor(width, height) {
    this.w = width
    this.h = height
    this.px = Buffer.alloc(width * height * 4)
  }

  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h
  }

  set(x, y, color) {
    x = Math.round(x)
    y = Math.round(y)
    if (!this.inside(x, y)) return this
    const [r, g, b, a] = rgb(color)
    const i = (y * this.w + x) * 4
    this.px[i] = r
    this.px[i + 1] = g
    this.px[i + 2] = b
    this.px[i + 3] = a
    return this
  }

  clear(x, y) {
    if (this.inside(x, y)) this.px[(y * this.w + x) * 4 + 3] = 0
    return this
  }

  isSet(x, y) {
    return this.inside(x, y) && this.px[(y * this.w + x) * 4 + 3] > 0
  }

  rect(x, y, width, height, color) {
    for (let j = y; j < y + height; j++) {
      for (let i = x; i < x + width; i++) this.set(i, j, color)
    }
    return this
  }

  disc(cx, cy, r, color) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
      for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.01) this.set(x, y, color)
      }
    }
    return this
  }

  /** Линия толщиной 1 px (Брезенхэм) */
  line(x0, y0, x1, y1, color) {
    x0 = Math.round(x0)
    y0 = Math.round(y0)
    x1 = Math.round(x1)
    y1 = Math.round(y1)
    const dx = Math.abs(x1 - x0)
    const dy = -Math.abs(y1 - y0)
    const sx = x0 < x1 ? 1 : -1
    const sy = y0 < y1 ? 1 : -1
    let err = dx + dy
    for (;;) {
      this.set(x0, y0, color)
      if (x0 === x1 && y0 === y1) break
      const e2 = 2 * err
      if (e2 >= dy) {
        err += dy
        x0 += sx
      }
      if (e2 <= dx) {
        err += dx
        y0 += sy
      }
    }
    return this
  }

  /** Толстая ломаная: диски радиуса r вдоль отрезков */
  thick(points, r, color) {
    for (let i = 0; i < points.length - 1; i++) {
      const [x0, y0] = points[i]
      const [x1, y1] = points[i + 1]
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3) + 1
      for (let s = 0; s <= steps; s++) {
        const t = s / steps
        this.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, color)
      }
    }
    return this
  }

  /** Заливка многоугольника по центрам пикселей */
  poly(points, color) {
    const ys = points.map((p) => p[1])
    const minY = Math.floor(Math.min(...ys))
    const maxY = Math.ceil(Math.max(...ys))
    for (let y = minY; y <= maxY; y++) {
      const cy = y + 0.5
      const xs = []
      for (let i = 0; i < points.length; i++) {
        const [x0, y0] = points[i]
        const [x1, y1] = points[(i + 1) % points.length]
        if ((y0 <= cy && y1 > cy) || (y1 <= cy && y0 > cy)) {
          xs.push(x0 + ((cy - y0) / (y1 - y0)) * (x1 - x0))
        }
      }
      xs.sort((a, b) => a - b)
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (
          let x = Math.ceil(xs[i] - 0.5);
          x <= Math.floor(xs[i + 1] - 0.5);
          x++
        ) {
          this.set(x, y, color)
        }
      }
    }
    return this
  }

  /** Контур 1 px вокруг непрозрачных пикселей (по 4 соседям) */
  outline(color) {
    const add = []
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.isSet(x, y)) continue
        if (
          this.isSet(x - 1, y) ||
          this.isSet(x + 1, y) ||
          this.isSet(x, y - 1) ||
          this.isSet(x, y + 1)
        ) {
          add.push([x, y])
        }
      }
    }
    for (const [x, y] of add) this.set(x, y, color)
    return this
  }

  /** Копирует область src в эту картинку (прозрачные пиксели пропускаются) */
  blit(src, dx, dy, { sx = 0, sy = 0, w = src.w, h = src.h } = {}) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!src.isSet(sx + x, sy + y)) continue
        const s = ((sy + y) * src.w + sx + x) * 4
        const tx = dx + x
        const ty = dy + y
        if (!this.inside(tx, ty)) continue
        src.px.copy(this.px, (ty * this.w + tx) * 4, s, s + 4)
      }
    }
    return this
  }

  save(path) {
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, encodePng(this.w, this.h, this.px))
  }
}

/**
 * Части кадра для генераторов персонажей (герой, враги). Каждая часть — свой слой Layer,
 * вокруг неё рисуется свой контур 1 px: так шляпа отделяется от морды, а рукав — от кимоно.
 * Координаты частей задаются для фигуры, сдвинутой в кадре width×height на ox и oy.
 * Цвета в слоях — буквы палитры генератора или сразу цвета: их расшифровывает он сам
 */
export function frameLayers(width, height, ox = 0, oy = 0) {
  class Layer {
    constructor({ edge = "o", soft = false, floor = Infinity } = {}) {
      this.px = new Map()
      this.clipped = false // часть не поместилась в кадр
      this.edge = edge // цвет контура вокруг части, null — без контура
      this.soft = soft // мягкий контур (свечение) ложится только на пустые пиксели
      this.floor = floor // нижняя строка части: дальше она лежит на земле и не рисуется
    }

    set(x, y, c) {
      if (Math.round(y) > this.floor) return this
      x = Math.round(x) + ox
      y = Math.round(y) + oy
      if (x < 0 || y < 0 || x >= width || y >= height) {
        this.clipped = true
        return this
      }
      this.px.set(y * width + x, c)
      return this
    }

    /** Цвет в точке или undefined, если там пусто */
    get(x, y) {
      x = Math.round(x) + ox
      y = Math.round(y) + oy
      if (x < 0 || y < 0 || x >= width || y >= height) return undefined
      return this.px.get(y * width + x)
    }

    ascii(rows, x0, y0) {
      rows.forEach((row, y) =>
        [...row].forEach((c, x) => c !== "." && this.set(x0 + x, y0 + y, c)),
      )
      return this
    }

    disc(cx, cy, r, c) {
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) {
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.01) this.set(x, y, c)
        }
      }
      return this
    }

    /** Толстая ломаная, радиус меняется от r0 к r1 по длине — так рисуются расклёшенные хакама */
    taper(points, r0, r1, c) {
      const lengths = points
        .slice(1)
        .map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]))
      const total = lengths.reduce((a, b) => a + b, 0)
      let done = 0
      for (let i = 0; i < points.length - 1; i++) {
        const [x0, y0] = points[i]
        const [x1, y1] = points[i + 1]
        const steps = Math.ceil(lengths[i] * 3) + 1
        for (let s = 0; s <= steps; s++) {
          const t = s / steps
          const k = (done + lengths[i] * t) / total
          this.disc(
            x0 + (x1 - x0) * t,
            y0 + (y1 - y0) * t,
            r0 + (r1 - r0) * k,
            c,
          )
        }
        done += lengths[i]
      }
      return this
    }

    line(points, r, c) {
      return this.taper(points, r, r, c)
    }

    /** Линия толщиной 1 px */
    pixelLine(x0, y0, x1, y1, c) {
      const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
      for (let i = 0; i <= steps; i++)
        this.set(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, c)
      return this
    }

    /** Заливка многоугольника по центрам пикселей; color(x, y) — буква цвета для пикселя */
    poly(points, color) {
      const ys = points.map((p) => p[1])
      for (
        let y = Math.floor(Math.min(...ys));
        y <= Math.ceil(Math.max(...ys));
        y++
      ) {
        const cy = y + 0.5
        const xs = []
        for (let i = 0; i < points.length; i++) {
          const [x0, py0] = points[i]
          const [x1, py1] = points[(i + 1) % points.length]
          if ((py0 <= cy && py1 > cy) || (py1 <= cy && py0 > cy))
            xs.push(x0 + ((cy - py0) / (py1 - py0)) * (x1 - x0))
        }
        xs.sort((a, b) => a - b)
        for (let i = 0; i + 1 < xs.length; i += 2) {
          for (
            let x = Math.ceil(xs[i] - 0.5);
            x <= Math.floor(xs[i + 1] - 0.5);
            x++
          )
            this.set(x, y, typeof color === "function" ? color(x, y) : color)
        }
      }
      return this
    }
  }

  /**
   * Накладывает части по порядку; вокруг каждой части рисуется контур по 4 соседям —
   * тёмный или мягкий (свечение) поверх фона. clipped — часть или её контур
   * вышли за кадр и обрезаны
   */
  function composite(parts) {
    const frame = new Map()
    let clipped = parts.some((part) => part.clipped)
    for (const part of parts) {
      const outline = new Set()
      for (const key of part.edge === null ? [] : part.px.keys()) {
        const x = key % width
        const y = Math.floor(key / width)
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = x + dx
          const ny = y + dy
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
            clipped = true
            continue
          }
          if (!part.px.has(ny * width + nx)) outline.add(ny * width + nx)
        }
      }
      for (const key of outline)
        if (!part.soft || !frame.has(key)) frame.set(key, part.edge)
      for (const [key, c] of part.px) frame.set(key, c)
    }
    return { frame, clipped }
  }

  return { Layer, composite }
}

/**
 * JSON листа кадров в формате экспорта Aseprite: json-array, имена кадров "0", "1", …, тег
 * анимации — подряд идущие кадры с одинаковым tag. frames — [{ tag, ms }], columns — сколько
 * кадров в ряду листа, по умолчанию все
 */
export function asepriteJson(
  frames,
  width,
  height,
  image,
  columns = frames.length,
) {
  const frameTags = []
  frames.forEach((f, i) => {
    const last = frameTags.at(-1)
    if (last && last.name === f.tag) last.to = i
    else
      frameTags.push({
        name: f.tag,
        from: i,
        to: i,
        direction: "forward",
        color: "#000000ff",
      })
  })
  return {
    frames: frames.map((f, i) => ({
      filename: String(i),
      frame: {
        x: (i % columns) * width,
        y: Math.floor(i / columns) * height,
        w: width,
        h: height,
      },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: width, h: height },
      sourceSize: { w: width, h: height },
      duration: f.ms,
    })),
    meta: {
      app: "https://www.aseprite.org/",
      version: "1.3",
      image,
      format: "RGBA8888",
      size: {
        w: width * columns,
        h: height * Math.ceil(frames.length / columns),
      },
      scale: "1",
      frameTags,
      layers: [{ name: "Layer 1", opacity: 255, blendMode: "normal" }],
      slices: [],
    },
  }
}

/** Увеличенная копия картинки на фоне — для просмотра результата */
export function enlarge(img, scale, background) {
  const out = new Img(img.w * scale, img.h * scale)
  if (background) out.rect(0, 0, out.w, out.h, background)
  for (let y = 0; y < img.h; y++) {
    for (let x = 0; x < img.w; x++) {
      if (!img.isSet(x, y)) continue
      const s = (y * img.w + x) * 4
      for (let j = 0; j < scale; j++) {
        for (let i = 0; i < scale; i++) {
          img.px.copy(
            out.px,
            ((y * scale + j) * out.w + x * scale + i) * 4,
            s,
            s + 4,
          )
        }
      }
    }
  }
  return out
}
