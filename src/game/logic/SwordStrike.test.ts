import { describe, expect, it } from "vitest"
import { SwordStrike, type Cut } from "./SwordStrike"

const timing = {
  windUpMs: 100,
  hitMs: 100,
  recoverMs: 200,
  intervalMs: 300,
  bufferMs: 150,
}
const FRAME = 10

/**
 * Прогоняет удары кадрами по FRAME мс. presses — моменты нажатий. Возвращает, когда начались
 * удары и куда рубили, и в какие моменты клинок ранил
 */
function run(
  strike: SwordStrike,
  ms: number,
  presses: number[],
  firstCut: Cut = "down",
) {
  const starts: { at: number; cut: Cut }[] = []
  const harmful: number[] = []
  for (let t = 0; t <= ms; t += FRAME) {
    if (strike.update(FRAME, presses.includes(t), firstCut, timing))
      starts.push({ at: t, cut: strike.cut })
    if (strike.harmful) harmful.push(t)
  }
  return { starts, harmful }
}

describe("SwordStrike", () => {
  it("без нажатия удара нет", () => {
    const strike = new SwordStrike()
    expect(run(strike, 1000, [])).toEqual({ starts: [], harmful: [] })
    expect(strike.striking).toBe(false)
  })

  it("ранит только в фазе удара: ни в замахе, ни при возврате меча", () => {
    const strike = new SwordStrike()
    const { starts, harmful } = run(strike, 1000, [0])
    expect(starts).toEqual([{ at: 0, cut: "down" }])
    expect(harmful[0]).toBe(100)
    expect(harmful.at(-1)).toBe(200)
    expect(strike.striking).toBe(false)
  })

  it("удар длится замах, удар и возврат", () => {
    const strike = new SwordStrike()
    run(strike, 390, [0])
    expect(strike.striking).toBe(true)
    run(strike, 0, [])
    expect(strike.striking).toBe(false)
  })

  it("первый удар рубит, куда сказано", () => {
    expect(run(new SwordStrike(), 100, [0], "up").starts).toEqual([
      { at: 0, cut: "up" },
    ])
  })

  it("удары серии чередуются и следуют не чаще intervalMs", () => {
    const mash = Array.from({ length: 100 }, (_, i) => i * FRAME)
    expect(run(new SwordStrike(), 990, mash).starts).toEqual([
      { at: 0, cut: "down" },
      { at: 300, cut: "up" },
      { at: 600, cut: "down" },
      { at: 900, cut: "up" },
    ])
  })

  it("нажатие незадолго до срока помнится, слишком раннее — нет", () => {
    expect(run(new SwordStrike(), 1000, [0, 160]).starts).toEqual([
      { at: 0, cut: "down" },
      { at: 300, cut: "up" },
    ])
    expect(run(new SwordStrike(), 1000, [0, 100]).starts).toHaveLength(1)
  })

  it("пока руки заняты броском, удар ждёт, но нажатие не теряется", () => {
    const strike = new SwordStrike()
    const update = (pressed: boolean, free: boolean) =>
      strike.update(FRAME, pressed, "down", timing, free)
    expect(update(true, false)).toBe(false)
    expect(strike.striking).toBe(false)
    expect(update(false, false)).toBe(false)
    expect(update(false, true)).toBe(true)
  })

  it("после паузы серия начинается заново", () => {
    expect(run(new SwordStrike(), 1000, [0, 500]).starts).toEqual([
      { at: 0, cut: "down" },
      { at: 500, cut: "down" },
    ])
  })

  it("прерванный удар больше не ранит, запомненное нажатие забывается", () => {
    const strike = new SwordStrike()
    run(strike, 150, [0, 150])
    expect(strike.harmful).toBe(true)
    strike.cancel()
    expect(strike.harmful).toBe(false)
    expect(run(strike, 1000, [])).toEqual({ starts: [], harmful: [] })
  })

  it("на длинном кадре фаза удара не теряется", () => {
    const strike = new SwordStrike()
    strike.update(FRAME, true, "down", timing)
    strike.update(350, false, "down", timing)
    expect(strike.harmful).toBe(true)
  })

  it("кадр анимации идёт по фазам", () => {
    const strike = new SwordStrike()
    const counts = { windUp: 2, hit: 2, recover: 4 }
    const frames: number[] = []
    strike.update(FRAME, true, "down", timing)
    for (let t = 0; t < 400; t += 50) {
      frames.push(strike.frame(counts))
      strike.update(50, false, "down", timing)
    }
    expect(frames).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  })
})
