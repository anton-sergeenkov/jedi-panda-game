import { useSyncExternalStore } from "react"
import { currentZoom } from "../game/config"
import { menuPixel } from "../game/logic/pixelZoom"

const onResize = (update: () => void) => {
  window.addEventListener("resize", update)
  return () => window.removeEventListener("resize", update)
}

/** Размер пикселя окон меню в CSS-пикселях. Меняется вместе с окном браузера */
export function useMenuPixel(): number {
  return useSyncExternalStore(onResize, () =>
    menuPixel(currentZoom(), window.devicePixelRatio),
  )
}
