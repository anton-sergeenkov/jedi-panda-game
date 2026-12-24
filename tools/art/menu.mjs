// Графика окон меню (React поверх игры). Окно — ворота тории, как на уровне: чёрная балка
// с поднятыми концами, красные столбы на чёрных основаниях. Меню висит между столбами
import { SABER } from "./hero.mjs"
import { Img } from "./lib.mjs"
import { GOLD, INK, LACQUER, RED, STEEL } from "./palette.mjs"

/**
 * Рамка тянется под размер окна через border-image: углы неподвижны, растягиваются только
 * одинаковые строки и колонки между ними. Размеры углов повторены в Menu.module.css
 */
const FRAME = { top: 30, side: 25, bottom: 13 }

export function buildMenuFrame() {
  const middle = 4
  const w = FRAME.side * 2 + middle
  const h = FRAME.top + middle + FRAME.bottom
  const t = new Img(w, h)
  const boardEnd = h - FRAME.bottom + 2

  // доска между столбами: заходит в углы рамки, дальше её продолжает фон окна
  t.rect(22, 29, w - 44, boardEnd - 29, INK)
  t.rect(22, boardEnd, w - 44, 1, RED.dark)
  for (const x0 of [14, w - 22]) {
    t.rect(x0, 13, 2, h - 21, RED.dark)
    t.rect(x0 + 2, 13, 4, h - 21, RED.base)
    t.rect(x0 + 6, 13, 2, h - 21, RED.light)
    t.rect(x0 - 2, h - 8, 12, 7, LACQUER.base)
    t.rect(x0 - 2, h - 8, 12, 1, LACQUER.light)
  }
  // нуки — нижняя перекладина, проходит сквозь столбы; на стыках золотые клинья
  t.rect(8, 24, w - 16, 1, RED.light)
  t.rect(8, 25, w - 16, 3, RED.base)
  t.rect(8, 28, w - 16, 1, RED.dark)
  for (const x0 of [16, w - 20])
    t.rect(x0, 25, 4, 1, GOLD.base).rect(x0, 26, 4, 1, GOLD.shade)
  // верхние балки: красная симаки под чёрной касаги, концы подняты
  for (let x = 1; x < w - 1; x++) {
    const toEnd = Math.min(x - 1, w - 2 - x)
    const lift = Math.round(5 * (1 - Math.min(1, toEnd / 20)) ** 2)
    const under = 12 - Math.round(lift / 2)
    if (toEnd > 2) {
      t.rect(x, under, 1, 1, RED.light)
      t.rect(x, under + 1, 1, 2, RED.base)
      t.rect(x, under + 3, 1, 1, RED.dark)
    }
    t.rect(x, 6 - lift, 1, under - 6 + lift, LACQUER.base)
    t.set(x, 6 - lift, LACQUER.light)
  }
  return t.outline(INK)
}

/** Табличка с гербом-лапой между балками, как на воротах уровня */
export function buildMenuCrest() {
  const t = new Img(17, 18)
  t.rect(1, 1, 15, 16, GOLD.shade).rect(2, 2, 13, 14, LACQUER.base)
  const paw = [
    "...gg.gg...",
    ".g.gg.gg.g.",
    "gg.......gg",
    "g...ggg...g",
    "...ggggg...",
    "..ggggggg..",
    "..ggggggg..",
    "...gg.gg...",
  ]
  paw.forEach((row, y) =>
    [...row].forEach((c, x) => c === "g" && t.set(3 + x, 5 + y, GOLD.base)),
  )
  return t.outline(INK)
}

/** Указатель выбранного пункта 22×5: световой меч остриём к надписи */
export function buildMenuCursor() {
  const hilt = 7
  const tip = 20
  const t = new Img(tip + 2, 5)
  // клинок: сердцевина, края и свечение в 1 px вокруг
  t.rect(hilt, 0, tip - hilt, 5, SABER.glow).rect(tip, 1, 1, 3, SABER.glow)
  t.rect(hilt, 1, tip - hilt - 1, 3, SABER.edge).set(tip - 1, 2, SABER.edge)
  t.rect(hilt, 2, tip - hilt, 1, SABER.core)
  // рукоять с рёбрами, навершием и эмиттером
  t.rect(0, 1, hilt, 3, STEEL.base).rect(0, 1, hilt, 1, STEEL.light)
  for (const x of [0, 2, 4]) t.rect(x, 1, 1, 3, STEEL.dark)
  t.rect(hilt - 1, 0, 1, 5, STEEL.dark)
  return t
}
