import Phaser from "phaser"
import { ASSETS } from "../constants"
import type { Loot } from "../logic/loot"

/** Хитбокс в кадре 26×28 с точкой привязки внизу: сам предмет без свечения, до земли */
const BODY = { width: 14, height: 20, offsetX: 6, offsetY: 8 }

/** Из ящика предмет подпрыгивает с такой скоростью, px/с, и падает на то же место */
const POP_SPEED = 190

/**
 * Предмет из ящика. Лежит, пока герой его не подберёт: ненужный сейчас (сердце при полном
 * здоровье, шестой сюрикен) дождётся, когда понадобится.
 */
export class Pickup extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body

  readonly loot: Loot

  constructor(scene: Phaser.Scene, x: number, y: number, loot: Loot) {
    super(scene, x, y, ASSETS.items)
    this.loot = loot
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setOrigin(0.5, 1)
    // Теги items.json: по одному на предмет и take — блёстки на месте взятого
    this.anims.createFromAseprite(ASSETS.items)
    this.play({ key: loot, repeat: -1 })
  }

  /** Выпрыгнуть из ящика. Вызывать после добавления в группу: она сбрасывает настройки тела */
  pop(): void {
    this.body
      .setSize(BODY.width, BODY.height)
      .setOffset(BODY.offsetX, BODY.offsetY)
    this.setVelocityY(-POP_SPEED)
  }

  /** Можно взять. Пока взлетает — нельзя: иначе не разглядеть, что выпало */
  get ready(): boolean {
    return this.body.enable && this.body.velocity.y >= 0
  }

  /** Подобран: на его месте вспыхивают блёстки */
  take(): void {
    this.disableBody()
    this.play("take").once("animationcomplete", () => this.destroy())
  }
}
