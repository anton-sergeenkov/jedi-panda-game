import { describe, expect, it } from "vitest"
import { approach, slideDirection } from "./movement"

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

describe("slideDirection", () => {
  const contact = {
    offset: 0,
    velocityX: 0,
    blockedLeft: false,
    blockedRight: false,
  }

  it("упал прямо — соскальзывает в ближнюю сторону", () => {
    expect(slideDirection({ ...contact, offset: 5 })).toBe(1)
    expect(slideDirection({ ...contact, offset: -5 })).toBe(-1)
  })

  it("летел вбок — соскальзывает по ходу движения, даже если другая сторона ближе", () => {
    expect(slideDirection({ ...contact, offset: -12, velocityX: 175 })).toBe(1)
    expect(slideDirection({ ...contact, offset: 12, velocityX: -175 })).toBe(-1)
  })

  it("слабый снос не считается движением вбок", () => {
    expect(slideDirection({ ...contact, offset: -12, velocityX: 20 })).toBe(-1)
  })

  it("упёрся в стену — соскальзывает в другую сторону", () => {
    expect(
      slideDirection({
        ...contact,
        offset: 5,
        velocityX: 175,
        blockedRight: true,
      }),
    ).toBe(-1)
    expect(
      slideDirection({
        ...contact,
        offset: -5,
        velocityX: -175,
        blockedLeft: true,
      }),
    ).toBe(1)
  })
})
