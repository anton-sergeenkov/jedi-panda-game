import { useEffect, useRef } from "react"
import { startGame } from "../game/startGame"
import styles from "./App.module.css"
import { listenToGame } from "./gameBridge"

/** Контейнер canvas. Игра создаётся один раз и уничтожается вместе с компонентом */
export function PhaserGame() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const stopListening = listenToGame()
    const stopGame = startGame(container)
    return () => {
      stopListening()
      stopGame()
    }
  }, [])

  return <div ref={containerRef} className={styles.game} />
}
