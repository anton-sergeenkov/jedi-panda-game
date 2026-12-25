// Собирает графику игры в public/.
//   npm run art                      — герой, разбойник, искры удара, фонарь, тайлсет, фоны,
//                                      HUD, шрифт, окна меню, логотип и иконки сайта
//   npm run art -- level             — то же и карта level-01 (затрёт правки, сделанные в Tiled!)
//   npm run art -- --preview <папка> — ещё и увеличенные превью для проверки
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { buildBackgrounds } from "./backgrounds.mjs"
import { buildBandit, buildDagger } from "./bandit.mjs"
import { buildCheckpoint } from "./checkpoint.mjs"
import { buildHitSparks } from "./effects.mjs"
import { buildFonts } from "./font.mjs"
import { buildHero } from "./hero.mjs"
import { buildHealthIcons } from "./hud.mjs"
import { buildLevel01, stringifyMap, tilesetJson } from "./level01.mjs"
import { buildIcon, buildLogo, buildTouchIcon } from "./logo.mjs"
import { enlarge } from "./lib.mjs"
import { buildMenuCursor, buildMenuFrame } from "./menu.mjs"
import { buildTileset } from "./tileset.mjs"

const args = process.argv.slice(2)
const previewAt = args.indexOf("--preview")
const previewDir = previewAt >= 0 ? args[previewAt + 1] : null
const publicDir = join(dirname(fileURLToPath(import.meta.url)), "../../public")

/** Пути — относительно public/ */
const saved = []
function writeFile(path, data) {
  mkdirSync(dirname(join(publicDir, path)), { recursive: true })
  writeFileSync(join(publicDir, path), data)
  saved.push(path)
}
function savePng(path, img, previewScale = 0) {
  img.save(join(publicDir, path))
  saved.push(path)
  if (previewDir && previewScale) {
    enlarge(img, previewScale, "#94586a").save(
      join(previewDir, path.replaceAll("/", "-")),
    )
  }
}

const hero = buildHero()
savePng("assets/sprites/hero.png", hero.img, 8)
writeFile("assets/sprites/hero.json", JSON.stringify(hero.json, null, 1) + "\n")

const bandit = buildBandit()
savePng("assets/sprites/bandit.png", bandit.img, 8)
writeFile(
  "assets/sprites/bandit.json",
  JSON.stringify(bandit.json, null, 1) + "\n",
)
savePng("assets/sprites/dagger.png", buildDagger(), 8)

const hit = buildHitSparks()
savePng("assets/sprites/hit.png", hit.img, 8)
writeFile("assets/sprites/hit.json", JSON.stringify(hit.json, null, 1) + "\n")

const checkpoint = buildCheckpoint()
savePng("assets/sprites/checkpoint.png", checkpoint.img, 8)
writeFile(
  "assets/sprites/checkpoint.json",
  JSON.stringify(checkpoint.json, null, 1) + "\n",
)

savePng("assets/tilesets/temple.png", buildTileset(), 5)
writeFile(
  "assets/tilesets/temple.tsj",
  JSON.stringify(
    {
      ...tilesetJson(),
      image: "temple.png",
      type: "tileset",
      version: "1.10",
      tiledversion: "1.12.2",
    },
    null,
    1,
  ) + "\n",
)
rmSync(join(publicDir, "assets/tilesets/placeholder.png"), { force: true })

for (const [name, img] of Object.entries(buildBackgrounds()))
  savePng(`assets/backgrounds/${name}.png`, img, 2)

savePng("assets/ui/health.png", buildHealthIcons(), 8)

// Шрифт: атлас с разметкой — для Phaser, ttf — для меню React
for (const [name, font] of Object.entries(buildFonts())) {
  if (font.img) {
    savePng(`assets/ui/font-${name}.png`, font.img, 3)
    writeFile(`assets/ui/font-${name}.xml`, font.xml)
  }
  if (font.ttf) writeFile(`assets/ui/font-${name}.ttf`, font.ttf)
}

savePng("assets/ui/menu-frame.png", buildMenuFrame(), 8)
savePng("assets/ui/menu-cursor.png", buildMenuCursor(), 8)

// Логотип для меню; иконки сайта лежат в корне public/, рядом с index.html
savePng("assets/ui/logo.png", buildLogo(), 6)
// Иконка нарисована на сетке 16 и увеличена ровно вдвое: на Retina вкладка покажет её
// 1:1, а без Retina браузер ужмёт 32 → 16 без потерь
savePng("favicon.png", enlarge(buildIcon(), 2), 10)
savePng("apple-touch-icon.png", buildTouchIcon())

if (args.includes("level"))
  writeFile("assets/maps/level-01.tmj", stringifyMap(buildLevel01()))

console.log(saved.map((path) => `public/${path}`).join("\n"))
