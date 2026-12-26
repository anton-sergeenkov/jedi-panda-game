import type Phaser from "phaser"
import { Pane, type FolderApi } from "tweakpane"
import {
  banditTuning,
  crateTuning,
  healthTuning,
  playerTuning,
  shurikenTuning,
  skeletonTuning,
  swordTuning,
} from "../tuning"
import { debugInfo } from "./debugInfo"

/**
 * Dev-панель: FPS, состояние и здоровье героя, параметры героя, ящиков и противников на лету.
 * maxHealth героя и противников и запаса сюрикенов (max) в панели нет: они применяются только при старте
 * уровня.
 * Показать или скрыть — клавиша ` (Ё). Возвращает функцию удаления панели.
 */
export function createDevPanel(game: Phaser.Game): () => void {
  // Свёрнута, пока не нужна: развернуть — щелчок по заголовку
  const pane = new Pane({ title: "Dev", expanded: false })

  const stats = {
    get fps() {
      return Math.round(game.loop.actualFps)
    },
    get state() {
      return debugInfo.playerState
    },
    get health() {
      return debugInfo.health
    },
  }
  pane.addBinding(stats, "fps", { readonly: true })
  pane.addBinding(stats, "state", { readonly: true, label: "hero" })
  pane.addBinding(stats, "health", { readonly: true, label: "здоровье" })

  const hero = pane.addFolder({ title: "playerTuning" })
  hero.addBinding(playerTuning, "runSpeed", { min: 50, max: 800, step: 5 })
  hero.addBinding(playerTuning, "crouchSpeed", { min: 20, max: 400, step: 5 })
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
  hero.addBinding(playerTuning, "slideOffSpeed", { min: 60, max: 400, step: 5 })
  addCopyButton(hero, playerTuning)

  const sword = pane.addFolder({ title: "swordTuning", expanded: false })
  for (const key of [
    "windUpMs",
    "hitMs",
    "recoverMs",
    "intervalMs",
    "bufferMs",
  ] as const) {
    sword.addBinding(swordTuning, key, { min: 10, max: 600, step: 5 })
  }
  sword.addBinding(swordTuning, "reach", { min: 16, max: 96, step: 1 })
  addCopyButton(sword, swordTuning)

  const shuriken = pane.addFolder({ title: "shurikenTuning", expanded: false })
  for (const key of ["windUpMs", "recoverMs", "bufferMs"] as const) {
    shuriken.addBinding(shurikenTuning, key, { min: 10, max: 600, step: 5 })
  }
  shuriken.addBinding(shurikenTuning, "speed", { min: 50, max: 800, step: 5 })
  shuriken.addBinding(shurikenTuning, "range", { min: 32, max: 800, step: 8 })
  addCopyButton(shuriken, shurikenTuning)

  const crate = pane.addFolder({ title: "crateTuning", expanded: false })
  for (const key of ["heart", "shield", "shuriken", "empty"] as const) {
    crate.addBinding(crateTuning, key, { min: 0, max: 100, step: 5 })
  }
  crate.addBinding(crateTuning, "shieldMs", { min: 0, max: 20000, step: 250 })
  addCopyButton(crate, crateTuning)

  const health = pane.addFolder({ title: "healthTuning", expanded: false })
  health.addBinding(healthTuning, "invulnerableMs", {
    min: 0,
    max: 3000,
    step: 50,
  })
  health.addBinding(healthTuning, "knockbackX", { min: 0, max: 400, step: 5 })
  health.addBinding(healthTuning, "knockbackY", { min: 0, max: 500, step: 5 })
  health.addBinding(healthTuning, "stunMs", { min: 0, max: 1000, step: 10 })
  addCopyButton(health, healthTuning)

  const bandit = pane.addFolder({ title: "banditTuning", expanded: false })
  bandit.addBinding(banditTuning, "sightRangeX", { min: 0, max: 640, step: 8 })
  bandit.addBinding(banditTuning, "sightRangeY", { min: 0, max: 64, step: 1 })
  for (const key of [
    "hitStunMs",
    "firstAttackDelayMs",
    "cooldownMinMs",
    "cooldownMaxMs",
    "windUpMs",
  ] as const) {
    bandit.addBinding(banditTuning, key, { min: 0, max: 5000, step: 50 })
  }
  bandit.addBinding(banditTuning, "daggerSpeed", { min: 50, max: 600, step: 5 })
  bandit.addBinding(banditTuning, "daggerRange", {
    min: 32,
    max: 800,
    step: 8,
  })
  addCopyButton(bandit, banditTuning)

  const skeleton = pane.addFolder({ title: "skeletonTuning", expanded: false })
  skeleton.addBinding(skeletonTuning, "sightRangeX", {
    min: 0,
    max: 640,
    step: 8,
  })
  skeleton.addBinding(skeletonTuning, "sightRangeY", {
    min: 0,
    max: 64,
    step: 1,
  })
  skeleton.addBinding(skeletonTuning, "walkSpeed", {
    min: 0,
    max: 300,
    step: 5,
  })
  for (const key of ["strikeDistance", "reach"] as const) {
    skeleton.addBinding(skeletonTuning, key, { min: 16, max: 120, step: 1 })
  }
  for (const key of [
    "hitStunMs",
    "firstAttackDelayMs",
    "cooldownMinMs",
    "cooldownMaxMs",
    "windUpMs",
    "hitMs",
  ] as const) {
    skeleton.addBinding(skeletonTuning, key, { min: 0, max: 5000, step: 10 })
  }
  addCopyButton(skeleton, skeletonTuning)

  function addCopyButton(folder: FolderApi, values: object): void {
    folder.addButton({ title: "Копировать значения" }).on("click", () => {
      void navigator.clipboard.writeText(JSON.stringify(values, null, 2))
    })
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.code === "Backquote") pane.hidden = !pane.hidden
  }
  window.addEventListener("keydown", onKeyDown)
  // Пока вводят число, клавиши — не для игры: стрелки двигают курсор, а не бьют мечом
  pane.element.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement) event.stopPropagation()
  })

  return () => {
    window.removeEventListener("keydown", onKeyDown)
    pane.dispose()
  }
}
