import { describe, expect, it } from "vitest"
import { overlaps, strikeArea } from "./strikeArea"

const REACH = 40
const HEIGHT = 46
const GROUND = 300

/** Враг 22×42, стоит на высоте feetY */
const enemy = (x: number, feetY = GROUND) => ({
  left: x - 11,
  right: x + 11,
  top: feetY - 42,
  bottom: feetY,
})
const strikes = (facing: number, target: ReturnType<typeof enemy>) =>
  overlaps(strikeArea({ x: 100, feetY: GROUND, facing }, REACH, HEIGHT), target)

describe("strikeArea", () => {
  it("достаёт врага перед героем, в обе стороны", () => {
    expect(strikes(1, enemy(140))).toBe(true)
    expect(strikes(-1, enemy(60))).toBe(true)
  })

  it("не достаёт врага за спиной", () => {
    expect(strikes(1, enemy(80))).toBe(false)
    expect(strikes(-1, enemy(120))).toBe(false)
  })

  it("не достаёт дальше клинка", () => {
    expect(strikes(1, enemy(150))).toBe(true)
    expect(strikes(1, enemy(152))).toBe(false)
  })

  it("не достаёт врага на платформе выше или ниже", () => {
    expect(strikes(1, enemy(130, GROUND - 48))).toBe(false)
    expect(strikes(1, enemy(130, GROUND + 48))).toBe(false)
  })
})
