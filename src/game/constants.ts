/**
 * Базовое разрешение игры в «игровых» пикселях. На экране оно увеличивается
 * целым множителем: ×2 = 1280×720, ×3 = 1920×1080, ×4 = 2560×1440.
 */
export const GAME_WIDTH = 640
export const GAME_HEIGHT = 360

/** Размер тайла уровня */
export const TILE_SIZE = 16

export const SCENES = {
  boot: "Boot",
  preload: "Preload",
  title: "Title",
  level: "Level",
  hud: "Hud",
} as const

/** Ключи загруженных ассетов */
export const ASSETS = {
  hero: "hero",
  tileset: "tileset-temple",
  level01: "level-01",
  bgSky: "bg-sky",
  bgMountains: "bg-mountains",
  bgHills: "bg-hills",
  bgBamboo: "bg-bamboo",
} as const
