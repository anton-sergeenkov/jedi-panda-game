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

/** Ряд значков. value и max — ключи registry: сколько полных и сколько всего */
interface IconRow {
  texture: string
  icon: { width: number; height: number; full: number; empty: number }
  value: string
  max: string
}
/** Ряды героя, слева сверху вниз */
const ROWS: IconRow[] = [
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

/** Сердца босса — справа, зеркально сердцам героя: пустеют тоже со стороны середины экрана */
const BOSS_ROW: IconRow = {
  texture: ASSETS.bossHealth,
  icon: HEART,
  value: REGISTRY.bossHealth,
  max: REGISTRY.maxBossHealth,
}
/** Имя босса под его сердцами: появляется вместе с ними, за fade мс */
const BOSS = { name: "Сёгун Кровавой Луны", color: 0xf3ede0, fade: 500 }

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
 * changedata. Сердца и имя босса появляются, когда начался бой. Название уровня видно только
 * на старте и на паузе. Затемняет паузу тоже HUD, а не React: так значки и название остаются яркими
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
    for (const row of ROWS) {
      this.addRow(y, row, "left")
      y += row.icon.height + ROW_GAP
    }
    this.onRegistry(REGISTRY.maxBossHealth, () => this.showBoss())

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

    // События уровня переживают HUD: подписки снимаем вместе с ним
    const level = this.scene.get(SCENES.level).events
    level.on(Phaser.Scenes.Events.PAUSE, this.showPause, this)
    level.on(Phaser.Scenes.Events.RESUME, this.hidePause, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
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

  /** Бой начался: сердца босса и его имя */
  private showBoss(): void {
    if (this.count(REGISTRY.maxBossHealth) === 0) return
    this.addRow(MARGIN, BOSS_ROW, "right")
    const y = MARGIN + HEART.height + ROW_GAP
    const name = this.add
      .bitmapText(0, y, ASSETS.fontText, BOSS.name)
      .setTint(BOSS.color)
      .setAlpha(0)
    name.setX(GAME_WIDTH - MARGIN - name.width)
    this.tweens.add({ targets: name, alpha: 1, duration: BOSS.fade })
  }

  /** Ряд значков, который сам следит за registry. side — от какого края экрана он начинается */
  private addRow(
    y: number,
    { texture, icon, value, max }: IconRow,
    side: "left" | "right",
  ): void {
    const icons = Array.from({ length: this.count(max) }, (_, i) => {
      const x = MARGIN + i * (icon.width + ICON_GAP)
      return this.add
        .image(side === "left" ? x : GAME_WIDTH - x - icon.width, y, texture)
        .setOrigin(0, 0)
    })
    this.onRegistry(value, () =>
      icons.forEach((image, i) =>
        image.setFrame(i < this.count(value) ? icon.full : icon.empty),
      ),
    )
  }

  private count(key: string): number {
    return (this.registry.get(key) as number | undefined) ?? 0
  }

  /** Вызвать show сейчас и при каждом изменении ключа. registry переживает HUD: отписка — с ним */
  private onRegistry(key: string, show: () => void): void {
    const event = `changedata-${key}`
    show()
    this.registry.events.on(event, show)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.registry.events.off(event, show),
    )
  }
}
