import Phaser from "phaser"
import { ASSETS, SCENES } from "../constants"
import { debugInfo } from "../dev/debugInfo"
import { Player } from "../entities/Player"
import { EventBus } from "../EventBus"
import { InputActions } from "../systems/InputActions"
import { createLevelMap, MAP } from "../systems/levelMap"
import { DUSK_LAYERS, Parallax } from "../systems/Parallax"
import { playerTuning } from "../tuning"

/** Насколько ниже карты должен упасть герой, чтобы вернуться на старт */
const FALL_LIMIT = 64

export class Level extends Phaser.Scene {
  private player!: Player
  private actions!: InputActions
  private spawn = { x: 0, y: 0 }

  constructor() {
    super(SCENES.level)
  }

  create(): void {
    // Порядок создания = порядок отрисовки: фон, декор сзади, земля, герой, декор спереди
    const parallax = new Parallax(this, DUSK_LAYERS)

    const { map, ground, addFrontDecor } = createLevelMap(this, ASSETS.level01)

    const spawn = map.findObject(MAP.objectLayer, (o) => o.name === MAP.spawn)
    if (spawn?.x === undefined || spawn.y === undefined) {
      throw new Error(
        `Карта ${ASSETS.level01}: нет точки "${MAP.spawn}" в слое "${MAP.objectLayer}"`,
      )
    }
    this.spawn = { x: spawn.x, y: spawn.y }

    // Стены мира слева и справа; снизу нет — герой падает в пропасть
    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels)
    this.physics.world.setBoundsCollision(true, true, false, false)

    this.actions = new InputActions(this)
    this.player = new Player(this, this.spawn.x, this.spawn.y, this.actions)
    this.physics.add.collider(this.player, ground)
    addFrontDecor()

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
      EventBus.emit("levelStopped")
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
    this.player.update(time, delta)

    if (this.player.y > this.physics.world.bounds.height + FALL_LIMIT) {
      this.player.respawn(this.spawn.x, this.spawn.y)
    }

    debugInfo.playerState = this.player.currentState
  }

  /** Пауза по Esc или при сворачивании вкладки. Меню паузы показывает React */
  private pause(): void {
    if (this.scene.isActive()) this.scene.pause()
  }
}
