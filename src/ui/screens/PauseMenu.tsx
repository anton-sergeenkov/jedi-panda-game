import { useEffect } from "react"
import { quitToMenu, resumeLevel } from "../gameBridge"
import { MenuButton, MenuWindow } from "./Menu"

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
    <MenuWindow title="Пауза" dim={false}>
      <MenuButton onClick={resumeLevel} autoFocus>
        Продолжить
      </MenuButton>
      <MenuButton onClick={quitToMenu} secondary>
        В главное меню
      </MenuButton>
    </MenuWindow>
  )
}
