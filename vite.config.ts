import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],

  // Относительные пути: один и тот же билд работает на GitHub Pages,
  // itch.io и в iframe игровых порталов
  base: "./",

  build: {
    // Бандл ~1.8 МБ (~485 КБ gzip), почти весь — Phaser. Для игры это нормально
    chunkSizeWarningLimit: 2000,
  },

  // Юнит-тесты — только чистая логика без Phaser и браузера
  test: {
    include: ["src/**/*.test.ts"],
  },
})
