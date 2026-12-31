// Пробный кадр ролика: ночь, луна, панда зажёг меч. Кадр 640×360, как экран игры, увеличен втрое.
//   node @misc/trailer/frame.mjs
// Сохраняет рядом frame.png и compare.png — игровой спрайт и панду из ролика рядом.
//
// Как сделан: panda.mjs — объёмная модель, render.mjs — её форма и свет в буферах, paint.mjs —
// раскраска в пиксели (шерсть прядями, палитра по материалам, контуры), scene.mjs — всё вокруг
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { buildFonts } from "../../tools/art/font.mjs"
import { buildHero } from "../../tools/art/hero.mjs"
import { Img, enlarge } from "../../tools/art/lib.mjs"
import { POSE, buildPanda } from "./panda.mjs"
import {
  LIGHT,
  cleanIslands,
  cleanSpecks,
  drawFigure,
  growFur,
  quantize,
  rootFur,
  shade,
} from "./paint.mjs"
import { project, renderPanda } from "./render.mjs"
import {
  FLYING,
  buildSky,
  drawBlade,
  drawGrass,
  drawGrove,
  drawLeaves,
  drawSparks,
} from "./scene.mjs"

const W = 640
const H = 360
const SCALE = 3

/** scale — пикселей кадра на единицу модели; панда целиком — 100 единиц */
const CAMERA = { scale: 4.2, at: [16, 69], eye: [10, 60], distance: 300 }
/** Направления на источники света; reach — докуда светит меч, bounce — отсвет вокруг него */
const LIGHTS = {
  key: { dir: [-0.5, 0.62, 0.6] },
  rim: { dir: [-0.22, 0.62, -0.72] },
  saber: { reach: 19, bounce: 0.055 },
}
const MOON = { x: 300, y: 100, r: 102 }

async function drawFrame() {
  const { groups, blade } = buildPanda(POSE)
  const g = await renderPanda({
    w: W,
    h: H,
    camera: CAMERA,
    pose: POSE,
    lights: LIGHTS,
  })
  const buffers = shade(g, W, H)
  const roots = rootFur(g, W, H, groups)
  const shape = growFur(g, buffers, W, H, { camera: CAMERA, groups, roots })
  const painted = quantize(buffers, shape.owner, LIGHT.exposure)
  cleanSpecks(painted, buffers.mat, shape.owner, W, H)
  cleanIslands(painted, buffers.mat, shape.owner, W, H)

  const onScreen = blade.map((point) => project(CAMERA, W, H, point))
  const img = buildSky(W, H, MOON)
  drawGrove(img, onScreen)
  drawFigure(img, painted, buffers.mat, shape)
  drawBlade(img, onScreen)
  drawSparks(img, onScreen)
  drawLeaves(img, FLYING, { blade: onScreen })
  drawGrass(img, onScreen, MOON.x)
  console.log(`цветов в панде: ${painted.count}`)
  return img
}

/** Надпись шрифтом игры; возвращает ширину */
function write(img, text, x0, y0, scale) {
  const { img: atlas, xml } = buildFonts().title
  const attributes = (tag) =>
    Object.fromEntries(
      [...tag.matchAll(/(\w+)="(-?\d+)"/g)].map(([, k, v]) => [k, Number(v)]),
    )
  const chars = new Map(
    [...xml.matchAll(/<char [^>]+>/g)].map(([tag]) => {
      const c = attributes(tag)
      return [c.id, c]
    }),
  )
  let x = x0
  for (const letter of text) {
    const c = chars.get(letter.codePointAt(0))
    if (!c) throw new Error(`в шрифте нет «${letter}»`)
    if (c.width) {
      const glyph = new Img(c.width, c.height)
      glyph.blit(atlas, 0, 0, { sx: c.x, sy: c.y, w: c.width, h: c.height })
      img.blit(
        enlarge(glyph, scale),
        x + c.xoffset * scale,
        y0 + c.yoffset * scale,
      )
    }
    x += c.xadvance * scale
  }
  return x - x0
}

/** Слева — стойка из игры, справа — кадр ролика. Головы на экране одного размера */
function drawCompare(frame) {
  const out = new Img(W * SCALE, H * SCALE)
  const half = out.w / 2
  out.rect(0, 0, half, out.h, "#94586a")

  const GAME = 20
  const sprite = new Img(96, 64)
  sprite.blit(buildHero().img, 0, 0, { w: 96, h: 64 })
  out.blit(enlarge(sprite, GAME), half / 2 - 48 * GAME, out.h - 72 * GAME + 60)

  const shot = new Img(half / SCALE, H)
  shot.blit(frame, 0, 0, { sx: 70, w: shot.w, h: H })
  out.blit(enlarge(shot, SCALE), half, 0)
  out.rect(half - 3, 0, 6, out.h, "#1a1220")

  write(out, "В игре", 40, 28, 3)
  write(out, "В ролике", half + 40, 28, 3)
  return out
}

const here = dirname(fileURLToPath(import.meta.url))
const frame = await drawFrame()
enlarge(frame, SCALE).save(join(here, "frame.png"))
drawCompare(frame).save(join(here, "compare.png"))
console.log("frame.png, compare.png")
