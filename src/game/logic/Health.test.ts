import { beforeEach, describe, expect, it } from "vitest"
import { Health } from "./Health"

const INVULNERABLE_MS = 1000

describe("Health", () => {
  let health: Health
  beforeEach(() => {
    health = new Health(3)
  })

  it("начинается с полным здоровьем", () => {
    expect(health.current).toBe(3)
    expect(health.dead).toBe(false)
    expect(health.invulnerableMs).toBe(0)
  })

  it("попадание снимает одно очко и даёт неуязвимость", () => {
    expect(health.hit(INVULNERABLE_MS)).toBe(true)
    expect(health.current).toBe(2)
    expect(health.invulnerableMs).toBe(INVULNERABLE_MS)
  })

  it("во время неуязвимости попадания не засчитываются", () => {
    health.hit(INVULNERABLE_MS)
    health.update(INVULNERABLE_MS - 1)
    expect(health.hit(INVULNERABLE_MS)).toBe(false)
    expect(health.current).toBe(2)
  })

  it("после неуязвимости попадание снова засчитывается", () => {
    health.hit(INVULNERABLE_MS)
    health.update(INVULNERABLE_MS)
    expect(health.hit(INVULNERABLE_MS)).toBe(true)
    expect(health.current).toBe(1)
  })

  it("три попадания — поражение, дальше попадания не считаются", () => {
    for (let i = 0; i < 3; i++) {
      expect(health.hit(INVULNERABLE_MS)).toBe(true)
      health.update(INVULNERABLE_MS)
    }
    expect(health.current).toBe(0)
    expect(health.dead).toBe(true)
    expect(health.hit(INVULNERABLE_MS)).toBe(false)
    expect(health.current).toBe(0)
  })

  it("без неуязвимости засчитывается каждое попадание: два удара меча убивают разбойника", () => {
    const bandit = new Health(2)
    expect(bandit.hit(0)).toBe(true)
    expect(bandit.dead).toBe(false)
    expect(bandit.hit(0)).toBe(true)
    expect(bandit.dead).toBe(true)
    expect(bandit.hit(0)).toBe(false)
  })

  it("пропасть снимает сердце даже во время неуязвимости и продлевает её", () => {
    health.hit(INVULNERABLE_MS)
    health.update(INVULNERABLE_MS - 1)
    health.lose(INVULNERABLE_MS)
    expect(health.current).toBe(1)
    expect(health.invulnerableMs).toBe(INVULNERABLE_MS)
    expect(health.hit(INVULNERABLE_MS)).toBe(false)
  })

  it("пропасть с последним сердцем — поражение, ниже нуля здоровье не падает", () => {
    for (let i = 0; i < 4; i++) health.lose(INVULNERABLE_MS)
    expect(health.current).toBe(0)
    expect(health.dead).toBe(true)
    expect(health.invulnerableMs).toBe(0)
  })

  it("сердце из ящика возвращает одно очко, но не больше полного здоровья", () => {
    expect(health.heal()).toBe(false)
    health.lose(0)
    health.lose(0)
    expect(health.heal()).toBe(true)
    expect(health.current).toBe(2)
    expect(health.heal()).toBe(true)
    expect(health.heal()).toBe(false)
    expect(health.current).toBe(3)
  })

  it("побеждённого сердце не воскрешает", () => {
    for (let i = 0; i < 3; i++) health.lose(0)
    expect(health.heal()).toBe(false)
    expect(health.dead).toBe(true)
  })

  it("щит защищает от оружия, пока не кончится его время", () => {
    health.protect(5000)
    health.update(4999)
    expect(health.protectedMs).toBe(1)
    expect(health.hit(INVULNERABLE_MS)).toBe(false)
    expect(health.current).toBe(3)
    health.update(1)
    expect(health.hit(INVULNERABLE_MS)).toBe(true)
    expect(health.current).toBe(2)
  })

  it("второй щит начинает время заново, а не складывает", () => {
    health.protect(5000)
    health.update(3000)
    health.protect(5000)
    expect(health.protectedMs).toBe(5000)
  })

  it("от пропасти щит не спасает, но и не пропадает", () => {
    health.protect(5000)
    health.lose(INVULNERABLE_MS)
    expect(health.current).toBe(2)
    expect(health.protectedMs).toBe(5000)
  })

  it("может кончиться сразу, даже во время неуязвимости и под щитом", () => {
    const health = new Health(5)
    health.hit(1000)
    health.protect(1000)
    health.exhaust()
    expect(health.dead).toBe(true)
    expect(health.invulnerableMs).toBe(0)
  })
})
