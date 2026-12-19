import { describe, expect, it } from "vitest"
import { parallaxOffset } from "./parallax"

describe("parallaxOffset", () => {
  it("неподвижный слой не сдвигается", () => {
    expect(parallaxOffset(1234, 0)).toBe(0)
  })

  it("сдвигается на долю прокрутки камеры", () => {
    expect(parallaxOffset(200, 0.25)).toBe(50)
  })

  it("округляет до целого пикселя", () => {
    expect(parallaxOffset(101, 0.5)).toBe(51)
    expect(parallaxOffset(33, 0.1)).toBe(3)
  })
})
