import Phaser from "phaser"
import {
  ASSETS,
  GAME_HEIGHT,
  GAME_WIDTH,
  HEART,
  REGISTRY,
  SCENES,
  SHURIKEN_ICON,
} from "../constants"

/** Отступ HUD от края экрана и расстояния между значками: в ряду и между рядами */
const MARGIN = 8
const ICON_GAP = 2
const ROW_GAP = 3

/** Ряды значков сверху вниз. value и max — ключи registry: сколько полных и сколько всего */
const ROWS = [
  {
    texture: ASSETS.health,
    icon: HEART,
    value: REGISTRY.health,
    max: REGISTRY.maxHealth,
  },
  {
    texture: ASSETS.shurikenIcon,
    icon: SHURIKEN_ICON,
    value: REGISTRY.shurikens,
    max: REGISTRY.maxShurikens,
  },
]

const LEVEL = { number: "Уровень 1", name: "Бамбуковый храм" }

/** Название уровня: высота на старте и на паузе (там под ним стоит окно меню) и цвета */
const TITLE = { introY: 88, pausedY: 8, number: 0xc99a3e, name: 0xf3ede0 }
/** Название на старте уровня, мс: появляется, держится и гаснет */
const INTRO = { delay: 250, fade: 350, hold: 2200 }

/** Затемнение уровня на паузе */
const DIM = { color: 0x0d0c10, alpha: 0.55 }

/**
 * HUD поверх уровня. Работает параллельно с Level: не двигается вместе с камерой и не замирает
 * на паузе. Сердца и сюрикены берёт из registry: Level пишет, HUD перерисовывается по событию
 * changedata. Название уровня видно только на старте и на паузе. Затемняет паузу тоже HUD,
 * а не React: так значки и название остаются яркими
 */
export class Hud extends Phaser.Scene {
  private title!: Phaser.GameObjects.Container
  private dim!: Phaser.GameObjects.Rectangle

  constructor() {
    super(SCENES.hud)
  }

  create(): void {
    this.dim = this.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, DIM.color, DIM.alpha)
      .setOrigin(0, 0)
      .setVisible(false)

    let y = MARGIN
    const unsubscribe = ROWS.map((row) => {
      const off = this.addRow(y, row)
      y += row.icon.height + ROW_GAP
      return off
    })

    this.title = this.add.container(0, TITLE.introY, [
      this.centeredText(0, ASSETS.fontText, LEVEL.number, TITLE.number),
      this.centeredText(13, ASSETS.fontTitle, LEVEL.name, TITLE.name),
    ])
    this.tweens.add({
      targets: this.title.setAlpha(0),
      alpha: 1,
      delay: INTRO.delay,
      duration: INTRO.fade,
      hold: INTRO.hold,
      yoyo: true,
    })

    // registry и события уровня переживают HUD: подписки снимаем вместе с ним
    const level = this.scene.get(SCENES.level).events
    level.on(Phaser.Scenes.Events.PAUSE, this.showPause, this)
    level.on(Phaser.Scenes.Events.RESUME, this.hidePause, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      unsubscribe.forEach((off) => off())
      level.off(Phaser.Scenes.Events.PAUSE, this.showPause, this)
      level.off(Phaser.Scenes.Events.RESUME, this.hidePause, this)
    })
  }

  private showPause(): void {
    // Пауза могла застать название на старте уровня
    this.tweens.killTweensOf(this.title)
    this.title.setAlpha(1).setY(TITLE.pausedY)
    this.dim.setVisible(true)
  }

  private hidePause(): void {
    this.title.setAlpha(0)
    this.dim.setVisible(false)
  }

  /** Надпись по центру экрана. Координаты целые, иначе пиксели букв поплывут */
  private centeredText(
    y: number,
    font: string,
    text: string,
    color: number,
  ): Phaser.GameObjects.BitmapText {
    const label = this.add.bitmapText(0, y, font, text).setTint(color)
    return label.setX(Math.round((GAME_WIDTH - label.width) / 2))
  }

  /** Ряд значков, который сам следит за registry. Возвращает функцию отписки */
  private addRow(
    y: number,
    { texture, icon, value, max }: (typeof ROWS)[number],
  ): () => void {
    const count = (key: string) =>
      (this.registry.get(key) as number | undefined) ?? 0
    const icons = Array.from({ length: count(max) }, (_, i) =>
      this.add
        .image(MARGIN + i * (icon.width + ICON_GAP), y, texture)
        .setOrigin(0, 0),
    )
    const show = () =>
      icons.forEach((image, i) =>
        image.setFrame(i < count(value) ? icon.full : icon.empty),
      )
    show()
    this.registry.events.on(`changedata-${value}`, show)
    return () => this.registry.events.off(`changedata-${value}`, show)
  }
}
