import type Phaser from "phaser"
import { Pane } from "tweakpane"
import { playerTuning } from "../tuning"
import { debugInfo } from "./debugInfo"

/**
 * Dev-панель: FPS, состояние героя и параметры управления на лету.
 * Показать или скрыть — клавиша ` (Ё). Возвращает функцию удаления панели.
 */
export function createDevPanel(game: Phaser.Game): () => void {
  const pane = new Pane({ title: "Dev · ` — скрыть" })

  const stats = {
    get fps() {
      return Math.round(game.loop.actualFps)
    },
    get state() {
      return debugInfo.playerState
    },
  }
  pane.addBinding(stats, "fps", { readonly: true })
  pane.addBinding(stats, "state", { readonly: true, label: "hero" })

  const hero = pane.addFolder({ title: "playerTuning" })
  hero.addBinding(playerTuning, "runSpeed", { min: 50, max: 400, step: 5 })
  hero.addBinding(playerTuning, "groundAcceleration", {
    min: 200,
    max: 5000,
    step: 50,
  })
  hero.addBinding(playerTuning, "airAcceleration", {
    min: 200,
    max: 5000,
    step: 50,
  })
  hero.addBinding(playerTuning, "jumpVelocity", { min: 150, max: 700, step: 5 })
  hero.addBinding(playerTuning, "jumpCutMultiplier", {
    min: 0,
    max: 1,
    step: 0.05,
  })
  hero.addBinding(playerTuning, "gravity", { min: 300, max: 3000, step: 50 })
  hero.addBinding(playerTuning, "fallGravityMultiplier", {
    min: 1,
    max: 3,
    step: 0.1,
  })
  hero.addBinding(playerTuning, "maxFallSpeed", {
    min: 200,
    max: 1200,
    step: 10,
  })
  hero.addBinding(playerTuning, "coyoteTimeMs", { min: 0, max: 250, step: 5 })
  hero.addBinding(playerTuning, "jumpBufferMs", { min: 0, max: 250, step: 5 })
  hero.addButton({ title: "Копировать значения" }).on("click", () => {
    void navigator.clipboard.writeText(JSON.stringify(playerTuning, null, 2))
  })

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.code === "Backquote") pane.hidden = !pane.hidden
  }
  window.addEventListener("keydown", onKeyDown)

  return () => {
    window.removeEventListener("keydown", onKeyDown)
    pane.dispose()
  }
}
