import { describe, expect, it, vi } from "vitest"
import { StateMachine } from "./StateMachine"

type S = "a" | "b"

describe("StateMachine", () => {
  it("входит в начальное состояние при создании", () => {
    const enter = vi.fn()
    const fsm = new StateMachine<S>({ a: { enter }, b: {} }, "a")
    expect(fsm.state).toBe("a")
    expect(enter).toHaveBeenCalledWith(null)
  })

  it("переходит в состояние, которое вернул update: сначала exit, потом enter", () => {
    const calls: string[] = []
    const fsm = new StateMachine<S>(
      {
        a: { update: () => "b", exit: (to) => calls.push(`exit a → ${to}`) },
        b: { enter: (from) => calls.push(`enter b ← ${from}`) },
      },
      "a",
    )
    fsm.update(0.016)
    expect(fsm.state).toBe("b")
    expect(calls).toEqual(["exit a → b", "enter b ← a"])
  })

  it("остаётся в состоянии, если update ничего не вернул", () => {
    const exit = vi.fn()
    const fsm = new StateMachine<S>(
      { a: { update: () => {}, exit }, b: {} },
      "a",
    )
    fsm.update(0.016)
    expect(fsm.state).toBe("a")
    expect(exit).not.toHaveBeenCalled()
  })
})
