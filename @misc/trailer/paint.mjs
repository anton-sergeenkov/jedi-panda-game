// Из буферов — в пиксельную картинку: свет, шерсть прядями, резьба, палитра по материалам, контуры
import { M } from "./panda.mjs"
import { project } from "./render.mjs"
import { clamp, hash3, noise3, smoothstep } from "./sdf.mjs"
import { ornamentAt } from "./ornament.mjs"

export const toLinear = (v) => {
  v /= 255
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
}
export const toSrgb = (v) => {
  v = clamp(v, 0, 1)
  return Math.round(
    255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055),
  )
}
export const hexLinear = (hex) =>
  [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16)))

/** Собственные цвета материалов — середина игровых гамм героя */
const ALBEDO = Object.fromEntries(
  Object.entries({
    FUR: "#8a5f3e",
    CREAM: "#f3d6b0",
    PATCH: "#33231f",
    NOSE: "#231a1b",
    MOUTH: "#4a231f",
    EYE: "#d9f5d6",
    BEARD: "#63432f",
    JADE: "#3f8f70",
    GOLD: "#eab14a",
    CORD: "#c2452f",
    ORN: "#a9d3a0",
    STEEL: "#c3c9da",
    CLAW: "#3a2e30",
    GRIP: "#5c6175",
    EAR: "#4a3028",
    SCLERA: "#4b473c",
    PUPIL: "#0a0c0b",
    GLINT: "#ffffff",
    LID: "#5a3d35",
  }).map(([name, hex]) => [M[name], hexLinear(hex)]),
)
const SHINY = new Set([
  M.JADE,
  M.GOLD,
  M.ORN,
  M.STEEL,
  M.GRIP,
  M.NOSE,
  M.CLAW,
  M.SCLERA,
  M.PUPIL,
])
const METAL = new Set([M.GOLD, M.STEEL, M.GRIP])
/** Насколько материал блестит */
const SPEC = {
  [M.GOLD]: 1.15,
  [M.STEEL]: 1.3,
  [M.GRIP]: 1,
  [M.JADE]: 0.5,
  [M.ORN]: 0.6,
  [M.NOSE]: 0.16,
  [M.CLAW]: 0.7,
  [M.EYE]: 1.6,
  [M.PUPIL]: 1.6,
  [M.SCLERA]: 0.8,
}
/** Собственное свечение: глаза видны и в темноте */
const GLOW = {
  [M.EYE]: [0.2, 0.46, 0.2],
  [M.SCLERA]: [0.012, 0.02, 0.014],
  [M.GLINT]: [3, 3, 3],
}
/** На крупном плане в радужке светятся волокна, а не ровное пятно */
const GLOW_CLOSE = { ...GLOW, [M.EYE]: [0.13, 0.5, 0.2] }

/** Свет сцены, линейный RGB */
export const LIGHT = {
  sky: [0.055, 0.04, 0.115],
  ground: [0.17, 0.065, 0.075],
  key: [0.27, 0.185, 0.19],
  rim: [2.1, 1.75, 1.25],
  saber: [0.25, 4.2, 0.6],
  spec: [0.6, 6, 1],
  // багровое зарево горизонта слева сзади: тонкая розовая кромка на тёмной стороне
  dusk: [1.05, 0.36, 0.4],
  exposure: 1.6,
}

/**
 * Непрерывный цвет каждого пикселя фигуры до раскладки по палитре. power — сила света меча,
 * closeUp — крупный план
 */
export function shade(g, w, h, light = LIGHT, power = 1, closeUp = false) {
  const size = w * h
  const rgb = new Float32Array(size * 3)
  const mat = Uint8Array.from(g.mat)
  for (let i = 0; i < size; i++) {
    if (!g.group[i]) continue
    let extra = g.bias[i]
    // резьба: светлый завиток, у нижнего края — тень, у верхнего — блик
    if (g.panel[i] === 1 || g.panel[i] === 2) {
      const k = ornamentAt(g.panel[i], g.u[i], g.v[i])
      if (k > 0) {
        mat[i] = M.ORN
        if (k < 0.24) extra -= 0.1
      } else if (k > -0.3) extra -= 0.3
    }
    const albedo = ALBEDO[mat[i]]
    const ao = g.ao[i]
    const up = 0.5 + 0.5 * g.ny[i]
    const tone = clamp(1 + extra * 1.6, 0.12, 2)
    // луна за спиной: узкая яркая кромка, на шерсти шире — она просвечивает
    const rim = smoothstep(0.02, SHINY.has(mat[i]) ? 0.34 : 0.26, g.rim[i])
    const shiny = SHINY.has(mat[i])
    const spec = g.spec[i] * (SPEC[mat[i]] ?? 0.03)
    const glow = (closeUp ? GLOW_CLOSE : GLOW)[mat[i]]
    const glowing = closeUp && mat[i] === M.EYE ? tone : 1
    const [nx, ny, nz] = [g.nx[i], g.ny[i], g.nz[i]]
    const dusk =
      smoothstep(0.42, 0.8, -nx * 0.86 + ny * 0.12 - nz * 0.28) *
      (0.4 + 0.6 * ao)
    // металл отражает небо: светлая полоса сверху, тёмная — к земле
    const metal = METAL.has(mat[i])
    const sky = smoothstep(-0.35, 0.95, 2 * nz * ny)
    const shine = metal ? 0.5 + 1.25 * sky : 1
    const streak =
      Math.max(0, -0.28 * nx + 0.347 * ny + 0.895 * nz) ** 26 *
      (metal ? 3.4 : mat[i] === M.JADE ? 0.55 : 0)
    for (let c = 0; c < 3; c++) {
      const diffuse =
        (light.sky[c] * up + light.ground[c] * (1 - up)) * ao +
        light.key[c] * (g.key[i] * shine + streak) * (0.35 + 0.65 * ao)
      const saber = light.saber[c] * g.green[i] * power * (0.45 + 0.55 * ao)
      rgb[i * 3 + c] =
        albedo[c] *
          tone *
          (diffuse + saber + light.rim[c] * rim + light.dusk[c] * dusk) +
        light.spec[c] *
          spec *
          power *
          (METAL.has(mat[i]) ? albedo[c] + 0.15 : 0.35) +
        light.rim[c] * rim * (shiny ? 0.16 : 0.05) +
        (glow ? glow[c] * glowing : 0)
    }
  }
  return { rgb, mat }
}

/** Пряди: доля точек, из которых растут, толщина, px, и насколько их тон отличается от корня */
export const FUR = {
  [M.FUR]: { density: 0.17, width: 2.2, contrast: 0.62 },
  [M.CREAM]: { density: 0.13, width: 2, contrast: 0.22 },
  [M.BEARD]: { density: 0.24, width: 2, contrast: 0.5 },
  [M.PATCH]: { density: 0.2, width: 1.6, contrast: 0.2 },
}

/**
 * Корни прядей. Берутся по одному опорному кадру сцены и запоминаются в координатах своей
 * части тела: дальше каждая прядь едет вместе с ней, и шерсть в движении не мельтешит
 */
export function rootFur(g, w, h, groups, coat = FUR) {
  const roots = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (!g.group[i]) continue
      const { furry, pin } = groups[g.group[i] - 1]
      const fur = coat[g.mat[i]]
      if (!furry || !fur || g.fur[i] < 0.4) continue
      if (hash3(x, y, 5) > fur.density) continue
      roots.push({
        group: g.group[i],
        at: pin.local(g.wx[i], g.wy[i], g.wz[i]),
        long: 0.65 + 0.7 * hash3(x, y, 6),
        // соседние пряди одного тона собираются в клочья
        tone:
          0.62 * noise3(g.wx[i] * 0.5, g.wy[i] * 0.2 + 40, g.wz[i] * 0.5) +
          0.4 * (hash3(x, y, 7) - 0.5),
        curl: (hash3(x, y, 8) - 0.5) * 0.5,
      })
    }
  }
  return roots
}

/** Корень виден, если поверхность в его пикселе не дальше этого от него, единиц модели */
const ROOT_GAP = 1.6

/**
 * Шерсть: пряди растут из точек поверхности по направлению меха и несут цвет своего корня.
 * Поэтому рваными становятся силуэт, границы окраса и света, а внутри ровных мест шума нет.
 * ripple(point) — насколько ветер сейчас отгибает пряди в этой точке, −1..1
 */
export function growFur(
  g,
  buffers,
  w,
  h,
  { camera, groups, roots, coat = FUR, ripple = () => 0 },
) {
  const { rgb, mat } = buffers
  const strands = []
  for (const root of roots) {
    const { pin, contained } = groups[root.group - 1]
    const point = pin.world(...root.at)
    const [x, y] = project(camera, w, h, point).map(Math.floor)
    if (x < 0 || y < 0 || x >= w || y >= h) continue
    const i = y * w + x
    if (g.group[i] !== root.group) continue
    if (Math.abs(g.depth[i] - point[2]) > ROOT_GAP) continue
    const fur = coat[g.mat[i]]
    if (!fur || g.fur[i] < 0.4) continue
    const fl = Math.hypot(g.fx[i], g.fy[i])
    if (fl < 0.12) continue
    strands.push({
      x,
      y,
      i,
      dx: g.fx[i] / fl,
      dy: g.fy[i] / fl,
      length: g.fur[i] * camera.scale * root.long * (0.35 + 0.65 * fl),
      width: fur.width,
      depth: g.depth[i],
      group: root.group,
      contained,
      shift: fur.contrast * root.tone,
      // длинную шерсть ветер треплет сильнее, короткую почти не трогает
      curl: root.curl + 0.42 * ripple(point) * Math.min(1, g.fur[i] / 4),
    })
  }
  // нижние пряди ложатся первыми, верхние — поверх их корней, как черепица
  strands.sort((a, b) => b.x * b.dx + b.y * b.dy - (a.x * a.dx + a.y * a.dy))
  const src = Float32Array.from(rgb)
  const srcMat = Uint8Array.from(mat)
  const owner = Uint8Array.from(g.group)
  const depth = Float32Array.from(g.depth)
  for (const s of strands) {
    const r = src[s.i * 3]
    const gg = src[s.i * 3 + 1]
    const b = src[s.i * 3 + 2]
    const steps = Math.max(2, Math.round(s.length * 1.4))
    for (let k = 0; k <= steps; k++) {
      const t = k / steps
      const half = (s.width / 2) * (1 - t) ** 0.8
      const cx = s.x + s.dx * t * s.length - s.dy * s.curl * t * t * s.length
      const cy = s.y + s.dy * t * s.length + s.dx * s.curl * t * t * s.length
      const tone = 1 + s.shift + (t - 0.45) * s.shift * 0.8
      for (let j = -half; j <= half + 0.01; j += 0.5) {
        const px = Math.round(cx - s.dy * j)
        const py = Math.round(cy + s.dx * j)
        if (px < 0 || py < 0 || px >= w || py >= h) continue
        const q = py * w + px
        if (s.contained && g.group[q] !== s.group) continue
        // только поверх своей части или того, что за ней
        if (owner[q] !== s.group && g.group[q] && depth[q] > s.depth - 1.2)
          continue
        rgb[q * 3] = r * tone
        rgb[q * 3 + 1] = gg * tone
        rgb[q * 3 + 2] = b * tone
        mat[q] = g.mat[s.i]
        owner[q] = s.group
        depth[q] = Math.max(depth[q] || -1e9, s.depth)
      }
    }
  }
  // тонкие черты морды шерсть не закрывает
  for (let i = 0; i < w * h; i++) {
    if (!g.fine[i] || owner[i] !== g.group[i]) continue
    rgb.set(src.subarray(i * 3, i * 3 + 3), i * 3)
    mat[i] = srcMat[i]
  }
  return { owner, depth }
}

// ---------- палитра ----------

const oklab = (r, g, b) => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

export const tonemap = (v, exposure) => 1 - Math.exp(-v * exposure)

/** k-средних в OKLab: немного цветов на материал, как в палитре пиксель-художника */
function kmeans(points, k) {
  if (points.length <= k) return points.map((p) => p.lab)
  const sorted = [...points].sort((a, b) => a.lab[0] - b.lab[0])
  let centers = Array.from({ length: k }, (_, i) => [
    ...sorted[Math.floor(((i + 0.5) / k) * sorted.length)].lab,
  ])
  for (let round = 0; round < 24; round++) {
    const sum = centers.map(() => [0, 0, 0, 0])
    for (const p of points) {
      let best = 0
      let bd = 1e9
      centers.forEach((c, j) => {
        const d =
          (p.lab[0] - c[0]) ** 2 +
          (p.lab[1] - c[1]) ** 2 +
          (p.lab[2] - c[2]) ** 2
        if (d < bd) {
          bd = d
          best = j
        }
      })
      const weight = p.n ** 0.5
      sum[best][0] += p.lab[0] * weight
      sum[best][1] += p.lab[1] * weight
      sum[best][2] += p.lab[2] * weight
      sum[best][3] += weight
    }
    centers = centers.map((c, j) =>
      sum[j][3]
        ? [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]]
        : c,
    )
  }
  return centers
}

const fromOklab = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
}

/** Сколько цветов на материал; у остальных — 4 */
const PALETTE_SIZE = {
  [M.FUR]: 11,
  [M.CREAM]: 11,
  [M.JADE]: 9,
  [M.GOLD]: 9,
  [M.ORN]: 6,
  [M.CORD]: 6,
  [M.BEARD]: 6,
  [M.PATCH]: 5,
  [M.STEEL]: 6,
  [M.GRIP]: 5,
  [M.NOSE]: 5,
  [M.EAR]: 4,
  [M.LID]: 6,
}

/** Общая палитра двух состояний: пока меч разгорается, нужны и ночные цвета, и зелёные */
export const joinPalettes = (a, b) =>
  new Map(
    [...new Set([...a.keys(), ...b.keys()])].map((m) => [
      m,
      [...(a.get(m) ?? []), ...(b.get(m) ?? [])],
    ]),
  )

/** Цвет пикселя фигуры на экране, в OKLab */
const seen = (rgb, i, exposure) =>
  oklab(...[0, 1, 2].map((k) => tonemap(Math.max(0, rgb[i * 3 + k]), exposure)))

/**
 * Подбирает палитры материалов. frames — [{ buffers, owner }]: у сцены ролика палитра общая
 * на несколько опорных кадров, иначе цвета дрожали бы от кадра к кадру. sizes — число цветов
 * там, где нужно не как в PALETTE_SIZE
 */
export function choosePalettes(frames, exposure, sizes) {
  const byMat = new Map()
  for (const { buffers, owner } of frames)
    for (let i = 0; i < owner.length; i++) {
      if (!owner[i]) continue
      const lab = seen(buffers.rgb, i, exposure)
      const m = buffers.mat[i]
      const key = lab.map((q) => Math.round(q * 90)).join()
      if (!byMat.has(m)) byMat.set(m, new Map())
      const bucket = byMat.get(m)
      const known = bucket.get(key)
      if (known) known.n++
      else bucket.set(key, { lab, n: 1 })
    }
  return new Map(
    [...byMat].map(([m, bucket]) => {
      const size = sizes?.[m] ?? PALETTE_SIZE[m] ?? 4
      const centers = kmeans([...bucket.values()], size)
      return [
        m,
        centers.map((c) => ({ lab: c, rgb: fromOklab(c).map(toSrgb) })),
      ]
    }),
  )
}

/** Раскладывает фигуру по палитрам; возвращает sRGB и число цветов */
export function quantize(
  { rgb, mat },
  owner,
  exposure,
  palettes = choosePalettes([{ buffers: { rgb, mat }, owner }], exposure),
) {
  const size = owner.length
  const count = [...palettes.values()].reduce((n, list) => n + list.length, 0)
  const out = new Uint8Array(size * 3)
  const level = new Uint8Array(size)
  for (let i = 0; i < size; i++) {
    if (!owner[i]) continue
    // материала не было в опорных кадрах — ближе всего тёмный мех
    const colors = palettes.get(mat[i]) ?? palettes.get(M.FUR)
    const lab = seen(rgb, i, exposure)
    let best = 0
    let bd = 1e9
    colors.forEach(({ lab: c }, j) => {
      const d =
        (lab[0] - c[0]) ** 2 + (lab[1] - c[1]) ** 2 + (lab[2] - c[2]) ** 2
      if (d < bd) {
        bd = d
        best = j
      }
    })
    out.set(colors[best].rgb, i * 3)
    level[i] = best
  }
  return { out, level, count, palettes }
}

/**
 * Добавляет к корням прядей те, что выросли на местах, открывшихся в другой позе: extra — корни
 * кадра с этой позой, g — его буферы. Там, где шерсть уже есть, новые не нужны
 */
export function addRoots(roots, extra, { g, w, h, camera, groups }) {
  const NEAR = 3
  const taken = new Uint8Array(w * h)
  const place = (root) => {
    const point = groups[root.group - 1].pin.world(...root.at)
    const [x, y] = project(camera, w, h, point).map(Math.floor)
    if (x < 0 || y < 0 || x >= w || y >= h) return null
    const i = y * w + x
    if (g.group[i] !== root.group) return null
    return Math.abs(g.depth[i] - point[2]) > ROOT_GAP ? null : [x, y]
  }
  for (const root of roots) {
    const at = place(root)
    if (!at) continue
    for (let y = at[1] - NEAR; y <= at[1] + NEAR; y++)
      for (let x = at[0] - NEAR; x <= at[0] + NEAR; x++)
        if (x >= 0 && y >= 0 && x < w && y < h) taken[y * w + x] = 1
  }
  const fresh = extra.filter((root) => {
    const at = place(root)
    return at && !taken[at[1] * w + at[0]]
  })
  return [...roots, ...fresh]
}

/** Глаза и рот — детали в 1–2 пикселя, их чистка не трогает */
const TINY = new Set([M.EYE, M.PUPIL, M.SCLERA, M.GLINT, M.MOUTH, M.LID])

/** Одиночные пиксели чужого тона — в тон соседей: в пиксель-арте они читаются как грязь */
export function cleanSpecks({ out, level, palettes }, mat, owner, w, h) {
  for (let pass = 0; pass < 2; pass++) {
    const before = Uint8Array.from(level)
    for (let y = 1; y < h - 1; y++)
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x
        const m = mat[i]
        if (!owner[i] || TINY.has(m)) continue
        const votes = new Map()
        let same = 0
        for (let j = -1; j <= 1; j++)
          for (let k = -1; k <= 1; k++) {
            const q = i + j * w + k
            if (q === i || !owner[q] || mat[q] !== m) continue
            if (before[q] === before[i]) same++
            votes.set(before[q], (votes.get(before[q]) ?? 0) + 1)
          }
        if (same > 1 || !votes.size) continue
        const [best, n] = [...votes].reduce((a, b) => (b[1] > a[1] ? b : a))
        if (n < 3) continue
        level[i] = best
        out.set(palettes.get(m)[best].rgb, i * 3)
      }
  }
}

/** Островки меха чужого окраса меньше limit пикселей закрашиваются цветами вокруг них */
export function cleanIslands({ out }, mat, owner, w, h, limit = 40) {
  const coat = new Set([M.FUR, M.CREAM])
  const seen = new Uint8Array(w * h)
  const around = (i) =>
    [i - 1, i + 1, i - w, i + w].filter((q) => q >= 0 && q < w * h && owner[q])
  for (let start = 0; start < w * h; start++) {
    if (seen[start] || !owner[start] || !coat.has(mat[start])) continue
    const island = [start]
    seen[start] = 1
    for (let k = 0; k < island.length; k++)
      for (const q of around(island[k]))
        if (!seen[q] && mat[q] === mat[start] && owner[q] === owner[start]) {
          seen[q] = 1
          island.push(q)
        }
    if (island.length >= limit) continue
    // от краёв островка к середине
    let left = new Set(island)
    while (left.size) {
      const filled = []
      for (const i of left) {
        const from = around(i).find(
          (q) => !left.has(q) && owner[q] === owner[i] && coat.has(mat[q]),
        )
        if (from !== undefined) filled.push([i, from])
      }
      if (!filled.length) break
      for (const [i, from] of filled) {
        out.copyWithin(i * 3, from * 3, from * 3 + 3)
        mat[i] = mat[from]
        left.delete(i)
      }
    }
  }
}

/** Цвет контура под материал, как у спрайтов игры */
const EDGE = {
  [M.FUR]: [16, 9, 11],
  [M.CREAM]: [44, 26, 28],
  [M.JADE]: [8, 18, 18],
  [M.ORN]: [8, 18, 18],
  [M.GOLD]: [30, 17, 13],
  [M.CORD]: [28, 9, 10],
}
const EDGE_OTHER = [16, 10, 14]
/** Часть отделяется контуром, если она ближе той, что за ней, хотя бы на столько */
const EDGE_GAP = 1.6
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
]

/** Рисует фигуру поверх картинки: заливка и контур 1 px вокруг каждой части */
export function drawFigure(img, { out }, mat, { owner, depth }) {
  const { w, h } = img
  const put = (i, [r, g, b]) => img.px.set([r, g, b, 255], i * 4)
  for (let i = 0; i < w * h; i++)
    if (owner[i]) put(i, out.subarray(i * 3, i * 3 + 3))
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      let front = -1
      const near = []
      for (const [dx, dy] of SIDES) {
        if (!img.inside(x + dx, y + dy)) continue
        const q = i + dy * w + dx
        near.push(q)
        if (!owner[q] || owner[q] === owner[i]) continue
        if (owner[i] && depth[q] < depth[i] + EDGE_GAP) continue
        front = q
      }
      if (front < 0) continue
      // пиксель, зажатый между прядями, — тень в шерсти, а не контур
      const between = near.filter((q) => owner[q] === owner[front]).length >= 3
      put(
        i,
        between
          ? out
              .subarray(front * 3, front * 3 + 3)
              .map((v) => Math.round(v * 0.62))
          : (EDGE[mat[front]] ?? EDGE_OTHER),
      )
    }
}
