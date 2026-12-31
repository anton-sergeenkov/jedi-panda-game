// Эффекты боя. Искры — вспышка там, где световой меч достал врага или отбил кинжал: тёплая,
// чтобы не сливаться с зелёным следом клинка. Удар по щиту сёгуна высекает стальные.
// Кадры 32×32, центр вспышки — в центре кадра
import { Img, asepriteJson, frameLayers } from "./lib.mjs"
import { STEEL } from "./palette.mjs"

const SIZE = 32
const { Layer, composite } = frameLayers(SIZE, SIZE, SIZE / 2, SIZE / 2)

/**
 * От белого жара к остывающей искре: hit — удар попал, block — его отбил призрачный щит. У щита
 * искры не цвета огня: иначе не видно, что удар не прошёл
 */
const TONES = {
  hit: ["#fff8e6", "#ffdf8f", "#ff9a3d", "#c4452a"],
  block: ["#ffffff", STEEL.light, STEEL.base, STEEL.dark],
}

/** Лучи и искры разлетаются по этим углам, градусы; k — во сколько раз дальше обычного */
const SPREAD = [
  { angle: 24, k: 1.15 },
  { angle: 78, k: 0.8 },
  { angle: 128, k: 0.95 },
  { angle: 204, k: 1.1 },
  { angle: 252, k: 0.75 },
  { angle: 318, k: 1 },
]
/**
 * Кадры: core — радиус раскалённой середины, from и to — где у луча начало и конец, px от
 * центра, heat — цвета луча от центра к концу, drop — на сколько искры успели упасть
 */
const FRAMES = [
  { ms: 40, core: 3, from: 0, to: 8, heat: [0, 1] },
  { ms: 50, core: 4, from: 0, to: 13, heat: [0, 0, 1, 2] },
  { ms: 60, core: 0, from: 7, to: 13, heat: [0, 1, 2], drop: 0.5 },
  { ms: 70, core: 0, from: 11, to: 14, heat: [2, 3], drop: 1.5 },
]

function drawFrame({ core, from, to, heat, drop = 0 }, tones) {
  const rays = new Layer({ edge: null })
  for (const { angle, k } of SPREAD) {
    const a = (angle * Math.PI) / 180
    for (let r = from * k; r <= to * k; r += 0.5) {
      const t = (r - from * k) / ((to - from) * k + 0.01)
      rays.set(
        Math.cos(a) * r,
        -Math.sin(a) * r + drop,
        tones[heat[Math.floor(t * heat.length)]],
      )
    }
  }
  const middle = new Layer({ edge: null })
  if (core) middle.disc(0, 0, core, tones[1]).disc(0, 0, core - 1, tones[0])
  return composite([rays, middle]).frame
}

/** Лист кадров в одну строку и JSON в формате экспорта Aseprite */
export function buildHitSparks() {
  const frames = Object.entries(TONES).flatMap(([tag, tones]) =>
    FRAMES.map((frame) => ({ ...frame, tag, tones })),
  )
  const img = new Img(SIZE * frames.length, SIZE)
  frames.forEach((f, i) => {
    for (const [key, color] of drawFrame(f, f.tones))
      img.set((key % SIZE) + i * SIZE, Math.floor(key / SIZE), color)
  })
  return { img, json: asepriteJson(frames, SIZE, SIZE, "hit.png") }
}
