import type Phaser from "phaser"
import { ASSETS } from "../constants"
import type { Box } from "../logic/strikeArea"

/** Имена в карте Tiled, на которые опирается код. Правила — в @misc/art-pipeline.md */
export const MAP = {
  tileset: "temple",
  decorBackLayer: "decor-back",
  groundLayer: "ground",
  decorFrontLayer: "decor-front",
  objectLayer: "objects",
  spawn: "spawn",
  /** Класс точки-разбойника: точка — там, где стоят его ноги */
  bandit: "bandit",
  /** Класс точки-скелета: точка — там, где стоят его ноги */
  skeleton: "skeleton",
  /** Класс контрольной точки: точка — на земле, под фонарём */
  checkpoint: "checkpoint",
  /** Класс финиша: дойдя до этой точки, герой побеждает */
  finish: "finish",
  /** Класс точки-босса: точка — там, где он стоит, пока герой не вошёл на арену */
  boss: "boss",
  /** Класс прямоугольника-арены: войдя в неё, герой начинает бой с боссом. Без босса не нужна */
  arena: "arena",
  /** Класс ящика: точка — на земле, под серединой его дна */
  crate: "crate",
  /** Свойство тайла: твёрдый только сверху, снизу сквозь него можно запрыгнуть */
  oneWay: "oneWay",
} as const

export type LevelMap = {
  map: Phaser.Tilemaps.Tilemap
  ground: NonNullable<ReturnType<Phaser.Tilemaps.Tilemap["createLayer"]>>
  /** Создаёт декор перед героем: вызывать после создания героя */
  addFrontDecor: () => void
}

/**
 * Строит карту уровня: декор сзади и землю с коллизиями.
 * Слои создаются по порядку отрисовки, поэтому фон надо создать до вызова.
 */
export function createLevelMap(scene: Phaser.Scene, key: string): LevelMap {
  const map = scene.make.tilemap({ key })
  const tileset = map.addTilesetImage(MAP.tileset, ASSETS.tileset)
  if (!tileset) {
    throw new Error(`Карта ${key}: нет тайлсета "${MAP.tileset}"`)
  }
  // Слоёв декора может и не быть
  const decorLayer = (name: string) => {
    if (map.getLayer(name)) map.createLayer(name, tileset)
  }

  decorLayer(MAP.decorBackLayer)
  const ground = map.createLayer(MAP.groundLayer, tileset)
  if (!ground) {
    throw new Error(`Карта ${key}: нет слоя "${MAP.groundLayer}"`)
  }
  // Все тайлы слоя ground твёрдые, мостки — только сверху
  ground.setCollisionByExclusion([-1])
  ground.forEachTile((tile) => {
    if (tile.properties[MAP.oneWay])
      tile.setCollision(false, false, true, false)
  })

  return { map, ground, addFrontDecor: () => decorLayer(MAP.decorFrontLayer) }
}

/** Точки класса type из слоя объектов, слева направо */
export function mapPoints(
  map: Phaser.Tilemaps.Tilemap,
  type: string,
): { x: number; y: number }[] {
  const objects = map.filterObjects(MAP.objectLayer, (o) => o.type === type)
  return (objects ?? [])
    .flatMap(({ x, y }) =>
      x === undefined || y === undefined ? [] : [{ x, y }],
    )
    .sort((a, b) => a.x - b.x)
}

/** Прямоугольники класса type из слоя объектов */
export function mapAreas(map: Phaser.Tilemaps.Tilemap, type: string): Box[] {
  const objects = map.filterObjects(MAP.objectLayer, (o) => o.type === type)
  return (objects ?? []).map(({ x = 0, y = 0, width = 0, height = 0 }) => ({
    left: x,
    right: x + width,
    top: y,
    bottom: y + height,
  }))
}
