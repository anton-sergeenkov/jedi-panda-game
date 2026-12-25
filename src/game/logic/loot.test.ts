import { describe, expect, it } from "vitest"
import { rollLoot } from "./loot"

const weights = { heart: 2, shield: 1, shuriken: 3, empty: 4 }

describe("rollLoot", () => {
  it("делит случайное число между предметами по весам, остаток — пустой ящик", () => {
    const rolls = Array.from({ length: 10 }, (_, i) =>
      rollLoot(weights, () => (i + 0.5) / 10),
    )
    expect(rolls).toEqual([
      "heart",
      "heart",
      "shield",
      "shuriken",
      "shuriken",
      "shuriken",
      null,
      null,
      null,
      null,
    ])
  })

  it("предмет с нулевым весом не выпадает", () => {
    const onlyShuriken = { heart: 0, shield: 0, shuriken: 1, empty: 0 }
    for (const random of [0, 0.5, 0.999])
      expect(rollLoot(onlyShuriken, () => random)).toBe("shuriken")
  })

  it("если все веса нулевые, ящик пуст", () => {
    const nothing = { heart: 0, shield: 0, shuriken: 0, empty: 0 }
    expect(rollLoot(nothing, () => 0)).toBeNull()
  })
})
