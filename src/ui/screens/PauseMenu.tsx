import { useEffect } from "react"
import { quitToMenu, resumeLevel } from "../gameBridge"
import styles from "./Menu.module.css"

export function PauseMenu() {
  // Esc снимает с паузы так же, как ставит
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Escape" && !event.repeat) resumeLevel()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        <h2 className={styles.title}>Пауза</h2>
        <button className={styles.button} onClick={resumeLevel} autoFocus>
          Продолжить
        </button>
        <button
          className={`${styles.button} ${styles.secondary}`}
          onClick={quitToMenu}
        >
          В главное меню
        </button>
      </div>
    </div>
  )
}
