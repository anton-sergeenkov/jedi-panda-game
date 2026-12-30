// HUD: значки здоровья героя, здоровья босса и сюрикенов. У каждого два кадра в одну строку:
// полный и пустой
import { Img, frameLayers } from "./lib.mjs"
import { GHOST, RED } from "./palette.mjs"
import { drawShuriken } from "./shuriken.mjs"

export const HEART = { width: 11, height: 10 }

const PAL = {
  o: "#121116", // контур
  R: RED.base,
  r: RED.dark,
  Q: RED.light,
  W: "#f3d6c8", // блик
  D: "#3a2a33", // пустое сердце
  d: "#2a1f27",
}
/** Сердце босса — из призрачного огня: с сердцами героя не спутать */
const GHOSTLY = {
  ...PAL,
  R: GHOST.base,
  r: GHOST.dark,
  Q: GHOST.light,
  W: GHOST.core,
}
/** Пустой сюрикен — тех же тонов, что и пустое сердце */
const SPENT = { light: PAL.D, dark: PAL.d, tip: PAL.D, hole: PAL.o }

// Сердце 9×8 без контура. Свет справа сверху, как в мире игры
const FULL = [
  ".RR...QQ.",
  "RRRR.QQWQ",
  "RRRRRRQQQ",
  "rRRRRRRRR",
  ".rRRRRRR.",
  "..rRRRR..",
  "...rRR...",
  "....r....",
]
const EMPTY = FULL.map((row) => row.replace(/[RQW]/g, "D").replace(/r/g, "d"))

/** Лист из двух кадров: 0 — полное сердце, 1 — пустое */
function drawHearts(pal) {
  const { width: w, height: h } = HEART
  const { Layer, composite } = frameLayers(w, h, 1)
  const img = new Img(w * 2, h)
  ;[FULL, EMPTY].forEach((rows, i) => {
    const { frame } = composite([new Layer().ascii(rows, 0, 1)])
    for (const [key, c] of frame)
      img.set((key % w) + i * w, Math.floor(key / w), pal[c])
  })
  return img
}
export const buildHealthIcons = () => drawHearts(PAL)
export const buildBossHealthIcons = () => drawHearts(GHOSTLY)

export const SHURIKEN = { width: 11, height: 11 }

/** Лист из двух кадров: 0 — сюрикен в запасе, 1 — потраченный */
export function buildShurikenIcons() {
  const { width: w, height: h } = SHURIKEN
  const img = new Img(w * 2, h)
  ;[undefined, SPENT].forEach((tones, i) => {
    const icon = new Img(w, h)
    drawShuriken(icon, [5, 5], 22.5, tones, { tip: 4.9, notch: 2.2, hole: 0.8 })
    img.blit(icon, i * w, 0)
  })
  return img
}
