// Собирает ролик: node @misc/trailer/video.mjs → trailer.mp4 рядом. Только macOS: кодирует
// encode.swift, ему нужны инструменты командной строки Xcode.
//   --silent      без звука
//   --scale 6     4K вместо 1080p
//   --out <путь>  куда сохранить
//
// Порядок: опорные кадры сцен (шерсть и палитры) → картинки панды для каждой позы → кадры
// целиком. Всё, кроме опорных кадров, раздаётся потокам по одному кадру
import { execFileSync, spawn } from "node:child_process"
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { cpus, tmpdir } from "node:os"
import { dirname, join, resolve as absolute } from "node:path"
import { fileURLToPath } from "node:url"
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads"
import { Img } from "../../tools/art/lib.mjs"
import { buildPanda } from "./panda.mjs"
import {
  addRoots,
  choosePalettes,
  cleanIslands,
  cleanSpecks,
  drawFigure,
  growFur,
  joinPalettes,
  quantize,
  rootFur,
  shade,
} from "./paint.mjs"
import { renderHere, renderPanda } from "./render.mjs"
import { FPS, H, SHOTS, W } from "./shots.mjs"

// ---------- панда в одной позе ----------

/** Ширина картинки панды: с запасом по краям, если камера в сцене движется вбок */
const widthOf = (shot) => W + 2 * (shot.pad ?? 0)
const shadeFigure = (g, w, { light, power, pose }) =>
  shade(g, w, H, light, power, pose.closeUp)

/** Шерсть и палитры сцены по её опорным кадрам */
export async function prepareLook(shot) {
  const w = widthOf(shot)
  const cache = new Map()
  const render = async (t) => {
    if (!cache.has(t)) {
      const figure = shot.figure(t)
      const g = await renderPanda({ w, h: H, ...figure })
      cache.set(t, { figure, g, groups: buildPanda(figure.pose).groups })
    }
    return cache.get(t)
  }
  let roots = []
  for (const t of shot.look.roots) {
    const { figure, g, groups } = await render(t)
    const own = rootFur(g, w, H, groups, figure.coat)
    const { camera } = figure
    roots = addRoots(roots, own, { g, w, h: H, camera, groups })
  }
  const palettes = []
  for (const times of shot.look.palettes) {
    const frames = []
    let figure
    for (const t of times) {
      const one = await render(t)
      figure = one.figure
      const buffers = shadeFigure(one.g, w, figure)
      const { owner } = growFur(one.g, buffers, w, H, {
        ...figure,
        groups: one.groups,
        roots,
      })
      frames.push({ buffers, owner })
    }
    palettes.push(choosePalettes(frames, figure.light.exposure, figure.sizes))
  }
  return { roots, palettes }
}

/** Панда на прозрачном фоне: рисует в картинку img шириной widthOf(shot) */
function drawPose(shot, t, { roots, palettes }, img) {
  const { w } = img
  const figure = shot.figure(t)
  const g = renderHere({ w, h: H, ...figure })
  const { groups } = buildPanda(figure.pose)
  const buffers = shadeFigure(g, w, figure)
  const shape = growFur(g, buffers, w, H, { ...figure, groups, roots })
  const palette = (figure.use ?? [0])
    .map((k) => palettes[k])
    .reduce(joinPalettes)
  const painted = quantize(buffers, shape.owner, figure.light.exposure, palette)
  cleanSpecks(painted, buffers.mat, shape.owner, w, H)
  cleanIslands(painted, buffers.mat, shape.owner, w, H)
  drawFigure(img, painted, buffers.mat, shape)
}

// ---------- потоки ----------

if (!isMainThread && workerData?.trailer) {
  const looks = new Map()
  parentPort.on("message", ({ id, kind, shot, t, shown, look, memory }) => {
    if (kind === "look") looks.set(shot, look)
    const figure = new Img(widthOf(SHOTS[shot]), H)
    if (memory) figure.px = Buffer.from(memory)
    if (kind === "pose") drawPose(SHOTS[shot], t, looks.get(shot), figure)
    if (kind === "frame") {
      const img = new Img(W, H)
      const palettes = looks.get(shot)?.palettes
      SHOTS[shot].compose(img, { t, figure, shown, palettes })
      const px = new Uint8Array(img.px)
      parentPort.postMessage({ id, px }, [px.buffer])
      return
    }
    parentPort.postMessage({ id })
  })
}

/** Потоки, которым раздаются позы и кадры */
export class Pool {
  constructor(size = Math.max(1, cpus().length - 1)) {
    this.idle = []
    this.queue = []
    this.waiting = new Map()
    this.workers = Array.from({ length: size }, () => {
      const worker = new Worker(fileURLToPath(import.meta.url), {
        workerData: { trailer: true },
      })
      worker.on("message", ({ id, px }) => {
        const { resolve } = this.waiting.get(id)
        this.waiting.delete(id)
        this.idle.push(worker)
        this.next()
        resolve(px)
      })
      worker.on("error", (error) => {
        for (const { reject } of this.waiting.values()) reject(error)
      })
      this.idle.push(worker)
      return worker
    })
    this.id = 0
  }

  next() {
    while (this.idle.length && this.queue.length) {
      const { job, resolve, reject } = this.queue.shift()
      const worker = this.idle.shift()
      const id = this.id++
      this.waiting.set(id, { resolve, reject })
      worker.postMessage({ id, ...job })
    }
  }

  run(job) {
    return new Promise((resolve, reject) => {
      this.queue.push({ job, resolve, reject })
      this.next()
    })
  }

  /** Одно и то же — каждому потоку. Звать, только пока все свободны */
  tellAll(job) {
    return Promise.all(this.workers.map(() => this.run(job)))
  }

  close() {
    return Promise.all(this.workers.map((worker) => worker.terminate()))
  }
}

/** Картинки панды для поз сцены: момент → общая память с картинкой */
export async function drawPoses(pool, k, times = SHOTS[k].poses ?? []) {
  if (!times.length) return new Map()
  const look = await prepareLook(SHOTS[k])
  await pool.tellAll({ kind: "look", shot: k, look })
  const sheet = new Map()
  await Promise.all(
    times.map((t) => {
      const memory = new SharedArrayBuffer(widthOf(SHOTS[k]) * H * 4)
      sheet.set(t, memory)
      return pool.run({ kind: "pose", shot: k, t, memory })
    }),
  )
  return sheet
}

/** Поза, которая на экране в момент t */
export const poseAt = ({ poses = [] }, t) =>
  poses.findLast((p) => p <= t + 1e-6) ?? poses[0]

// ---------- сборка ----------

/** Кадры всего ролика по порядку: [номер сцены, секунда внутри неё] */
export const timeline = () =>
  SHOTS.flatMap(({ seconds }, k) =>
    Array.from({ length: Math.round(seconds * FPS) }, (_, i) => [k, i / FPS]),
  )

async function build({ out, scale, silent }) {
  const started = Date.now()
  const log = (text) =>
    console.log(
      `${((Date.now() - started) / 1000).toFixed(0).padStart(4)} с  ${text}`,
    )
  const here = dirname(fileURLToPath(import.meta.url))
  const temp = mkdtempSync(join(tmpdir(), "jedi-panda-trailer-"))
  const pool = new Pool()
  try {
    const encoder = join(temp, "encode")
    execFileSync("swiftc", ["-O", "-o", encoder, join(here, "encode.swift")])
    let wav = "-"
    if (!silent) {
      const { encodeWav, mix } = await import("./sound.mjs")
      wav = join(temp, "sound.wav")
      writeFileSync(wav, encodeWav(mix().channels))
    }
    const sheets = []
    for (const [k, { name, poses = [] }] of SHOTS.entries()) {
      sheets.push(await drawPoses(pool, k))
      log(`сцена «${name}»: поз ${poses.length}`)
    }

    const megabits = scale > 3 ? 24 : 8
    // не сразу в out: кодировщик оставляет рядом с видео свой черновик
    const made = join(temp, "trailer.mp4")
    const args = [W, H, scale, FPS, megabits, wav, made].map(String)
    const child = spawn(encoder, args, {
      stdio: ["pipe", "inherit", "inherit"],
    })
    const closed = new Promise((resolve, reject) => {
      child.on("error", reject)
      child.on("close", (code) =>
        code ? reject(new Error(`кодировщик: код ${code}`)) : resolve(),
      )
    })
    closed.catch(() => {})
    child.stdin.on("error", () => {}) // причину назовёт код выхода

    const frames = timeline()
    const ahead = pool.workers.length * 3
    const jobs = []
    const draw = (i) => {
      const [shot, t] = frames[i]
      const shown = poseAt(SHOTS[shot], t)
      const memory = sheets[shot].get(shown)
      return pool.run({ kind: "frame", shot, t, shown, memory })
    }
    for (let i = 0; i < frames.length; i++) {
      while (jobs.length <= i + ahead && jobs.length < frames.length)
        jobs.push(draw(jobs.length))
      const px = await jobs[i]
      jobs[i] = null
      if (!child.stdin.write(px))
        await Promise.race([
          new Promise((resolve) => child.stdin.once("drain", resolve)),
          closed,
        ])
    }
    child.stdin.end()
    await closed
    copyFileSync(made, out)
    log(out)
  } finally {
    await pool.close()
    rmSync(temp, { recursive: true, force: true })
  }
}

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2)
  const value = (name, fallback) => {
    const i = args.indexOf(name)
    return i < 0 ? fallback : args[i + 1]
  }
  const here = dirname(fileURLToPath(import.meta.url))
  await build({
    out: absolute(value("--out", join(here, "trailer.mp4"))),
    scale: Number(value("--scale", 3)),
    silent: args.includes("--silent"),
  })
}

export { FPS, H, SHOTS, W }
