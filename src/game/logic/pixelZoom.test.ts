import { describe, expect, it } from "vitest"
import { pixelZoom } from "./pixelZoom"

const zoom = (width: number, height: number, dpr = 1) =>
  pixelZoom(width, height, dpr, 640, 360)

describe("pixelZoom", () => {
  it("ровно кратное окно: целый множитель", () => {
    expect(zoom(1280, 720)).toBe(2)
    expect(zoom(1920, 1080)).toBe(3)
  })

  it("некратное окно: ближайший меньший целый множитель", () => {
    expect(zoom(1440, 900)).toBe(2)
  })

  it("Retina: целый множитель в физических пикселях", () => {
    // 1700×1000 CSS = 3400×2000 физических → 5 физических пикселей на игровой
    expect(zoom(1700, 1000, 2)).toBe(2.5)
  })

  it("окно меньше игры: не меньше одного физического пикселя", () => {
    expect(zoom(300, 200)).toBe(1)
    expect(zoom(300, 200, 2)).toBe(0.5)
  })

  it("погрешность float не уменьшает множитель", () => {
    expect(zoom(1536, 864, 1.25)).toBe(2.4)
  })
})
