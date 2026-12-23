import Phaser from "phaser"
import { ASSETS, HEART, REGISTRY, SCENES } from "../constants"

/** Отступ HUD от края экрана и расстояние между сердцами */
const MARGIN = 8
const HEART_GAP = 2

/**
 * HUD поверх уровня: здоровье героя и название уровня. Работает параллельно с Level
 * и не двигается вместе с камерой. Здоровье берёт из registry: Level пишет, HUD
 * перерисовывается по событию changedata. Текст заменится на bitmap-шрифт,
 * когда появится пиксельный шрифт.
 */
export class Hud extends Phaser.Scene {
  private hearts: Phaser.GameObjects.Image[] = []

  constructor() {
    super(SCENES.hud)
  }

  create(): void {
    const max =
      (this.registry.get(REGISTRY.maxHealth) as number | undefined) ?? 0
    this.hearts = Array.from({ length: max }, (_, i) =>
      this.add
        .image(MARGIN + i * (HEART.width + HEART_GAP), MARGIN, ASSETS.health)
        .setOrigin(0, 0),
    )
    this.showHealth(
      (this.registry.get(REGISTRY.health) as number | undefined) ?? max,
    )

    const textX = MARGIN + max * (HEART.width + HEART_GAP) + 6
    this.add.text(textX, MARGIN - 1, "Уровень 1 · Бамбуковый храм", {
      fontFamily: "monospace",
      fontSize: "10px",
      color: "#e8e4dc",
    })

    // registry общий для всех сцен: подписку снимаем вместе с HUD
    const event = `changedata-${REGISTRY.health}`
    const onChange = (_parent: unknown, value: number) => this.showHealth(value)
    this.registry.events.on(event, onChange)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.registry.events.off(event, onChange),
    )
  }

  private showHealth(health: number): void {
    this.hearts.forEach((heart, i) =>
      heart.setFrame(i < health ? HEART.full : HEART.empty),
    )
  }
}
