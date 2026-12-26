import Phaser from "phaser"
import { ASSETS } from "../constants"

/**
 * Ящик 28×28 внизу кадра 120×64, по центру: запас вокруг — под доски, которые разлетаются.
 * Точка привязки — низ кадра, как у разбойника. Ящик выше, чем летит кинжал: за ним можно укрыться
 */
const BODY = { width: 28, height: 28, offsetX: 46, offsetY: 36 }
/** От разбитого остаётся сломанная доска: хитбокс нужен ей только затем, чтобы упасть на землю */
const DEBRIS = { ...BODY, height: 4, offsetY: 60 }

/**
 * Деревянный ящик. Твёрдый: на него можно запрыгнуть, сквозь него не пройти. Разбивается
 * с одного удара меча или попадания сюрикена, обломки лежат до конца уровня. Ящики можно
 * ставить друг на друга: разбит нижний — верхний падает.
 */
export class Crate extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, ASSETS.crate)
    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setOrigin(0.5, 1)
    this.setHitbox(BODY)
    // Падающий ящик подвижный, и герой толкал бы его: тот уезжал бы вбок и на земле не остановился
    this.setPushable(false)
    // Теги crate.json: whole — целый, break — разлетается
    this.anims.createFromAseprite(ASSETS.crate)
    this.play("whole")
  }

  /** Стоит на земле или на другом ящике, а не падает */
  get settled(): boolean {
    return this.body.immovable
  }

  /** Вызывать каждый кадр, пока ящик цел; crates — все целые. Упав, он становится неподвижной опорой */
  update(crates: readonly Crate[]): void {
    if (this.landed(crates)) this.body.setAllowGravity(false).setImmovable(true)
    // Верх накрытого ящика — не опора: иначе герой, прижавшись к стопке, встанет на стык
    this.body.checkCollision.up = !crates.some((other) => other.covers(this))
  }

  /** Опора могла исчезнуть: ящик падает, пока снова на что-нибудь не встанет */
  drop(): void {
    this.body.setAllowGravity(true).setImmovable(false)
    this.body.checkCollision.up = true
  }

  /** Разбить ударом в сторону direction: туда летят доски. 1 — вправо, −1 — влево */
  break(direction: number): void {
    this.drop()
    this.setHitbox(DEBRIS)
    this.setFlipX(direction < 0)
    this.play("break")
  }

  /**
   * Лежит на земле или на стоящем ящике. Герой и другой падающий ящик — не опора: они уйдут,
   * а этот повис бы в воздухе
   */
  private landed(crates: readonly Crate[]): boolean {
    const { blocked, touching, bottom } = this.body
    if (!blocked.down) return false
    // touching отмечает только встречу с другими телами, от земли его нет
    if (!touching.down) return true
    return crates.some(
      (other) =>
        other !== this &&
        other.settled &&
        Math.abs(other.x - this.x) < BODY.width &&
        Math.abs(other.body.top - bottom) < 1,
    )
  }

  /** Стоит на ящике below ровно, край в край */
  private covers(below: Crate): boolean {
    const dx = this.x - below.x
    const dy = this.y - (below.y - BODY.height)
    return this.settled && Math.abs(dx) < 3 && Math.abs(dy) < 1
  }

  private setHitbox({ width, height, offsetX, offsetY }: typeof BODY): void {
    this.body.setSize(width, height).setOffset(offsetX, offsetY)
  }
}
