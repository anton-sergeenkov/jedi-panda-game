import { quitToMenu, restartLevel } from "../gameBridge"
import styles from "./Menu.module.css"

/** Экран поражения: герой потерял последнее сердце */
export function GameOverMenu() {
  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        <h2 className={styles.title}>Поражение</h2>
        <button className={styles.button} onClick={restartLevel} autoFocus>
          Заново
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
