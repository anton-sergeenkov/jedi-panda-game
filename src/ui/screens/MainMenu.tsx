import { useEffect, useRef } from "react"
import { startLevel } from "../gameBridge"
import { MenuButton, MenuWindow } from "./Menu"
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
    <MenuWindow>
      <h1 className={styles.brand}>
        <img
          className={styles.logo}
          src={LOGO.src}
          width={LOGO.width}
          height={LOGO.height}
          alt="Jedi Panda"
        />
      </h1>
      <MenuButton ref={playRef} onClick={startLevel} disabled={!ready}>
        {ready ? "Играть" : "Загрузка…"}
      </MenuButton>
      <dl className={styles.controls}>
        <dt>
          <kbd>A</kbd>
          <kbd>D</kbd>
        </dt>
        <dd>бег</dd>
        <dt>
          <kbd>W</kbd>
        </dt>
        <dd>прыжок</dd>
        <dt>
          <kbd>S</kbd>
        </dt>
        <dd>присесть</dd>
        <dt>
          <kbd>→</kbd>
        </dt>
        <dd>меч</dd>
        <dt>
          <kbd>←</kbd>
        </dt>
        <dd>сюрикен</dd>
        <dt>
          <kbd>Esc</kbd>
        </dt>
        <dd>пауза</dd>
      </dl>
    </MenuWindow>
  )
}
