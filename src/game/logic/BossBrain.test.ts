import { describe, expect, it } from "vitest"
import { BossBrain, bossPhase, type BossMove } from "./BossBrain"

/** Все приёмы, которые босс выберет при разных случайных числах */
function possibleMoves(near: boolean, phase: number): Set<BossMove | null> {
  return new Set(
    Array.from({ length: 50 }, (_, i) =>
      new BossBrain(() => i / 50).update(0, { near, phase }),
    ),
  )
}

/** Приёмы подряд, без пауз между ними */
function moves(brain: BossBrain, count: number, near: boolean, phase: number) {
  return Array.from({ length: count }, () => brain.update(0, { near, phase }))
}

describe("BossBrain", () => {
  it("вблизи бьёт мечом, издали колдует", () => {
    expect(possibleMoves(true, 1)).toEqual(new Set(["sweep", "slam"]))
    expect(possibleMoves(false, 1)).toEqual(new Set(["fires"]))
  })

  it("удар с неба — только со второй фазы, с любого расстояния", () => {
    expect(possibleMoves(true, 2)).toEqual(new Set(["sweep", "slam", "plunge"]))
    expect(possibleMoves(false, 2)).toEqual(new Set(["fires", "plunge"]))
  })

  it("между приёмами ждёт паузу", () => {
    const brain = new BossBrain(() => 0)
    const near = { near: true, phase: 1 }
    brain.rest({ near: 500, far: 900 })
    expect(brain.update(300, near)).toBeNull()
    expect(brain.update(199, near)).toBeNull()
    expect(brain.update(1, near)).toBe("sweep")
  })

  it("подошедшего героя встречает ударом, не дожидаясь конца длинной паузы", () => {
    const brain = new BossBrain(() => 0)
    brain.rest({ near: 500, far: 900 })
    expect(brain.update(600, { near: false, phase: 1 })).toBeNull()
    expect(brain.update(1, { near: true, phase: 1 })).toBe("sweep")
  })

  it("раненый отступает сразу, один раз и не всегда", () => {
    const brain = new BossBrain(() => 0.4)
    const near = { near: true, phase: 1 }
    brain.rest({ near: 500, far: 900 })
    brain.wounded(0.4)
    expect(brain.update(0, near)).toBeNull()
    brain.wounded(0.5)
    expect(brain.update(0, near)).toBe("step")
    expect(brain.update(0, near)).toBeNull()
  })

  it("задуманный приём делает следующим, даже если ранен", () => {
    const brain = new BossBrain(() => 0)
    brain.rest({ near: 500, far: 900 })
    brain.plan("plunge")
    brain.wounded(1)
    expect(brain.update(0, { near: true, phase: 2 })).toBe("plunge")
    expect(brain.update(0, { near: true, phase: 2 })).toBeNull()
  })

  it("один и тот же приём — не больше двух раз подряд", () => {
    // random() = 0 — всегда первый из возможных
    const brain = new BossBrain(() => 0)
    expect(moves(brain, 6, true, 1)).toEqual([
      "sweep",
      "sweep",
      "slam",
      "sweep",
      "sweep",
      "slam",
    ])
  })

  it("повторяет приём, если больше выбрать нечего", () => {
    const brain = new BossBrain()
    expect(moves(brain, 4, false, 1)).toEqual([
      "fires",
      "fires",
      "fires",
      "fires",
    ])
  })
})

describe("bossPhase", () => {
  it("новая фаза начинается, когда здоровье дошло до порога", () => {
    const thresholds = [7, 4]
    const phases = Array.from({ length: 10 }, (_, i) =>
      bossPhase(10 - i, thresholds),
    )
    expect(phases).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 3])
  })
})
