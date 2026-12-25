import { describe, expect, it } from "vitest"
import { Supply } from "./Supply"

describe("Supply", () => {
  it("начинается полным", () => {
    const supply = new Supply(5)
    expect(supply.current).toBe(5)
    expect(supply.empty).toBe(false)
  })

  it("в полный запас шестой сюрикен не помещается, пока не потрачен хотя бы один", () => {
    const supply = new Supply(5)
    expect(supply.add()).toBe(false)
    expect(supply.current).toBe(5)

    expect(supply.take()).toBe(true)
    expect(supply.current).toBe(4)
    expect(supply.add()).toBe(true)
    expect(supply.current).toBe(5)
  })

  it("из пустого запаса ничего не взять, но пополнить его можно", () => {
    const supply = new Supply(2)
    supply.take()
    supply.take()
    expect(supply.empty).toBe(true)
    expect(supply.take()).toBe(false)
    expect(supply.current).toBe(0)

    expect(supply.add()).toBe(true)
    expect(supply.empty).toBe(false)
  })
})
