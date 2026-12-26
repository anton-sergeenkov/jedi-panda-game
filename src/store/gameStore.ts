import { create } from "zustand"

/** Какой экран интерфейса показан поверх игры */
export type Screen =
  "loading" | "menu" | "playing" | "paused" | "gameOver" | "victory"

interface GameState {
  screen: Screen
  setScreen: (screen: Screen) => void
}

export const useGameStore = create<GameState>()((set) => ({
  screen: "loading",
  setScreen: (screen) => set({ screen }),
}))
