// Рендер модели в буферы: форма, материалы и свет по отдельности. В цвета их превращает paint.mjs.
// Строки кадра раздаются потокам
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads"
import { cpus } from "node:os"
import { fileURLToPath } from "node:url"
import { clamp, norm3 } from "./sdf.mjs"
import { buildPanda } from "./panda.mjs"

const CHANNELS = {
  group: Uint8Array,
  mat: Uint8Array,
  panel: Uint8Array, // пластина с резьбой: 1 — наплечник, 2 — наруч
  depth: Float32Array,
  nx: Float32Array,
  ny: Float32Array,
  nz: Float32Array,
  wx: Float32Array,
  wy: Float32Array,
  wz: Float32Array,
  u: Float32Array,
  v: Float32Array,
  bias: Float32Array,
  fine: Uint8Array, // тонкая черта поверх шерсти: рот, усы, складки
  ao: Float32Array,
  key: Float32Array, // мягкий лунный свет спереди
  rim: Float32Array, // луна за спиной
  green: Float32Array, // меч
  spec: Float32Array, // блик от меча на металле
  fur: Float32Array, // длина шерсти, 0 — гладко
  fx: Float32Array, // куда на экране растёт мех
  fy: Float32Array,
}
const PANELS = { pauldron: 1, bracer: 2 }

/** Камера: scale — пикселей на единицу у плоскости z = 0, distance — до неё; at — центр кадра */
export const project = (camera, w, h, [x, y, z]) => {
  const k = camera.distance / (camera.distance - z)
  return [
    w / 2 +
      (camera.eye[0] + (x - camera.eye[0]) * k - camera.at[0]) * camera.scale,
    h / 2 -
      (camera.eye[1] + (y - camera.eye[1]) * k - camera.at[1]) * camera.scale,
  ]
}

function renderRows({ w, h, camera, pose, lights, buffers, rows }) {
  const out = Object.fromEntries(
    Object.entries(CHANNELS).map(([name, Type]) => [
      name,
      new Type(buffers[name]),
    ]),
  )
  const model = buildPanda(pose)
  const { groups, blade } = model
  const n = groups.length
  const cx = Float64Array.from(groups, (g) => g.center[0])
  const cy = Float64Array.from(groups, (g) => g.center[1])
  const cz = Float64Array.from(groups, (g) => g.center[2])
  const cr = Float64Array.from(groups, (g) => g.radius)
  const sdf = groups.map((g) => g.sdf)

  /**
   * Расстояние до частей модели из списка list (первые count); те, что дальше уже найденного,
   * не считаются
   */
  const all = Int32Array.from(groups, (_, i) => i)
  const scene = (x, y, z, list = all, count = n) => {
    let d = 1e9
    for (let k = 0; k < count; k++) {
      const i = list[k]
      const far =
        Math.sqrt((x - cx[i]) ** 2 + (y - cy[i]) ** 2 + (z - cz[i]) ** 2) -
        cr[i]
      if (far > d) continue
      if (far > 4) {
        d = Math.min(d, far + 0.5)
        continue
      }
      const v = sdf[i](x, y, z)
      if (v < d) d = v
    }
    return d
  }

  /**
   * Доля света, дошедшего до точки: 0 — в тени. Считаются только части у самого луча: те, что
   * дальше NEAR, не дают ни тени, ни полутени, и на длину шага не влияют
   */
  const path = new Int32Array(n)
  const LONGEST = 6
  const visible = (x, y, z, dx, dy, dz, from, to, soft) => {
    const NEAR = Math.max(LONGEST / 0.9 + 0.1, to / soft)
    let count = 0
    for (let i = 0; i < n; i++) {
      if (i === hiltIndex) continue
      const ox = cx[i] - x
      const oy = cy[i] - y
      const oz = cz[i] - z
      const t = clamp(ox * dx + oy * dy + oz * dz, 0, to + LONGEST)
      const r = cr[i] + NEAR
      const gap = (ox - dx * t) ** 2 + (oy - dy * t) ** 2 + (oz - dz * t) ** 2
      if (gap < r * r) path[count++] = i
    }
    if (!count) return 1
    let light = 1
    let t = from
    for (let i = 0; i < 46 && t < to; i++) {
      const d = scene(x + dx * t, y + dy * t, z + dz * t, path, count)
      if (d < 0.04) return 0
      light = Math.min(light, (soft * d) / t)
      t += clamp(d * 0.9, 0.35, LONGEST)
    }
    return clamp(light, 0, 1)
  }
  const hiltIndex = groups.findIndex(({ name }) => name === "hilt")

  const keyDir = norm3(lights.key.dir)
  const rimDir = norm3(lights.rim.dir)
  const BLADE_SAMPLES = 7
  const samples = Array.from({ length: BLADE_SAMPLES }, (_, i) => {
    const t = (i + 0.5) / BLADE_SAMPLES
    return blade[0].map((v, c) => v + (blade[1][c] - v) * t)
  })

  // меч не горит — считать от него свет незачем
  const lit = pose.blade > 0

  const [ex, ey] = camera.eye
  const ez = camera.distance
  const info = {
    mat: 0,
    bias: 0,
    u: 0,
    v: 0,
    panel: null,
    fur: 0,
    rim: 1,
    ao: 1,
    fine: false,
  }
  for (const row of rows) {
    for (let px = 0; px < w; px++) {
      const i = row * w + px
      const X = camera.at[0] + (px + 0.5 - w / 2) / camera.scale
      const Y = camera.at[1] - (row + 0.5 - h / 2) / camera.scale
      let dx = X - ex
      let dy = Y - ey
      let dz = -ez
      const len = Math.hypot(dx, dy, dz)
      dx /= len
      dy /= len
      dz /= len
      // какие части луч вообще может задеть
      const near = []
      let start = 1e9
      let end = 0
      for (let g = 0; g < n; g++) {
        const ox = cx[g] - ex
        const oy = cy[g] - ey
        const oz = cz[g] - ez
        const b = ox * dx + oy * dy + oz * dz
        const c = ox * ox + oy * oy + oz * oz - b * b
        const r = cr[g]
        if (c > r * r) continue
        const half = Math.sqrt(r * r - c)
        near.push(g)
        start = Math.min(start, b - half)
        end = Math.max(end, b + half)
      }
      if (!near.length) continue
      let t = start
      let hit = -1
      for (let s = 0; s < 160 && t < end; s++) {
        const x = ex + dx * t
        const y = ey + dy * t
        const z = ez + dz * t
        let d = 1e9
        let who = -1
        for (const g of near) {
          const far =
            Math.sqrt((x - cx[g]) ** 2 + (y - cy[g]) ** 2 + (z - cz[g]) ** 2) -
            cr[g]
          if (far > 3) {
            if (far + 0.5 < d) {
              d = far + 0.5
              who = -1
            }
            continue
          }
          const v = sdf[g](x, y, z)
          if (v < d) {
            d = v
            who = g
          }
        }
        if (d < 0.012 && who >= 0) {
          hit = who
          break
        }
        t += d * 0.82
      }
      if (hit < 0) continue

      const x = ex + dx * t
      const y = ey + dy * t
      const z = ez + dz * t
      const f = sdf[hit]
      const e = 0.09
      let nx = f(x + e, y, z) - f(x - e, y, z)
      let ny = f(x, y + e, z) - f(x, y - e, z)
      let nz = f(x, y, z + e) - f(x, y, z - e)
      const nl = Math.hypot(nx, ny, nz) || 1
      nx /= nl
      ny /= nl
      nz /= nl

      info.mat = 0
      info.bias = 0
      info.u = 0
      info.v = 0
      info.panel = null
      info.rim = 1
      info.ao = 1
      info.fine = false
      info.fur = groups[hit].fur?.length ?? 0
      groups[hit].mat(x, y, z, info)

      // затенённость углублений
      let occ = 0
      let weight = 1
      for (const k of [0.6, 1.6, 3.2, 5.6]) {
        occ +=
          weight * Math.max(0, k - scene(x + nx * k, y + ny * k, z + nz * k))
        weight *= 0.52
      }
      const ao = clamp(1 - occ * 0.21 * info.ao, 0, 1)

      const key = Math.max(0, nx * keyDir[0] + ny * keyDir[1] + nz * keyDir[2])
      const back = nx * rimDir[0] + ny * rimDir[1] + nz * rimDir[2]
      const rim =
        back > 0.02
          ? back *
            visible(
              x + nx * 0.3,
              y + ny * 0.3,
              z + nz * 0.3,
              ...rimDir,
              0.6,
              40,
              14,
            )
          : 0

      // клинок светит по всей длине
      let green = 0
      let spec = 0
      let bounce = 0
      for (const [sx, sy, sz] of lit ? samples : []) {
        const lx = sx - x
        const ly = sy - y
        const lz = sz - z
        const dist = Math.hypot(lx, ly, lz)
        bounce +=
          1 / (1 + (dist / (lights.saber.reach * 1.5)) ** 2) / BLADE_SAMPLES
        const cos = (nx * lx + ny * ly + nz * lz) / dist
        // мех и ткань пропускают немного света и с изнанки
        const wrap = (cos + 0.18) / 1.18
        if (wrap <= 0) continue
        const v = visible(
          x + nx * 0.3,
          y + ny * 0.3,
          z + nz * 0.3,
          lx / dist,
          ly / dist,
          lz / dist,
          0.5,
          dist - 1,
          7,
        )
        if (!v) continue
        const fall = 1 / (1 + (dist / lights.saber.reach) ** 2)
        green += (wrap * fall * v) / BLADE_SAMPLES
        // блик: направление на зрителя — против луча
        const hx = lx / dist - dx
        const hy = ly / dist - dy
        const hz = lz / dist - dz
        const hl = Math.hypot(hx, hy, hz)
        const nh = Math.max(0, (nx * hx + ny * hy + nz * hz) / hl)
        spec += (nh ** 36 * fall * v) / BLADE_SAMPLES
      }

      out.group[i] = hit + 1
      out.mat[i] = info.mat
      out.panel[i] = PANELS[info.panel] ?? 0
      out.depth[i] = z
      out.nx[i] = nx
      out.ny[i] = ny
      out.nz[i] = nz
      out.wx[i] = x
      out.wy[i] = y
      out.wz[i] = z
      out.u[i] = info.u
      out.v[i] = info.v
      out.bias[i] = info.bias
      out.fine[i] = info.fine ? 1 : 0
      out.ao[i] = ao
      out.key[i] = key
      out.rim[i] = rim * info.rim
      out.green[i] = green + bounce * lights.saber.bounce * ao
      out.spec[i] = spec
      if (groups[hit].furry) {
        out.fur[i] = info.fur
        const fl = norm3(groups[hit].flow(x, y, z))
        // мех лежит вдоль поверхности
        const across = fl[0] * nx + fl[1] * ny + fl[2] * nz
        out.fx[i] = fl[0] - nx * across
        out.fy[i] = -(fl[1] - ny * across)
      }
    }
  }
}

if (!isMainThread && workerData?.render) {
  renderRows(workerData)
  parentPort.postMessage("done")
}

/** Кадр целиком в этом же потоке: в ролике по потокам раздаются сами кадры */
export function renderHere({ w, h, camera, pose, lights }) {
  const buffers = Object.fromEntries(
    Object.entries(CHANNELS).map(([name, Type]) => [
      name,
      new ArrayBuffer(w * h * Type.BYTES_PER_ELEMENT),
    ]),
  )
  const rows = Array.from({ length: h }, (_, y) => y)
  renderRows({ w, h, camera, pose, lights, buffers, rows })
  return Object.fromEntries(
    Object.entries(CHANNELS).map(([name, Type]) => [
      name,
      new Type(buffers[name]),
    ]),
  )
}

export async function renderPanda({ w, h, camera, pose, lights }) {
  const size = w * h
  const buffers = Object.fromEntries(
    Object.entries(CHANNELS).map(([name, Type]) => [
      name,
      new SharedArrayBuffer(size * Type.BYTES_PER_ELEMENT),
    ]),
  )
  const threads = Math.max(1, cpus().length - 1)
  await Promise.all(
    Array.from({ length: threads }, (_, k) => {
      const rows = []
      for (let y = k; y < h; y += threads) rows.push(y)
      return new Promise((resolve, reject) => {
        const worker = new Worker(fileURLToPath(import.meta.url), {
          workerData: {
            render: true,
            w,
            h,
            camera,
            pose,
            lights,
            buffers,
            rows,
          },
        })
        worker.once("message", resolve)
        worker.once("error", reject)
      })
    }),
  )
  return Object.fromEntries(
    Object.entries(CHANNELS).map(([name, Type]) => [
      name,
      new Type(buffers[name]),
    ]),
  )
}
