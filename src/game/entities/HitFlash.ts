import Phaser from "phaser"

const FLASH_MS = 90

/** Вспышка при попадании: на мгновение весь силуэт белый. Общая у героя и противников */
export class HitFlash {
  private readonly sprite: Phaser.GameObjects.Sprite
  private left = 0

  constructor(sprite: Phaser.GameObjects.Sprite) {
    this.sprite = sprite
  }

  start(): void {
    this.left = FLASH_MS
  }

  /** Вызывать каждый кадр */
  update(delta: number): void {
    this.left = Math.max(0, this.left - delta)
    if (this.left > 0) {
      this.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)
    } else {
      this.sprite.clearTint()
    }
  }
}
