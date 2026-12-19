import { beforeEach, describe, expect, it } from "vitest"
import { JumpAssist } from "./JumpAssist"

const timing = { coyoteTimeMs: 100, jumpBufferMs: 100 }
const FRAME = 16

describe("JumpAssist", () => {
  let jump: JumpAssist
  beforeEach(() => {
    jump = new JumpAssist()
  })

  it("прыгает с земли по нажатию", () => {
    expect(jump.update(FRAME, true, true, timing)).toBe(true)
  })

  it("не прыгает без нажатия", () => {
    expect(jump.update(FRAME, true, false, timing)).toBe(false)
  })

  it("coyote time: прыжок сразу после схода с края засчитывается", () => {
    jump.update(FRAME, true, false, timing)
    jump.update(50, false, false, timing)
    expect(jump.update(FRAME, false, true, timing)).toBe(true)
  })

  it("coyote time истёк: прыжка нет", () => {
    jump.update(FRAME, true, false, timing)
    jump.update(120, false, false, timing)
    expect(jump.update(FRAME, false, true, timing)).toBe(false)
  })

  it("буфер: нажатие перед приземлением срабатывает при касании земли", () => {
    expect(jump.update(FRAME, false, true, timing)).toBe(false)
    expect(jump.update(60, true, false, timing)).toBe(true)
  })

  it("буфер истёк: старое нажатие не срабатывает", () => {
    jump.update(FRAME, false, true, timing)
    expect(jump.update(150, true, false, timing)).toBe(false)
  })

  it("нет двойного прыжка: в воздухе после прыжка нажатие не работает", () => {
    expect(jump.update(FRAME, true, true, timing)).toBe(true)
    expect(jump.update(FRAME, false, true, timing)).toBe(false)
  })
})
