// Сюрикен: звезда с четырьмя лезвиями. Один рисунок на всех: он летит, лежит в ящике, показан
// в HUD и в руке героя
import { Img, asepriteJson } from "./lib.mjs"
import { INK, STEEL } from "./palette.mjs"

/** Кадр 13×13: звезда 11×11 и контур */
const SIZE = 13
const RADIUS = { tip: 5.6, notch: 1.9, hole: 0.8 }
const TONES = {
  light: STEEL.light,
  dark: STEEL.dark,
  tip: "#f4f7ff",
  hole: INK,
}

/**
 * Пиксели звезды [x, y, цвет] вокруг точки 0, 0. angle — поворот в градусах. У каждого лезвия
 * одна грань светлая, другая тёмная: так видно, что оно острое, а в полёте — что крутится
 */
export function shurikenPixels(angle, tones = TONES, radius = RADIUS) {
  const reach = Math.ceil(radius.tip)
  const pixels = []
  for (let y = -reach; y <= reach; y++)
    for (let x = -reach; x <= reach; x++) {
      const d = Math.hypot(x, y)
      if (d < radius.hole) {
        pixels.push([x, y, tones.hole])
        continue
      }
      // угол от середины ближайшего лезвия, −45…45
      const turn = (Math.atan2(y, x) * 180) / Math.PI - angle
      const off = ((((turn + 45) % 90) + 90) % 90) - 45
      const a = (Math.abs(off) * Math.PI) / 180
      // край лезвия — отрезок от острия до выемки между лезвиями
      const [nx, ny] = [
        radius.notch * Math.SQRT1_2,
        radius.notch * Math.SQRT1_2,
      ]
      const edge =
        (radius.tip * ny) / (ny * Math.cos(a) + (radius.tip - nx) * Math.sin(a))
      if (d > edge + 0.35) continue
      pixels.push([
        x,
        y,
        d > radius.tip - 1.4 ? tones.tip : off < 0 ? tones.light : tones.dark,
      ])
    }
  return pixels
}

/** Звезда с контуром на своём холсте; center — где её середина */
export function drawShuriken(img, [cx, cy], angle, tones, radius) {
  const star = new Img(img.w, img.h)
  for (const [x, y, color] of shurikenPixels(angle, tones, radius))
    star.set(cx + x, cy + y, color)
  return img.blit(star.outline(INK), 0, 0)
}

/** Четверть оборота: дальше звезда повторяет сама себя */
const SPIN = [0, 22.5, 45, 67.5]

/** Летящий сюрикен: кадры вращения в одну строку и JSON в формате экспорта Aseprite */
export function buildShuriken() {
  const img = new Img(SIZE * SPIN.length, SIZE)
  SPIN.forEach((angle, i) => {
    const frame = drawShuriken(new Img(SIZE, SIZE), [6, 6], angle)
    img.blit(frame, i * SIZE, 0)
  })
  const frames = SPIN.map(() => ({ tag: "spin", ms: 30 }))
  return { img, json: asepriteJson(frames, SIZE, SIZE, "shuriken.png") }
}
