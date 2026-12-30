import Phaser from "phaser"
import { ASSETS, HEART, SCENES, SHURIKEN_ICON } from "../constants"
import { EventBus } from "../EventBus"

const BAR = { width: 200, height: 6, color: 0xa3302a, border: 0xe8e4dc }

/** Загружает ассеты игры с полосой прогресса, запускает заставку и сообщает интерфейсу, что можно показывать меню */
export class Preload extends Phaser.Scene {
  constructor() {
    super(SCENES.preload)
  }

  preload(): void {
    const x = (this.scale.width - BAR.width) / 2
    const y = this.scale.height / 2
    this.add
      .graphics()
      .lineStyle(1, BAR.border)
      .strokeRect(x - 2, y - 2, BAR.width + 4, BAR.height + 4)
    const bar = this.add.graphics()
    this.load.on(Phaser.Loader.Events.PROGRESS, (progress: number) => {
      bar
        .clear()
        .fillStyle(BAR.color)
        .fillRect(x, y, BAR.width * progress, BAR.height)
    })

    // Пути относительные (base: "./" в vite.config.ts): работают на любом хостинге
    this.load.setPath("assets")
    for (const sprite of [
      ASSETS.hero,
      ASSETS.bandit,
      ASSETS.skeleton,
      ASSETS.shogun,
      ASSETS.ghostFire,
      ASSETS.ghostWave,
      ASSETS.ghostWall,
      ASSETS.ghostMark,
      ASSETS.ghostShield,
      ASSETS.hit,
      ASSETS.shuriken,
      ASSETS.crate,
      ASSETS.items,
      ASSETS.checkpoint,
    ])
      this.load.aseprite(
        sprite,
        `sprites/${sprite}.png`,
        `sprites/${sprite}.json`,
      )
    this.load.image(ASSETS.dagger, "sprites/dagger.png")
    for (const hearts of [ASSETS.health, ASSETS.bossHealth])
      this.load.spritesheet(hearts, `ui/${hearts}.png`, {
        frameWidth: HEART.width,
        frameHeight: HEART.height,
      })
    this.load.spritesheet(ASSETS.shurikenIcon, "ui/shuriken.png", {
      frameWidth: SHURIKEN_ICON.width,
      frameHeight: SHURIKEN_ICON.height,
    })
    for (const font of [ASSETS.fontText, ASSETS.fontTitle])
      this.load.bitmapFont(font, `ui/${font}.png`, `ui/${font}.xml`)
    this.load.image(ASSETS.tileset, "tilesets/temple.png")
    this.load.tilemapTiledJSON(ASSETS.level01, "maps/level-01.tmj")
    this.load.image(ASSETS.bgSky, "backgrounds/sky.png")
    this.load.image(ASSETS.bgMountains, "backgrounds/mountains.png")
    this.load.image(ASSETS.bgHills, "backgrounds/hills.png")
    this.load.image(ASSETS.bgBamboo, "backgrounds/bamboo.png")
  }

  create(): void {
    this.scene.start(SCENES.title)
    EventBus.emit("ready")
  }
}
