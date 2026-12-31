import Phaser from "phaser"
import { ASSETS, REGISTRY } from "../constants"
import { debugInfo } from "../dev/debugInfo"
import type { Crate } from "../entities/Crate"
import type { Enemy } from "../entities/Enemy"
import { FireWave } from "../entities/FireWave"
import { GhostFire } from "../entities/GhostFire"
import { showHitSparks } from "../entities/hitSparks"
import type { Player } from "../entities/Player"
import type { Shuriken } from "../entities/Shuriken"
import { Shogun } from "../entities/Shogun"
import { Skeleton, type CanWalk } from "../entities/Skeleton"
import { overlaps, type Box } from "../logic/strikeArea"
import { bossTuning as tuning } from "../tuning"
import { GhostShield } from "./GhostShield"

/**
 * Решётка ворот, через которые герой входит на арену: где её середина и докуда от неё не подойти —
 * от левого края арены; на сколько её кадр ниже земли, px
 */
const GATE = { x: 16, right: 36, sink: 4 }
/** Насколько герой должен войти на арену, чтобы решётка за ним упала, px */
const ENTRANCE = 60

/** Камера наезжает на арену за столько мс */
const CAMERA_MS = 700

/** Пока сёгун встаёт, его сердца загораются по одному, через столько мс */
const HEART_MS = 160

/** Скелеты встают не ближе стольких px к герою, сёгуну, друг другу, ящикам и краю арены */
const SKELETON_GAP = { player: 90, boss: 50, each: 60, crate: 30, edge: 40 }

/** Огонь врезался в сёгуна: искры — на столько px глубже края */
const SPARK_DEPTH = 6

/** Сёгун падает на колени, огонь уходит из доспехов, латы оседают: столько мс до победы */
const DEATH_MS = 1900

/** Что нужно бою от уровня */
export interface BossFightLevel {
  /** Где идёт бой */
  arena: Box
  /** Где сёгун ждёт героя: точка на земле */
  lair: { x: number; y: number }
  /** Противники уровня: бой добавляет к ним сёгуна и скелетов, которых тот поднимет */
  enemies: Enemy[]
  canWalk: CanWalk
  crates: Crate[]
  breakCrate: (crate: Crate, direction: number) => void
  /** Попадание по герою; fromX — откуда пришло. Возвращает true, если засчитано */
  hitPlayer: (fromX: number) => boolean
  /** Сёгун повержен */
  onWin: () => void
}

/**
 * Бой с боссом. Начинается, когда герой входит на арену: сзади падает решётка, камера
 * останавливается, сёгун поднимается с колена. Держит всё, что сёгун пускает в ход: огни, волны,
 * щит и поднятых скелетов
 */
export class BossFight {
  readonly boss: Shogun

  private readonly scene: Phaser.Scene
  private readonly level: BossFightLevel
  private readonly fires: Phaser.Physics.Arcade.Group
  private readonly waves: Phaser.Physics.Arcade.Group
  private readonly shield: GhostShield
  private player!: Player
  private state: "waiting" | "fighting" | "over" = "waiting"
  /** Кого поднял сёгун: рассыплются вместе с ним */
  private readonly raised: Skeleton[] = []
  /** До боя поднята, а упав, загорается */
  private readonly gate: Phaser.GameObjects.Sprite
  /** Сколько мс сёгун уже встаёт */
  private wakingMs = 0

  constructor(scene: Phaser.Scene, level: BossFightLevel) {
    this.scene = scene
    this.level = level
    const pool = { maxSize: 16, runChildUpdate: true }
    this.fires = scene.physics.add.group({ classType: GhostFire, ...pool })
    this.waves = scene.physics.add.group({ classType: FireWave, ...pool })

    const { arena, lair, enemies } = level
    this.gate = scene.add
      .sprite(arena.left + GATE.x, lair.y + GATE.sink, ASSETS.gate)
      .setOrigin(0.5, 1)
    this.gate.anims.createFromAseprite(ASSETS.gate)

    this.boss = new Shogun(scene, lair.x, lair.y, {
      castFire: (x, y, direction, laneY) =>
        this.fire(x, y)?.cast(x, y, direction, tuning.fireSpeed, laneY),
      sendWave: (x, direction) => this.sendWave(x, direction),
      raiseShield: () => this.raiseShield(),
      blocked: () => this.shield.flash(),
    })
    enemies.push(this.boss)
    this.shield = new GhostShield(scene, this.boss, (x, y) => this.fire(x, y))
  }

  /** Огни и волны сталкиваются с героем, ящиками, землёй и самим сёгуном */
  addCollisions(
    player: Player,
    ground: Phaser.Tilemaps.TilemapLayer | Phaser.Tilemaps.TilemapGPULayer,
    shurikens: Phaser.Physics.Arcade.Group,
  ): void {
    this.player = player
    const { boss, fires, waves, level } = this
    const { add } = this.scene.physics
    const flying = (fire: unknown) => (fire as GhostFire).flying

    add.overlap(player, fires, (_player, object) => {
      const fire = object as GhostFire
      if (!fire.harmful) return
      if (player.health.protectedMs > 0) {
        if (fire.deflectable) this.deflect(fire, player.facing)
        return
      }
      // Огонь отбрасывает героя туда, куда летел, а тот, что кружит, — прочь от сёгуна
      const from = fire.orbiting ? boss.x : player.x - fire.direction
      if (level.hitPlayer(from)) fire.burst()
    })
    add.overlap(player, waves, (_player, object) => {
      const wave = object as FireWave
      if (wave.harmful && level.hitPlayer(wave.x)) wave.fade()
    })

    add.collider(fires, ground, (fire) => (fire as GhostFire).burst(), flying)
    add.overlap(level.crates, fires, (crate, object) => {
      const fire = object as GhostFire
      if (!fire.flying) return
      fire.burst()
      level.breakCrate(crate as Crate, fire.direction)
    })
    add.overlap(level.crates, waves, (crate, object) => {
      const wave = object as FireWave
      if (!wave.harmful) return
      wave.fade()
      level.breakCrate(crate as Crate, wave.direction)
    })

    // Отбитый огонь ранит самого сёгуна, а о щит — рассыпается
    add.overlap(boss, fires, (_boss, object) => {
      const fire = object as GhostFire
      if (!fire.deflected) return
      const x = fire.x + SPARK_DEPTH * fire.direction
      const wounded = boss.hurt()
      if (wounded || boss.guarded)
        showHitSparks(this.scene, x, fire.y, wounded ? "hit" : "block")
      fire.burst()
    })
    add.overlap(shurikens, fires, (shuriken, object) => {
      const fire = object as GhostFire
      if (!fire.harmful) return
      if (fire.deflectable) fire.burst()
      else this.repel(fire)
      ;(shuriken as Shuriken).recycle()
    })
  }

  /** Противник остался за решёткой: героя он больше не видит */
  shutsOut(enemy: Enemy): boolean {
    return this.state !== "waiting" && enemy.x < this.level.arena.left
  }

  update(delta: number): void {
    const { boss, player, level } = this
    debugInfo.boss = `${boss.currentState}, фаза ${boss.phase}`
    if (this.state === "waiting") {
      if (player.x > level.arena.left + ENTRANCE) this.start()
      return
    }
    if (this.state === "over") return
    if (boss.dead) {
      this.finish()
      return
    }

    this.wakingMs += delta
    const { registry } = this.scene
    const lit = Math.floor(this.wakingMs / HEART_MS)
    registry.set(REGISTRY.bossHealth, Math.min(lit, boss.currentHealth))

    this.shield.update(delta, player)
    if (!boss.solid && !overlaps(player.body, boss.body)) boss.becomeSolid()
    this.crushCrates()
  }

  /**
   * Клинок героя отбивает огни, которые задел: они летят туда, куда герой бьёт. А от тех, что ещё
   * кружат вокруг сёгуна, клинок отскакивает
   */
  strikeFires(area: Box, direction: number): void {
    for (const fire of this.fires.getChildren() as GhostFire[]) {
      if (!fire.harmful || !overlaps(area, fire.body)) continue
      if (fire.deflectable) this.deflect(fire, direction)
      else if (this.player.strike(fire)) this.repel(fire)
    }
  }

  private start(): void {
    this.state = "fighting"
    const { scene } = this
    const { left, right } = this.level.arena

    // Решётка падает за спиной у героя и загорается. Держит его не она, а край мира: он теперь
    // проходит здесь
    this.gate
      .play("fall")
      .chain("ignite")
      .chain({ key: "burn", repeat: -1 })
      .once("animationcomplete-fall", () =>
        scene.cameras.main.shake(120, 0.004),
      )
    const { world } = scene.physics
    const start = left + GATE.right
    world.setBounds(start, 0, right - start, world.bounds.height)

    this.moveCamera()
    this.boss.faceTowards(this.player.x)
    this.boss.wake()
    scene.registry.set(REGISTRY.maxBossHealth, tuning.maxHealth)
  }

  /** Камера плавно останавливается на арене: границы, за которые она не выходит, сдвигаются к ней */
  private moveCamera(): void {
    const { scene } = this
    const camera = scene.cameras.main
    const { left, right } = this.level.arena
    const { height } = camera.getBounds()
    const view = { left: camera.scrollX, right: camera.scrollX + camera.width }
    scene.tweens.add({
      targets: view,
      left,
      right,
      duration: CAMERA_MS,
      ease: "Sine.easeInOut",
      onUpdate: () =>
        camera.setBounds(view.left, 0, view.right - view.left, height),
    })
  }

  private fire(x: number, y: number): GhostFire | null {
    const fire = this.fires.get(x, y) as GhostFire | null
    fire?.setBelow(this.player)
    return fire
  }

  private deflect(fire: GhostFire, direction: number): void {
    showHitSparks(this.scene, fire.x, fire.y, "block")
    fire.deflect(direction)
  }

  /** Меч или сюрикен отскочил от огня на окружности щита */
  private repel(fire: GhostFire): void {
    showHitSparks(this.scene, fire.x, fire.y, "block")
    this.shield.flash()
  }

  private sendWave(x: number, direction: number): void {
    const wave = this.waves.get(x, this.level.lair.y) as FireWave | null
    wave?.roll(x, this.level.lair.y, direction, tuning.waveSpeed)
    wave?.setBelow(this.player)
  }

  /** Вместе со вторым щитом встают скелеты */
  private raiseShield(): void {
    this.shield.raise()
    if (this.boss.phase === 3) this.raiseSkeletons()
  }

  private raiseSkeletons(): void {
    const { level, boss, player, scene } = this
    const { left, right } = scene.physics.world.bounds
    const { edge, ...gaps } = SKELETON_GAP
    const far = (x: number, from: { x: number }, gap: number) =>
      Math.abs(x - from.x) > gap
    const places = Phaser.Utils.Array.NumberArrayStep(
      left + edge,
      right - edge,
      20,
    )
      .filter(
        (x) =>
          far(x, player, gaps.player) &&
          far(x, boss, gaps.boss) &&
          level.crates.every((one) => far(x, one, gaps.crate)),
      )
      .sort((a, b) => Math.abs(b - player.x) - Math.abs(a - player.x))
    // По обе стороны от героя, если там есть место
    const sides = [
      places.find((x) => x < player.x),
      places.find((x) => x > player.x),
      ...places,
    ].filter((x) => x !== undefined)
    for (const x of sides) {
      if (this.raised.length >= tuning.skeletons) break
      if (!this.raised.every((one) => far(x, one, gaps.each))) continue
      const skeleton = new Skeleton(scene, x, level.lair.y, level.canWalk)
      skeleton.setBelow(boss)
      skeleton.faceTowards(player.x)
      skeleton.rise()
      level.enemies.push(skeleton)
      this.raised.push(skeleton)
    }
  }

  /** Сёгун ломает ящики, на которые наступил или до которых достал */
  private crushCrates(): void {
    const { boss, level } = this
    const { strikeArea } = boss
    for (const crate of [...level.crates]) {
      const crushed =
        (boss.body.enable && overlaps(boss.body, crate.body)) ||
        (strikeArea && overlaps(strikeArea, crate.body))
      if (crushed)
        level.breakCrate(crate, Math.sign(crate.x - boss.x) || boss.facing)
    }
  }

  /**
   * Сёгун погиб: всё, что он зажёг, гаснет, а поднятые им скелеты рассыпаются. Решётка остаётся
   * опущенной
   */
  private finish(): void {
    this.state = "over"
    this.scene.registry.set(REGISTRY.bossHealth, 0)
    this.shield.drop()
    for (const fire of this.fires.getChildren() as GhostFire[]) fire.burst()
    for (const wave of this.waves.getChildren() as FireWave[]) wave.fade()
    for (const skeleton of this.raised) skeleton.perish()
    this.gate.chain()
    this.gate.anims.playReverse("ignite")
    this.scene.time.delayedCall(DEATH_MS, this.level.onWin)
  }
}
