import { describe, expect, it } from "vitest"
import { AttackTimer, type AttackStep } from "./AttackTimer"

const timing = {
  firstAttackDelayMs: 500,
  cooldownMinMs: 1000,
  cooldownMaxMs: 2000,
  windUpMs: 300,
}
const FRAME = 10

/** Прогоняет таймер кадрами по FRAME мс и возвращает шаги с моментом, когда они случились */
function run(
  timer: AttackTimer,
  ms: number,
  visible: boolean | ((t: number) => boolean) = true,
) {
  const steps: { at: number; step: AttackStep }[] = []
  for (let t = FRAME; t <= ms; t += FRAME) {
    const seen = typeof visible === "function" ? visible(t) : visible
    const step = timer.update(FRAME, seen, timing)
    if (step) steps.push({ at: t, step })
  }
  return steps
}

describe("AttackTimer", () => {
  it("не нападает, пока героя не видно", () => {
    expect(run(new AttackTimer(), 10_000, false)).toEqual([])
  })

  it("заметив героя, ждёт, замахивается и бьёт", () => {
    const steps = run(new AttackTimer(() => 0), 900)
    expect(steps).toEqual([
      { at: 500, step: "windUp" },
      { at: 800, step: "release" },
    ])
  })

  it("пауза между ударами случайная в заданных пределах", () => {
    // random = 0 → минимальная пауза, после неё снова замах и удар
    const fast = run(new AttackTimer(() => 0), 2200).map((s) => s.at)
    expect(fast).toEqual([500, 800, 1800, 2100])
    // random ≈ 1 → почти максимальная пауза
    const slow = run(new AttackTimer(() => 0.999), 3200).map((s) => s.at)
    expect(slow).toEqual([500, 800, 2800, 3100])
  })

  it("начатый замах доводится до удара, даже если герой скрылся", () => {
    const steps = run(new AttackTimer(() => 0), 900, (t) => t <= 500)
    expect(steps.map((s) => s.step)).toEqual(["windUp", "release"])
  })

  it("снова заметив героя, нападает не сразу", () => {
    const timer = new AttackTimer(() => 0)
    run(timer, 300)
    run(timer, 5000, false)
    expect(run(timer, 500)[0]).toEqual({ at: 500, step: "windUp" })
  })

  it("пауза после удара идёт и пока героя не видно", () => {
    const timer = new AttackTimer(() => 0)
    run(timer, 800) // первый удар, за ним пауза 1000 мс
    run(timer, 5000, false)
    // пауза давно прошла — ждёт столько же, сколько при первой встрече
    expect(run(timer, 2000)[0]).toEqual({ at: 500, step: "windUp" })
  })

  it("сбитый замах не доводится до удара, новый начинается после задержки", () => {
    const timer = new AttackTimer(() => 0)
    run(timer, 600) // на 500-й мс начался замах
    timer.interrupt(400)
    expect(timer.windingUp).toBe(false)
    expect(run(timer, 800)).toEqual([
      { at: 400, step: "windUp" },
      { at: 700, step: "release" },
    ])
  })

  it("удар героя не сокращает паузу", () => {
    const timer = new AttackTimer(() => 0)
    run(timer, 800) // удар, за ним пауза 1000 мс
    timer.interrupt(400)
    expect(run(timer, 2000)[0]).toEqual({ at: 1000, step: "windUp" })
  })

  it("если герой скрылся ненадолго, дожидается конца паузы", () => {
    const timer = new AttackTimer(() => 0)
    run(timer, 800)
    run(timer, 300, false)
    expect(run(timer, 2000)[0]).toEqual({ at: 700, step: "windUp" })
  })
})
