// Графика окон меню (React поверх игры): рамка окна и указатель выбранного пункта
import { SABER } from "./hero.mjs"
import { Img } from "./lib.mjs"
import { INK, RED, STEEL } from "./palette.mjs"

/** Сторона угла рамки. Повторена в Menu.module.css */
const CORNER = 5

/**
 * Рамка окна: тёмно-красная линия в 1 px с тёмным контуром, углы скруглены. Тянется под размер
 * окна через border-image: углы неподвижны, растягивается середина
 */
export function buildMenuFrame() {
  const size = CORNER * 2 + 2
  const t = new Img(size, size)
  // начало строки у левого края: 4, 2, 2, дальше 1 — это и есть скругление
  const start = (y) => [4, 2, 2][Math.min(y, size - 1 - y) - 1] ?? 1
  for (let y = 1; y < size - 1; y++)
    t.rect(start(y), y, size - start(y) * 2, 1, RED.dark)
  // доска внутри линии: заходит в углы, дальше её продолжает фон окна
  for (let y = 2; y < size - 2; y++) {
    const x = [4, 3][Math.min(y, size - 1 - y) - 2] ?? 2
    t.rect(x, y, size - x * 2, 1, INK)
  }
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
