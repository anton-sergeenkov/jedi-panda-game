import Phaser from "phaser"

export type Action =
  "left" | "right" | "up" | "down" | "jump" | "attack" | "throw" | "pause"

const ACTIONS: readonly Action[] = [
  "left",
  "right",
  "up",
  "down",
  "jump",
  "attack",
  "throw",
  "pause",
]

/** Раскладка клавиатуры. Переназначение клавиш в будущем — замена этой таблицы */
const KEYBOARD: Record<Action, string[]> = {
  left: ["LEFT", "A"],
  right: ["RIGHT", "D"],
  up: ["UP", "W"],
  down: ["DOWN", "S"],
  jump: ["SPACE", "Z", "K"],
  attack: ["X", "J"],
  throw: ["C", "L"],
  pause: ["ESC", "P"],
}

/** Кнопки геймпада в стандартной раскладке (Xbox: A = 0, B = 1, X = 2, Start = 9, крестовина 12–15) */
const GAMEPAD: Record<Action, number[]> = {
  left: [14],
  right: [15],
  up: [12],
  down: [13],
  jump: [0],
  attack: [2],
  throw: [1],
  pause: [9],
}

const STICK_DEADZONE = 0.4

/**
 * Слой действий поверх устройств ввода: игра спрашивает «нажат ли прыжок»,
 * а не «нажат ли пробел». Клавиатура и геймпад работают одновременно.
 */
export class InputActions {
  private readonly scene: Phaser.Scene
  private readonly keys: [Action, Phaser.Input.Keyboard.Key][] = []
  private readonly unsubscribe: (() => void)[] = []

  private down = new Set<Action>()
  private readonly pressed = new Set<Action>()
  private readonly released = new Set<Action>()
  /** События клавиш за кадр: ловят даже нажатие короче одного кадра */
  private readonly pressEvents = new Set<Action>()
  private readonly releaseEvents = new Set<Action>()
  /** Клавиши, нажатые раньше этого момента, игнорируются (см. forgetHeldKeys) */
  private ignoreBefore = 0

  constructor(scene: Phaser.Scene) {
    this.scene = scene
    const keyboard = scene.input.keyboard
    if (!keyboard) return

    for (const action of ACTIONS) {
      for (const code of KEYBOARD[action]) {
        const key = keyboard.addKey(code)
        const onDown = (_key: unknown, event: KeyboardEvent) => {
          if (event.timeStamp >= this.ignoreBefore) this.pressEvents.add(action)
        }
        const onUp = () => this.releaseEvents.add(action)
        key.on(Phaser.Input.Keyboard.Events.DOWN, onDown)
        key.on(Phaser.Input.Keyboard.Events.UP, onUp)
        this.unsubscribe.push(() => {
          key.off(Phaser.Input.Keyboard.Events.DOWN, onDown)
          key.off(Phaser.Input.Keyboard.Events.UP, onUp)
        })
        this.keys.push([action, key])
      }
    }
  }

  /** Вызывать один раз в начале кадра, до чтения действий */
  update(): void {
    const down = new Set<Action>()
    for (const [action, key] of this.keys) {
      if (key.isDown && key.timeDown >= this.ignoreBefore) down.add(action)
    }
    this.readGamepad(down)

    this.pressed.clear()
    this.released.clear()
    for (const action of ACTIONS) {
      const wasDown = this.down.has(action)
      const isDown = down.has(action)
      if (this.pressEvents.has(action) || (isDown && !wasDown)) {
        this.pressed.add(action)
      }
      if (this.releaseEvents.has(action) || (!isDown && wasDown)) {
        this.released.add(action)
      }
    }

    this.down = down
    this.pressEvents.clear()
    this.releaseEvents.clear()
  }

  isDown(action: Action): boolean {
    return this.down.has(action)
  }

  justPressed(action: Action): boolean {
    return this.pressed.has(action)
  }

  justReleased(action: Action): boolean {
    return this.released.has(action)
  }

  /** Горизонталь: -1 влево, 0 на месте, 1 вправо */
  axisX(): number {
    return (this.isDown("right") ? 1 : 0) - (this.isDown("left") ? 1 : 0)
  }

  /**
   * Вызывать при снятии с паузы. Пока сцена на паузе, Phaser теряет события
   * клавиш, и отпущенные за это время клавиши «залипли» бы. А нажатие, которое
   * сняло паузу (Esc в меню), сцена получит уже после снятия и снова встала бы
   * на паузу. Поэтому всё, что нажато до этого момента, забываем.
   */
  forgetHeldKeys(): void {
    this.scene.input.keyboard?.resetKeys()
    this.ignoreBefore = performance.now()
    this.down.clear()
    this.pressEvents.clear()
    this.releaseEvents.clear()
  }

  destroy(): void {
    this.unsubscribe.forEach((off) => off())
  }

  private readGamepad(down: Set<Action>): void {
    const pad = this.scene.input.gamepad?.pad1
    if (!pad) return

    for (const action of ACTIONS) {
      if (GAMEPAD[action].some((index) => pad.buttons[index]?.pressed)) {
        down.add(action)
      }
    }
    const stick = pad.leftStick
    if (stick.x < -STICK_DEADZONE) down.add("left")
    if (stick.x > STICK_DEADZONE) down.add("right")
    if (stick.y < -STICK_DEADZONE) down.add("up")
    if (stick.y > STICK_DEADZONE) down.add("down")
  }
}
