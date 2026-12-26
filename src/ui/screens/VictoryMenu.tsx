import { quitToMenu, restartLevel } from "../gameBridge"
import { MenuButton, MenuWindow } from "./Menu"
import styles from "./Menu.module.css"

/** Экран победы: герой дошёл до финиша уровня */
export function VictoryMenu() {
  return (
    <MenuWindow title="Победа">
      <p className={styles.message}>Уровень пройден</p>
      <MenuButton onClick={restartLevel} autoFocus>
        Играть снова
      </MenuButton>
      <MenuButton onClick={quitToMenu} secondary>
        В главное меню
      </MenuButton>
    </MenuWindow>
  )
}
