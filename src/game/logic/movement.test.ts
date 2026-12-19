import { describe, expect, it } from "vitest"
import { approach } from "./movement"

describe("approach", () => {
  it("разгоняется к цели не больше чем на шаг", () => {
    expect(approach(0, 100, 30)).toBe(30)
  })

  it("тормозит к цели не больше чем на шаг", () => {
    expect(approach(100, 0, 30)).toBe(70)
  })

  it("не перескакивает цель", () => {
    expect(approach(90, 100, 30)).toBe(100)
    expect(approach(-10, 0, 30)).toBe(0)
  })
})
