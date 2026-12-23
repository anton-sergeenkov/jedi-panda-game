// HUD: значки здоровья героя — полное сердце и пустое, кадры 11×10 в одну строку
import { Img, frameLayers } from "./lib.mjs"
import { RED } from "./palette.mjs"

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
export function buildHealthIcons() {
  const { width: w, height: h } = HEART
  const { Layer, composite } = frameLayers(w, h, 1)
  const img = new Img(w * 2, h)
  ;[FULL, EMPTY].forEach((rows, i) => {
    const { frame } = composite([new Layer().ascii(rows, 0, 1)])
    for (const [key, c] of frame)
      img.set((key % w) + i * w, Math.floor(key / w), PAL[c])
  })
  return img
}
