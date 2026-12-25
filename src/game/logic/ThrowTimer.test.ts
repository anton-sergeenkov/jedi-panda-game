import { describe, expect, it } from "vitest"
import { ThrowTimer, type ThrowStep } from "./ThrowTimer"

const timing = {
  firstThrowDelayMs: 500,
  cooldownMinMs: 1000,
  cooldownMaxMs: 2000,
  windUpMs: 300,
}
const FRAME = 10

/** Прогоняет таймер кадрами по FRAME мс и возвращает шаги с моментом, когда они случились */
function run(
  timer: ThrowTimer,
  ms: number,
  visible: boolean | ((t: number) => boolean) = true,
) {
  const steps: { at: number; step: ThrowStep }[] = []
  for (let t = FRAME; t <= ms; t += FRAME) {
    const seen = typeof visible === "function" ? visible(t) : visible
    const step = timer.update(FRAME, seen, timing)
    if (step) steps.push({ at: t, step })
  }
  return steps
}

describe("ThrowTimer", () => {
  it("не бросает, пока героя не видно", () => {
    expect(run(new ThrowTimer(), 10_000, false)).toEqual([])
  })

  it("заметив героя, ждёт, замахивается и бросает", () => {
    const steps = run(new ThrowTimer(() => 0), 900)
    expect(steps).toEqual([
      { at: 500, step: "windUp" },
      { at: 800, step: "release" },
    ])
  })

  it("пауза между бросками случайная в заданных пределах", () => {
    // random = 0 → минимальная пауза, после неё снова замах и бросок
    const fast = run(new ThrowTimer(() => 0), 2200).map((s) => s.at)
    expect(fast).toEqual([500, 800, 1800, 2100])
    // random ≈ 1 → почти максимальная пауза
    const slow = run(new ThrowTimer(() => 0.999), 3200).map((s) => s.at)
    expect(slow).toEqual([500, 800, 2800, 3100])
  })

  it("начатый замах доводится до броска, даже если герой скрылся", () => {
    const steps = run(new ThrowTimer(() => 0), 900, (t) => t <= 500)
    expect(steps.map((s) => s.step)).toEqual(["windUp", "release"])
  })

  it("снова заметив героя, бросает не сразу", () => {
    const timer = new ThrowTimer(() => 0)
    run(timer, 300)
    run(timer, 5000, false)
    expect(run(timer, 500)[0]).toEqual({ at: 500, step: "windUp" })
  })

  it("пауза после броска идёт и пока героя не видно", () => {
    const timer = new ThrowTimer(() => 0)
    run(timer, 800) // первый бросок, за ним пауза 1000 мс
    run(timer, 5000, false)
    // пауза давно прошла — ждёт столько же, сколько при первой встрече
    expect(run(timer, 2000)[0]).toEqual({ at: 500, step: "windUp" })
  })

  it("сбитый замах не доводится до броска, новый начинается после задержки", () => {
    const timer = new ThrowTimer(() => 0)
    run(timer, 600) // на 500-й мс начался замах
    timer.interrupt(400)
    expect(timer.windingUp).toBe(false)
    expect(run(timer, 800)).toEqual([
      { at: 400, step: "windUp" },
      { at: 700, step: "release" },
    ])
  })

  it("удар не сокращает паузу после броска", () => {
    const timer = new ThrowTimer(() => 0)
    run(timer, 800) // бросок, за ним пауза 1000 мс
    timer.interrupt(400)
    expect(run(timer, 2000)[0]).toEqual({ at: 1000, step: "windUp" })
  })

  it("если герой скрылся ненадолго, дожидается конца паузы", () => {
    const timer = new ThrowTimer(() => 0)
    run(timer, 800)
    run(timer, 300, false)
    expect(run(timer, 2000)[0]).toEqual({ at: 700, step: "windUp" })
  })
})
