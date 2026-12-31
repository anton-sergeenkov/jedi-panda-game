import type Phaser from "phaser"
import { ASSETS } from "../constants"
import { Projectile } from "./Projectile"

/** Хитбокс внутри кадра 48×48: середина шара, а не края и не пламя */
const BODY = { width: 10, height: 8 }

/** Как быстро летящий огонь выходит на свою высоту: доля отклонения в секунду, предел — px/с */
const LANE = { pull: 9, maxSpeed: 140 }

/** Отбитый летит назад во столько раз быстрее */
const DEFLECTED_SPEED = 1.6

/** Если лететь круче, пламя сдувает наискось: синус угла к горизонту */
const STEEP = 0.35

/** Сорвавшийся огонь отделяется от окружности щита, отлетев на столько px: чуть меньше самого шара */
const BREAKAWAY = 12

/**
 * wisp — парит вокруг сёгуна, charge — вот-вот сорвётся с места, leave — сорвался, но ещё не
 * отделился от окружности, fly — летит в героя, back — отбит и ранит уже сёгуна, burst —
 * разорвался
 */
type FireMode = "wisp" | "charge" | "leave" | "fly" | "back" | "burst"

/**
 * Призрачный огонь сёгуна — огненный шар. Летит в героя на своей высоте или прямо в него, а пока
 * горит щит — кружит вокруг сёгуна. Меч отбивает его обратно, но только в полёте
 */
export class GhostFire extends Projectile {
  private mode: FireMode = "burst"
  private speed = 0
  /** На какой высоте лететь; null — прямо */
  private lane: number | null = null
  /** Откуда полетел */
  private readonly start = { x: 0, y: 0 }

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, ASSETS.ghostFire)
    this.anims.createFromAseprite(ASSETS.ghostFire)
  }

  /** Ранит героя: не отбит и не разорвался */
  get harmful(): boolean {
    return this.active && this.mode !== "back" && this.mode !== "burst"
  }

  /** Кружит вокруг сёгуна и держит его щит */
  get orbiting(): boolean {
    return this.active && (this.mode === "wisp" || this.mode === "charge")
  }

  /** Летит: может врезаться в землю, ящик или в сёгуна */
  get flying(): boolean {
    return this.active && ["leave", "fly", "back"].includes(this.mode)
  }

  /**
   * Летит в героя: меч и щит героя его отобьют, сюрикен собьёт. С окружности огонь не снять, иначе
   * щит сёгуна можно разбить, просто встав рядом
   */
  get deflectable(): boolean {
    return this.active && this.mode === "fly"
  }

  get deflected(): boolean {
    return this.active && this.mode === "back"
  }

  /** Полететь из точки x, y в сторону direction, выйдя на высоту lane */
  cast(
    x: number,
    y: number,
    direction: number,
    speed: number,
    lane: number,
  ): void {
    this.launch(x, y, direction, 0, speed)
    this.lane = lane
    // На ладони пламя горело вверх, теперь его сдувает назад
    this.enter("fly", "fly", "cast")
  }

  /** Загореться вокруг сёгуна. Где именно — каждый кадр решает щит */
  kindle(x: number, y: number): void {
    this.fire(x, y, 1, 0, Infinity)
    this.enter("wisp", "wisp", "kindle")
  }

  /** Раскалиться перед тем, как сорваться с места */
  charge(): void {
    this.enter("charge", "charge")
  }

  /** Сорваться и полететь прямо в точку x, y */
  aim(x: number, y: number, speed: number): void {
    const [dx, dy] = [x - this.x, y - this.y]
    const distance = Math.hypot(dx, dy) || 1
    const climb = dy / distance
    this.launch(this.x, this.y, dx / distance, climb, speed)
    this.enter(
      "leave",
      climb > STEEP ? "dive" : climb < -STEEP ? "rise" : "fly",
    )
  }

  /** Отбит: летит в сторону direction (1 — вправо, −1 — влево) и ранит уже сёгуна */
  deflect(direction: number): void {
    const speed = Math.max(this.speed, 150) * DEFLECTED_SPEED
    this.launch(this.x, this.y, direction, 0, speed)
    this.enter("back", "fly")
  }

  /** Разорваться */
  burst(): void {
    if (!this.active || this.mode === "burst") return
    this.body.stop()
    this.mode = "burst"
    this.chain()
    this.play("burst").once("animationcomplete", () => this.recycle())
  }

  update(): void {
    super.update()
    if (this.mode === "leave") {
      const { x, y } = this.start
      if (Math.hypot(this.x - x, this.y - y) >= BREAKAWAY) this.mode = "fly"
    }
    if (!this.active || this.mode !== "fly" || this.lane === null) return
    const { maxSpeed, pull } = LANE
    const climb = (this.lane - this.y) * pull
    this.setVelocityY(Math.max(-maxSpeed, Math.min(maxSpeed, climb)))
  }

  private launch(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    speed: number,
  ): void {
    this.fire(x, y, dirX, speed, Infinity)
    this.setVelocityY(dirY * speed)
    this.speed = speed
    this.lane = null
    this.start.x = x
    this.start.y = y
  }

  /** Сменить состояние: loop — анимация по кругу, before — что проиграть перед ней */
  private enter(mode: FireMode, loop: string, before?: string): void {
    this.mode = mode
    this.body.setSize(BODY.width, BODY.height)
    // Если прошлую анимацию прервали, Phaser всё равно помнит её продолжение и обработчик конца
    this.chain()
    this.off("animationcomplete")
    if (before) this.play(before).chain({ key: loop, repeat: -1 })
    else this.play({ key: loop, repeat: -1 })
  }
}
