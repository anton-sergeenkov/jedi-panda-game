import { useEffect, useRef } from "react"
import { startLevel } from "../gameBridge"
import styles from "./Menu.module.css"

/**
 * Логотип рисует генератор tools/art/logo.mjs, картинка 82×34.
 * Показываем ровно ×3: при целом масштабе пиксели остаются чёткими
 */
const LOGO = {
  src: `${import.meta.env.BASE_URL}assets/ui/logo.png`,
  width: 82 * 3,
  height: 34 * 3,
}

export function MainMenu({ ready }: { ready: boolean }) {
  const playRef = useRef<HTMLButtonElement>(null)

  // Фокус на «Играть», как только игра загрузилась: можно начать с Enter
  useEffect(() => {
    if (ready) playRef.current?.focus()
  }, [ready])

  return (
    <div className={styles.overlay}>
      <div className={styles.panel}>
        <h1 className={styles.brand}>
          <img
            className={styles.logo}
            src={LOGO.src}
            width={LOGO.width}
            height={LOGO.height}
            alt="Jedi Panda"
          />
        </h1>
        <button
          ref={playRef}
          className={styles.button}
          onClick={startLevel}
          disabled={!ready}
        >
          {ready ? "Играть" : "Загрузка…"}
        </button>
        <dl className={styles.controls}>
          <dt>← → / A D</dt>
          <dd>бег</dd>
          <dt>Space / Z</dt>
          <dd>прыжок</dd>
          <dt>Esc</dt>
          <dd>пауза</dd>
        </dl>
      </div>
    </div>
  )
}
