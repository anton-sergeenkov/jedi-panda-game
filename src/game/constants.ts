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
  bandit: "bandit",
  skeleton: "skeleton",
  shogun: "shogun",
  ghostFire: "ghost-fire",
  ghostWave: "ghost-wave",
  ghostWall: "ghost-wall",
  ghostMark: "ghost-mark",
  ghostShield: "ghost-shield",
  dagger: "dagger",
  hit: "hit",
  shuriken: "shuriken",
  crate: "crate",
  items: "items",
  checkpoint: "checkpoint",
  health: "health",
  bossHealth: "boss-health",
  shurikenIcon: "shuriken-icon",
  fontText: "font-text",
  fontTitle: "font-title",
  tileset: "tileset-temple",
  level01: "level-01",
  bgSky: "bg-sky",
  bgMountains: "bg-mountains",
  bgHills: "bg-hills",
  bgBamboo: "bg-bamboo",
} as const

/**
 * Значки HUD (tools/art/hud.mjs): кадры полного и пустого сердца, целого и потраченного сюрикена.
 * Сердца героя и босса одного размера
 */
export const HEART = { width: 11, height: 10, full: 0, empty: 1 } as const
export const SHURIKEN_ICON = {
  width: 11,
  height: 11,
  full: 0,
  empty: 1,
} as const

/** Ключи в registry игры: Level пишет, Hud читает и перерисовывается по changedata */
export const REGISTRY = {
  health: "hero-health",
  maxHealth: "hero-max-health",
  shurikens: "hero-shurikens",
  maxShurikens: "hero-max-shurikens",
  bossHealth: "boss-health",
  /** 0 — боя с боссом нет, и его сердца не видны */
  maxBossHealth: "boss-max-health",
} as const
