import type { ComponentProps, ReactNode } from "react"
import styles from "./Menu.module.css"

interface MenuWindowProps {
  title?: string
  /** Затемнить игру под окном. На паузе её затемняет сама игра (сцена Hud) */
  dim?: boolean
  children: ReactNode
}

/** Окно меню по центру экрана: ворота тории, пункты висят между столбами */
export function MenuWindow({ title, dim = true, children }: MenuWindowProps) {
  return (
    <div className={dim ? `${styles.overlay} ${styles.dim}` : styles.overlay}>
      <div className={styles.window}>
        {title && <h2 className={styles.title}>{title}</h2>}
        {children}
      </div>
    </div>
  )
}

interface MenuButtonProps extends ComponentProps<"button"> {
  secondary?: boolean
}

/**
 * Пункт меню. Выбранный отмечен световым мечом, и выбран всегда один: наведение мыши
 * переносит на пункт фокус
 */
export function MenuButton({ secondary, ...props }: MenuButtonProps) {
  return (
    <button
      type="button"
      className={
        secondary ? `${styles.button} ${styles.secondary}` : styles.button
      }
      onPointerEnter={(event) => event.currentTarget.focus()}
      {...props}
    />
  )
}
