import { describe, expect, it } from "vitest"
import { ShurikenThrow } from "./ShurikenThrow"

const timing = { windUpMs: 60, recoverMs: 140, bufferMs: 100 }
const FRAME = 10
const ALWAYS = () => true

/**
 * Прогоняет броски кадрами по FRAME мс. presses — моменты нажатий, ready — можно ли бросить
 * в этот момент. Возвращает, когда начинались замахи и вылетали сюрикены
 */
function run(
  shurikenThrow: ShurikenThrow,
  ms: number,
  presses: number[],
  ready: (t: number) => boolean = ALWAYS,
) {
  const windUps: number[] = []
  const releases: number[] = []
  for (let t = 0; t <= ms; t += FRAME) {
    const step = shurikenThrow.update(
      FRAME,
      presses.includes(t),
      ready(t),
      timing,
    )
    if (step === "windUp") windUps.push(t)
    if (step === "release") releases.push(t)
  }
  return { windUps, releases }
}

describe("ShurikenThrow", () => {
  it("без нажатия броска нет", () => {
    const shurikenThrow = new ShurikenThrow()
    expect(run(shurikenThrow, 500, [])).toEqual({ windUps: [], releases: [] })
    expect(shurikenThrow.throwing).toBe(false)
  })

  it("одно нажатие — один сюрикен, вылетает после замаха", () => {
    const shurikenThrow = new ShurikenThrow()
    expect(run(shurikenThrow, 500, [0])).toEqual({
      windUps: [0],
      releases: [60],
    })
    expect(shurikenThrow.throwing).toBe(false)
  })

  it("следующий бросок ждёт, пока вернётся рука; ранние нажатия помнятся недолго", () => {
    // Рука возвращается к 200: нажатие в 50 к этому времени забыто, в 150 — ещё нет
    expect(run(new ShurikenThrow(), 350, [0, 50])).toEqual({
      windUps: [0],
      releases: [60],
    })
    expect(run(new ShurikenThrow(), 350, [0, 150])).toEqual({
      windUps: [0, 200],
      releases: [60, 260],
    })
  })

  it("пока рука занята или сюрикенов нет, не бросает, но нажатие помнит", () => {
    const busyUntil = (ms: number) => (t: number) => t >= ms
    expect(run(new ShurikenThrow(), 300, [0], busyUntil(80)).windUps).toEqual([
      80,
    ])
    expect(run(new ShurikenThrow(), 300, [0], busyUntil(150)).windUps).toEqual(
      [],
    )
  })

  it("прерванный замах сюрикен не выпускает", () => {
    const shurikenThrow = new ShurikenThrow()
    run(shurikenThrow, 30, [0])
    expect(shurikenThrow.windingUp).toBe(true)
    shurikenThrow.cancel()
    expect(shurikenThrow.throwing).toBe(false)
    expect(run(shurikenThrow, 300, []).releases).toEqual([])
  })

  it("опустить руку раньше можно только после броска, запомненное нажатие остаётся", () => {
    const shurikenThrow = new ShurikenThrow()
    run(shurikenThrow, 30, [0])
    shurikenThrow.lowerHand()
    expect(shurikenThrow.windingUp).toBe(true)

    // Сюрикен вылетел в 60 мс, второе нажатие — сразу за ним
    run(shurikenThrow, 40, [40])
    expect(shurikenThrow.phase).toBe("recover")
    shurikenThrow.lowerHand()
    expect(shurikenThrow.throwing).toBe(false)
    expect(run(shurikenThrow, 100, []).windUps).toEqual([0])
  })

  it("кадры идут по фазам: два на замах, три на возврат", () => {
    const shurikenThrow = new ShurikenThrow()
    const frames: number[] = []
    for (let t = 0; t < 200; t += FRAME) {
      shurikenThrow.update(FRAME, t === 0, true, timing)
      frames.push(shurikenThrow.frame({ windUp: 2, recover: 3 }))
    }
    expect(frames.slice(0, 6)).toEqual([0, 0, 0, 1, 1, 1])
    expect(frames[6]).toBe(2)
    expect(frames.at(-1)).toBe(4)
    expect(frames).toEqual([...frames].sort())
  })

  it("длинный кадр не съедает бросок", () => {
    const shurikenThrow = new ShurikenThrow()
    expect(shurikenThrow.update(16, true, true, timing)).toBe("windUp")
    expect(shurikenThrow.update(500, false, true, timing)).toBe("release")
    expect(shurikenThrow.frame({ windUp: 2, recover: 3 })).toBe(2)
    expect(shurikenThrow.update(16, false, true, timing)).toBeNull()
    expect(shurikenThrow.throwing).toBe(false)
  })
})
