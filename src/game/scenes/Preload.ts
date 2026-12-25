import Phaser from "phaser"
import { ASSETS, HEART, SCENES } from "../constants"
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
    this.load.aseprite(ASSETS.hero, "sprites/hero.png", "sprites/hero.json")
    this.load.aseprite(
      ASSETS.bandit,
      "sprites/bandit.png",
      "sprites/bandit.json",
    )
    this.load.image(ASSETS.dagger, "sprites/dagger.png")
    this.load.aseprite(ASSETS.hit, "sprites/hit.png", "sprites/hit.json")
    this.load.aseprite(
      ASSETS.checkpoint,
      "sprites/checkpoint.png",
      "sprites/checkpoint.json",
    )
    this.load.spritesheet(ASSETS.health, "ui/health.png", {
      frameWidth: HEART.width,
      frameHeight: HEART.height,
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
