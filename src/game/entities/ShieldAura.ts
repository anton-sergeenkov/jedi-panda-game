import Phaser from "phaser"

const COLOR = 0xffd35a
/** Контур толщиной 1 px: копии спрайта, сдвинутые во все стороны */
const OFFSETS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const

/** Столько мс до конца щита контур мигает: пора беречься */
const WARNING_MS = 1500
const BLINK_MS = 90

/** Золотой контур вокруг героя, пока его защищает щит. Рисуется под героем */
export class ShieldAura {
  private readonly hero: Phaser.GameObjects.Sprite
  private readonly copies: Phaser.GameObjects.Image[]
  /** Сколько мс ещё защищает щит */
  private readonly timeLeft: () => number

  /** Создавать до того, как герой попадёт на сцену: порядок создания = порядок отрисовки */
  constructor(hero: Phaser.GameObjects.Sprite, timeLeft: () => number) {
    const { scene } = hero
    this.hero = hero
    this.timeLeft = timeLeft
    this.copies = OFFSETS.map(() =>
      scene.add
        .image(0, 0, hero.texture.key)
        .setTint(COLOR)
        .setTintMode(Phaser.TintModes.FILL)
        .setVisible(false),
    )
    // Физика двигает спрайт после update сцены: повторяем за ним ещё позже, иначе контур отстанет
    const { events } = scene
    events.on(Phaser.Scenes.Events.POST_UPDATE, this.follow, this)
    events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      events.off(Phaser.Scenes.Events.POST_UPDATE, this.follow, this),
    )
  }

  private follow(): void {
    const left = this.timeLeft()
    const shining = left > WARNING_MS || Math.floor(left / BLINK_MS) % 2 === 1
    const { x, y, originX, originY, flipX, frame, alpha } = this.hero
    // Герой мигает после потери сердца: сквозь полупрозрачного копии видны целиком
    const visible = shining && alpha === 1
    this.copies.forEach((copy, i) => {
      const [dx, dy] = OFFSETS[i]
      copy
        .setVisible(visible)
        .setFrame(frame.name)
        .setOrigin(originX, originY)
        .setFlipX(flipX)
        .setPosition(x + dx, y + dy)
    })
  }
}
