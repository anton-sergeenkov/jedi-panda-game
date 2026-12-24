import { quitToMenu, restartLevel } from "../gameBridge"
import { MenuButton, MenuWindow } from "./Menu"

/** Экран поражения: герой потерял последнее сердце */
export function GameOverMenu() {
  return (
    <MenuWindow title="Поражение">
      <MenuButton onClick={restartLevel} autoFocus>
        Заново
      </MenuButton>
      <MenuButton onClick={quitToMenu} secondary>
        В главное меню
      </MenuButton>
    </MenuWindow>
  )
}
