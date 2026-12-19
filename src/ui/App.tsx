import { useGameStore } from "../store/gameStore"
import styles from "./App.module.css"
import { PhaserGame } from "./PhaserGame"
import { MainMenu } from "./screens/MainMenu"
import { PauseMenu } from "./screens/PauseMenu"

export function App() {
  const screen = useGameStore((state) => state.screen)

  return (
    <div className={styles.app} data-screen={screen}>
      <PhaserGame />
      {(screen === "loading" || screen === "menu") && (
        <MainMenu ready={screen === "menu"} />
      )}
      {screen === "paused" && <PauseMenu />}
    </div>
  )
}
