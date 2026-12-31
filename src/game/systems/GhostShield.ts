import type Phaser from "phaser"
import { ASSETS } from "../constants"
import type { GhostFire } from "../entities/GhostFire"
import type { Player } from "../entities/Player"
import type { Shogun } from "../entities/Shogun"
import { bossTuning as tuning } from "../tuning"

/** Огни кружат вокруг груди сёгуна по овалу: полуоси, высота середины над землёй, рад/с */
const ORBIT = { x: 50, y: 34, height: 44, speed: 2.1 }
/** Загораются по очереди, через столько мс */
const KINDLE_MS = 90
/** Столько мс огонь вспыхивает, прежде чем сорваться с места: подсказка, что пора прыгать */
const CHARGE_MS = 380
/** Целится в грудь героя, на столько px выше стоп */
const CHEST = 16

/**
 * Щит сёгуна: вокруг него кружат призрачные огни, и пока горит хоть один, он неуязвим. Огни по
 * одному срываются и летят в героя: отбить их можно только в полёте. Щит гаснет, когда улетел
 * последний
 */
export class GhostShield {
  private readonly boss: Shogun
  private readonly takeFire: (x: number, y: number) => GhostFire | null
  private readonly dome: Phaser.GameObjects.Sprite
  private raised = false
  /** Огни по местам на орбите; улетевший или врезавшийся в героя — уже не на ней */
  private fires: GhostFire[] = []
  /** Сколько огней ещё не загорелось */
  private unlit = 0
  private angle = 0
  /** Сколько мс до следующего события: загорится новый огонь, вспыхнет или сорвётся горящий */
  private wait = 0
  private charged: GhostFire | null = null

  /** takeFire — свободный огонь из пула */
  constructor(
    scene: Phaser.Scene,
    boss: Shogun,
    takeFire: (x: number, y: number) => GhostFire | null,
  ) {
    this.boss = boss
    this.takeFire = takeFire
    this.dome = scene.add
      .sprite(boss.x, boss.y, ASSETS.ghostShield)
      .setOrigin(0.5, 1)
      .setVisible(false)
    this.dome.anims.createFromAseprite(ASSETS.ghostShield)
  }

  raise(): void {
    this.raised = true
    this.fires = []
    this.unlit = tuning.shieldFires
    this.wait = 0
    this.charged = null
    this.dome.setPosition(this.boss.x, this.boss.y).setVisible(true)
    this.dome.chain().play({ key: "shield", repeat: -1 })
  }

  /** Удар отскочил: по куполу пробегает блик */
  flash(): void {
    if (this.raised)
      this.dome.chain().play("hit").chain({ key: "shield", repeat: -1 })
  }

  /** Погасить: купол рассыпается */
  drop(): void {
    if (!this.raised) return
    this.raised = false
    this.dome
      .chain()
      .play("break")
      .once("animationcomplete", () => this.dome.setVisible(false))
  }

  update(delta: number, player: Player): void {
    if (!this.raised) return
    this.angle += (ORBIT.speed * delta) / 1000
    this.wait -= delta
    this.fires.forEach((fire, i) => {
      if (fire.orbiting) fire.setPosition(...this.place(i))
    })

    if (this.unlit > 0) this.kindle()
    else if (this.lit.length === 0) {
      this.drop()
      this.boss.dropShield()
    } else if (this.charged) this.release(player)
    else if (this.wait <= 0) this.charge(player)
  }

  /** Огни, которые ещё держат щит */
  private get lit(): GhostFire[] {
    return this.fires.filter((fire) => fire.orbiting)
  }

  /** Место на орбите */
  private place(i: number): [number, number] {
    const a = this.angle + (i / tuning.shieldFires) * Math.PI * 2
    return [
      this.boss.x + Math.cos(a) * ORBIT.x,
      this.boss.y - ORBIT.height + Math.sin(a) * ORBIT.y,
    ]
  }

  private kindle(): void {
    if (this.wait > 0) return
    this.wait = KINDLE_MS
    this.unlit -= 1
    const [x, y] = this.place(this.fires.length)
    const fire = this.takeFire(x, y)
    if (fire) {
      fire.kindle(x, y)
      this.fires.push(fire)
    }
    if (this.unlit === 0) this.wait = tuning.shieldFireMs
  }

  /** Вспыхивает огонь, который ближе всех к герою */
  private charge(player: Player): void {
    const distance = (fire: GhostFire) =>
      Math.hypot(fire.x - player.x, fire.y - player.y)
    const [nearest] = this.lit.sort((a, b) => distance(a) - distance(b))
    this.charged = nearest
    nearest.charge()
    this.wait = CHARGE_MS
  }

  private release(player: Player): void {
    const fire = this.charged
    // Пока он вспыхивал, герой мог в него врезаться
    if (fire?.orbiting && this.wait > 0) return
    if (fire?.orbiting)
      fire.aim(player.x, player.body.bottom - CHEST, tuning.shieldFireSpeed)
    this.charged = null
    this.wait = tuning.shieldFireMs - CHARGE_MS
  }
}
