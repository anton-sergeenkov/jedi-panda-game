import Phaser from "phaser"
import { ASSETS, GAME_HEIGHT, GAME_WIDTH } from "../constants"
import { parallaxOffset } from "../logic/parallax"

export type ParallaxLayer = { key: string; factor: number }

/** Фон «сумерки под кровавой луной», от дальнего слоя к ближнему */
export const DUSK_LAYERS: readonly ParallaxLayer[] = [
  { key: ASSETS.bgSky, factor: 0 },
  { key: ASSETS.bgMountains, factor: 0.1 },
  { key: ASSETS.bgHills, factor: 0.25 },
  { key: ASSETS.bgBamboo, factor: 0.5 },
]

/**
 * Слои фона на весь экран. Они не двигаются с камерой (scrollFactor 0),
 * вместо этого прокручивается текстура внутри: слои бесшовные по горизонтали.
 * Создавать до остальных объектов сцены, чтобы фон оказался позади.
 */
export class Parallax {
  private readonly layers: {
    sprite: Phaser.GameObjects.TileSprite
    factor: number
  }[]

  constructor(scene: Phaser.Scene, layers: readonly ParallaxLayer[]) {
    this.layers = layers.map(({ key, factor }) => ({
      sprite: scene.add
        .tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, key)
        .setOrigin(0)
        .setScrollFactor(0),
      factor,
    }))
  }

  /** Сдвигает слои по горизонтальной прокрутке (камеры или заставки) */
  update(scrollX: number): void {
    for (const { sprite, factor } of this.layers) {
      sprite.tilePositionX = parallaxOffset(scrollX, factor)
    }
  }
}
