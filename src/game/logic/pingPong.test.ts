import { describe, expect, it } from "vitest"
import { pingPong } from "./pingPong"

describe("pingPong", () => {
  it("идёт вперёд до length", () => {
    expect(pingPong(0, 100)).toBe(0)
    expect(pingPong(40, 100)).toBe(40)
    expect(pingPong(100, 100)).toBe(100)
  })

  it("потом возвращается назад и повторяется", () => {
    expect(pingPong(130, 100)).toBe(70)
    expect(pingPong(200, 100)).toBe(0)
    expect(pingPong(250, 100)).toBe(50)
  })

  it("при нулевой длине стоит на месте", () => {
    expect(pingPong(50, 0)).toBe(0)
  })
})
