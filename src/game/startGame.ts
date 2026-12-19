import Phaser from "phaser"
import { createGameConfig, currentZoom } from "./config"
import { bindGameFlow } from "./flow"

/** Создаёт игру внутри parent. Возвращает функцию, которая полностью её уничтожает */
export function startGame(parent: HTMLElement): () => void {
  const game = new Phaser.Game(createGameConfig(parent))
  const unbindFlow = bindGameFlow(game)

  const onResize = () => game.scale.setZoom(currentZoom())
  window.addEventListener("resize", onResize)

  // Dev-панель — только в dev-сборке: в production-бандл она не попадает
  let disposed = false
  let disposeDevPanel: (() => void) | undefined
  if (import.meta.env.DEV) {
    void import("./dev/devPanel").then(({ createDevPanel }) => {
      if (!disposed) disposeDevPanel = createDevPanel(game)
    })
  }

  return () => {
    disposed = true
    window.removeEventListener("resize", onResize)
    unbindFlow()
    disposeDevPanel?.()
    game.destroy(true)
  }
}
