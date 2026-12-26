import { useEffect, type CSSProperties } from "react"
import { useGameStore } from "../store/gameStore"
import styles from "./App.module.css"
import { PhaserGame } from "./PhaserGame"
import { GameOverMenu } from "./screens/GameOverMenu"
import { MainMenu } from "./screens/MainMenu"
import { PauseMenu } from "./screens/PauseMenu"
import { VictoryMenu } from "./screens/VictoryMenu"
import { useMenuPixel } from "./useMenuPixel"

export function App() {
  const screen = useGameStore((state) => state.screen)
  const pixel = useMenuPixel()

  // Шрифт заголовков нужен только на паузе и в конце уровня. Без загрузки заранее
  // заголовок первой паузы появился бы с опозданием
  useEffect(() => void document.fonts.load('1em "Panda Heading"'), [])

  return (
    <div
      className={styles.app}
      data-screen={screen}
      style={{ "--px": `${pixel}px` } as CSSProperties}
    >
      <PhaserGame />
      {(screen === "loading" || screen === "menu") && (
        <MainMenu ready={screen === "menu"} />
      )}
      {screen === "paused" && <PauseMenu />}
      {screen === "gameOver" && <GameOverMenu />}
      {screen === "victory" && <VictoryMenu />}
    </div>
  )
}
