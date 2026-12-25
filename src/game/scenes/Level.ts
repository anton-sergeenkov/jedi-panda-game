import Phaser from "phaser"
import { ASSETS, REGISTRY, SCENES } from "../constants"
import { debugInfo } from "../dev/debugInfo"
import { Bandit } from "../entities/Bandit"
import { Checkpoint } from "../entities/Checkpoint"
import { Crate } from "../entities/Crate"
import { Dagger } from "../entities/Dagger"
import { showHitSparks } from "../entities/hitSparks"
import { Pickup } from "../entities/Pickup"
import { Player } from "../entities/Player"
import { Shuriken } from "../entities/Shuriken"
import { EventBus } from "../EventBus"
import { rollLoot, type Loot } from "../logic/loot"
import { overlaps, type Box } from "../logic/strikeArea"
import { InputActions } from "../systems/InputActions"
import {
  createLevelMap,
  MAP,
  mapPoints,
  type LevelMap,
} from "../systems/levelMap"
import { DUSK_LAYERS, Parallax } from "../systems/Parallax"
import {
  banditTuning,
  crateTuning,
  healthTuning,
  playerTuning,
  shurikenTuning,
} from "../tuning"

/** Насколько ниже карты должен упасть герой, чтобы потерять сердце и вернуться к контрольной точке */
const FALL_LIMIT = 64

/** Возвращается герой чуть выше земли у контрольной точки и приземляется, как и на старте уровня */
const RESPAWN_HEIGHT = 30

/** Где вспыхивают искры удара: на столько px от стоп героя выше и на столько глубже края врага */
const SPARKS = { height: 24, depth: 5 }

/** Сколько длится поражение, прежде чем игра замрёт и появится экран поражения */
const FAIL_DELAY_MS = 900

export class Level extends Phaser.Scene {
  private player!: Player
  private actions!: InputActions
  private bandits: Bandit[] = []
  private daggers!: Phaser.Physics.Arcade.Group
  private shurikens!: Phaser.Physics.Arcade.Group
  /** Целые ящики */
  private crates: Crate[] = []
  /** Обломки разбитых: ни с кем не сталкиваются, только падают на землю и на целые ящики */
  private debris: Crate[] = []
  private pickups!: Phaser.Physics.Arcade.Group
  /** Здесь предметы рисуются: под всеми ящиками, чтобы упавший сверху ящик их накрывал */
  private pickupLayer!: Phaser.GameObjects.Layer
  private checkpoints: Checkpoint[] = []
  /** Куда вернётся герой из пропасти: старт уровня, а потом последняя контрольная точка */
  private respawnPoint = { x: 0, y: 0 }
  /** Герой побеждён: противники больше не нападают, пауза не ставится */
  private failed = false
  /** Уровень перезапускается: интерфейс не должен показывать главное меню */
  private restarting = false

  constructor() {
    super(SCENES.level)
  }

  create(): void {
    this.failed = false
    this.restarting = false

    // Порядок создания = порядок отрисовки: фон, декор сзади, земля, контрольные точки, предметы,
    // ящики, разбойники, герой, декор спереди.
    // Кинжалы создаются при первых бросках, поэтому летят поверх всего, а сюрикены — под героем
    const parallax = new Parallax(this, DUSK_LAYERS)

    const { map, ground, addFrontDecor } = createLevelMap(this, ASSETS.level01)

    const spawn = map.findObject(MAP.objectLayer, (o) => o.name === MAP.spawn)
    if (spawn?.x === undefined || spawn.y === undefined) {
      throw new Error(
        `Карта ${ASSETS.level01}: нет точки "${MAP.spawn}" в слое "${MAP.objectLayer}"`,
      )
    }
    this.respawnPoint = { x: spawn.x, y: spawn.y }

    // Стены мира слева и справа; снизу нет — герой падает в пропасть
    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels)
    this.physics.world.setBoundsCollision(true, true, false, false)

    // Кинжалы и сюрикены — из пулов: не создаются заново на каждый бросок
    this.daggers = this.physics.add.group({
      classType: Dagger,
      maxSize: 24,
      runChildUpdate: true,
    })
    this.shurikens = this.physics.add.group({
      classType: Shuriken,
      maxSize: 8,
      runChildUpdate: true,
    })
    this.pickups = this.physics.add.group()
    const throwDagger = (x: number, y: number, direction: number) => {
      const dagger = this.daggers.get(x, y) as Dagger | null
      dagger?.fire(
        x,
        y,
        direction,
        banditTuning.daggerSpeed,
        banditTuning.daggerRange,
      )
    }
    const throwShuriken = (x: number, y: number, direction: number) => {
      const shuriken = this.shurikens.get(x, y) as Shuriken | null
      shuriken?.fire(
        x,
        y,
        direction,
        shurikenTuning.speed,
        shurikenTuning.range,
      )
      shuriken?.setBelow(this.player)
      this.showSupplies()
    }

    this.checkpoints = mapPoints(map, MAP.checkpoint).map(
      ({ x, y }) => new Checkpoint(this, x, y),
    )

    this.pickupLayer = this.add.layer()
    this.crates = mapPoints(map, MAP.crate).map(
      ({ x, y }) => new Crate(this, x, y),
    )
    this.debris = []

    // Разбойники — точки класса bandit в слое объектов: точка — там, где стоят ноги
    this.bandits = mapPoints(map, MAP.bandit).map(
      ({ x, y }) => new Bandit(this, x, y, throwDagger),
    )
    for (const bandit of this.bandits) bandit.faceTowards(spawn.x)

    this.actions = new InputActions(this)
    this.player = new Player(
      this,
      spawn.x,
      spawn.y,
      this.actions,
      throwShuriken,
    )
    addFrontDecor()

    this.addCollisions(ground)

    this.registry.set(REGISTRY.maxHealth, this.player.health.max)
    this.registry.set(REGISTRY.maxShurikens, this.player.shurikens.max)
    this.showSupplies()

    const camera = this.cameras.main
    camera.setBounds(0, 0, map.widthInPixels, map.heightInPixels)
    camera.startFollow(this.player, true, 0.15, 0.15)
    camera.setDeadzone(64, 48)
    // Фон сдвигается, когда камера уже посчитала положение в этом кадре: без отставания на кадр
    const onCameraMove = () => parallax.update(camera.scrollX)
    camera.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, onCameraMove)

    this.scene.launch(SCENES.hud)

    // Интерфейс узнаёт о паузе, когда Phaser её действительно применил (это следующий кадр)
    const onPause = () => EventBus.emit("levelPaused")
    const onResume = () => {
      this.actions.forgetHeldKeys()
      EventBus.emit("levelResumed")
    }
    this.events.on(Phaser.Scenes.Events.PAUSE, onPause)
    this.events.on(Phaser.Scenes.Events.RESUME, onResume)
    this.game.events.on(Phaser.Core.Events.HIDDEN, this.pause, this)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, onPause)
      this.events.off(Phaser.Scenes.Events.RESUME, onResume)
      camera.off(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, onCameraMove)
      this.game.events.off(Phaser.Core.Events.HIDDEN, this.pause, this)
      this.actions.destroy()
      this.scene.stop(SCENES.hud)
      if (!this.restarting) EventBus.emit("levelStopped")
    })

    EventBus.emit("levelStarted")
  }

  update(time: number, delta: number): void {
    this.actions.update()
    if (this.actions.justPressed("pause")) {
      this.pause()
      return
    }

    this.physics.world.gravity.y = playerTuning.gravity
    for (const crate of this.crates) crate.update(this.crates)
    this.player.update(time, delta)
    // До разбойников: раненный в этом кадре уже не бросит кинжал
    const { strikeArea } = this.player
    if (strikeArea) {
      this.strikeBandits(strikeArea)
      this.strikeCrates(strikeArea)
      this.strikeDaggers(strikeArea)
    }

    const target = this.failed
      ? null
      : { x: this.player.x, groundY: this.player.groundY }
    for (const bandit of this.bandits) bandit.update(time, delta, target)

    for (const point of this.checkpoints) {
      if (!this.failed && point.reach(this.player.x)) {
        this.respawnPoint = { x: point.x, y: point.y - RESPAWN_HEIGHT }
      }
    }

    if (
      !this.failed &&
      this.player.y > this.physics.world.bounds.height + FALL_LIMIT
    ) {
      this.fallIntoPit()
    }

    debugInfo.playerState = this.player.currentState
    debugInfo.health = this.player.health.current
  }

  /** Начать уровень заново (после поражения). Интерфейс узнает об этом по levelStarted */
  restart(): void {
    if (this.restarting) return
    this.restarting = true
    this.scene.restart()
  }

  /** Кто с кем сталкивается. Порядок важен: сначала опоры, потом те, кто на них стоит */
  private addCollisions(ground: LevelMap["ground"]): void {
    const { player, bandits, crates, debris } = this
    const { daggers, shurikens, pickups } = this
    const { add } = this.physics

    // Ящики встают на землю и друг на друга
    add.collider(crates, ground)
    add.collider(crates, crates)
    add.collider(player, ground)
    add.collider(player, crates)
    add.collider(bandits, ground)
    add.collider(debris, ground)
    add.collider(pickups, ground)
    // Обломки и предметы лежат на стоящем ящике, а падающий их накрывает.
    // Группы здесь и ниже — вторым аргументом: Phaser передаёт сначала того, кто не в группе
    const settled = (crate: unknown) => (crate as Crate).settled
    add.collider(crates, debris, undefined, settled)
    add.collider(crates, pickups, undefined, settled)

    // Разбойник твёрдый: сквозь него не пройти, только перепрыгнуть. Касание не ранит,
    // а с головы герой соскальзывает. Смотрим на касание разбойника, а не героя: у героя
    // под ногами может быть ящик
    add.collider(player, bandits, (_player, object) => {
      const bandit = object as Bandit
      if (bandit.body.touching.up) player.slideOff(bandit.x)
    })

    // Кинжал втыкается в землю, стены и ящики; сквозь мостки пролетает: они твёрдые только сверху
    add.collider(daggers, ground, (dagger) => (dagger as Dagger).recycle())
    add.collider(crates, daggers, (_crate, dagger) =>
      (dagger as Dagger).recycle(),
    )
    add.overlap(player, daggers, (_player, object) => {
      const dagger = object as Dagger
      if (dagger.harmful) this.daggerHit(dagger)
    })

    // Сюрикен ранит разбойника и разбивает ящик, а от земли и стен летят искры
    add.collider(shurikens, ground, (object) => {
      const shuriken = object as Shuriken
      showHitSparks(this, shuriken.x, shuriken.y)
      shuriken.recycle()
    })
    add.overlap(crates, shurikens, (crate, object) => {
      const shuriken = object as Shuriken
      shuriken.recycle()
      this.breakCrate(crate as Crate, shuriken.direction)
    })
    add.overlap(bandits, shurikens, (bandit, object) => {
      const shuriken = object as Shuriken
      shuriken.recycle()
      const x = shuriken.x + SPARKS.depth * shuriken.direction
      showHitSparks(this, x, shuriken.y)
      ;(bandit as Bandit).hurt(shuriken.x - shuriken.direction)
    })

    add.overlap(player, pickups, (_player, object) => {
      const pickup = object as Pickup
      if (pickup.ready && this.collect(pickup.loot)) pickup.take()
    })
  }

  /** Клинок ранит разбойников, до которых достал */
  private strikeBandits(area: Box): void {
    for (const bandit of this.bandits) {
      if (bandit.dead || !overlaps(area, bandit.body)) continue
      if (!this.player.strike(bandit)) continue
      const { left, right, top, bottom } = bandit.body
      const x =
        this.player.facing > 0 ? left + SPARKS.depth : right - SPARKS.depth
      const y = Phaser.Math.Clamp(area.bottom - SPARKS.height, top, bottom)
      showHitSparks(this, x, y)
      bandit.hurt(this.player.x)
    }
  }

  /** Клинок разбивает ящики, до которых достал */
  private strikeCrates(area: Box): void {
    for (const crate of this.crates.filter(({ body }) => overlaps(area, body)))
      this.breakCrate(crate, this.player.facing)
  }

  /** Клинок отбивает кинжалы, которые задел: они отлетают туда, куда герой бьёт */
  private strikeDaggers(area: Box): void {
    for (const dagger of this.daggers.getChildren() as Dagger[]) {
      if (dagger.harmful && overlaps(area, dagger.body))
        this.deflectDagger(dagger, this.player.facing)
    }
  }

  private deflectDagger(dagger: Dagger, direction: number): void {
    const { x, y } = dagger.body.center
    showHitSparks(this, x, y)
    dagger.deflect(direction)
    // Дальше летит за спинами: поверх разбойника казалось бы, что кинжал попал в него
    dagger.setBelow(this.bandits[0])
  }

  /** Разбить ящик ударом в сторону direction. В нём может оказаться предмет */
  private breakCrate(crate: Crate, direction: number): void {
    this.crates.splice(this.crates.indexOf(crate), 1)
    this.debris.push(crate)
    crate.break(direction)
    // Разбитый мог быть опорой для тех, что выше
    for (const other of this.crates) if (other.y < crate.y) other.drop()

    const loot = rollLoot(crateTuning)
    if (!loot) return
    const pickup = new Pickup(this, crate.x, crate.y, loot)
    this.pickups.add(pickup)
    this.pickupLayer.add(pickup)
    pickup.pop()
  }

  /** Герой подбирает предмет. Возвращает false, если сейчас он не нужен: тогда остаётся лежать */
  private collect(loot: Loot): boolean {
    if (this.failed) return false
    const { health, shurikens } = this.player
    if (loot === "heart" && !health.heal()) return false
    if (loot === "shuriken" && !shurikens.add()) return false
    if (loot === "shield") health.protect(crateTuning.shieldMs)
    this.showSupplies()
    return true
  }

  /** Кинжал долетел до героя. Щит его отбивает, во время неуязвимости он пролетает насквозь */
  private daggerHit(dagger: Dagger): void {
    if (this.player.health.protectedMs > 0) {
      this.deflectDagger(dagger, -dagger.direction)
      return
    }
    // Удар приходит с той стороны, откуда летел кинжал
    if (this.hitPlayer(this.player.x - dagger.direction)) dagger.recycle()
  }

  /** Попадание кинжалом по герою. Возвращает true, если засчитано */
  private hitPlayer(fromX: number): boolean {
    if (this.failed || !this.player.hurt(fromX)) return false
    this.healthLost()
    return true
  }

  /**
   * Герой упал в пропасть: минус сердце и возврат к последней контрольной точке (до неё — на старт),
   * с последним сердцем — поражение.
   * Неуязвимость после попадания от пропасти не спасает
   */
  private fallIntoPit(): void {
    this.player.health.lose(healthTuning.invulnerableMs)
    this.healthLost()
    if (this.failed) return
    this.player.respawn(this.respawnPoint.x, this.respawnPoint.y)
  }

  /** Герой потерял сердце: показать в HUD, а если оно последнее — поражение */
  private healthLost(): void {
    this.showSupplies()
    if (this.player.dead) this.fail()
  }

  /** Показать в HUD сердца и сюрикены */
  private showSupplies(): void {
    this.registry.set(REGISTRY.health, this.player.health.current)
    this.registry.set(REGISTRY.shurikens, this.player.shurikens.current)
  }

  /** Здоровье кончилось: через мгновение игра замирает и интерфейс показывает поражение */
  private fail(): void {
    this.failed = true
    this.cameras.main.shake(200, 0.004)
    this.time.delayedCall(FAIL_DELAY_MS, () => {
      this.physics.pause()
      EventBus.emit("levelFailed")
    })
  }

  /** Пауза по Esc или при сворачивании вкладки. Меню паузы показывает React */
  private pause(): void {
    if (this.failed) return
    if (this.scene.isActive()) this.scene.pause()
  }
}
