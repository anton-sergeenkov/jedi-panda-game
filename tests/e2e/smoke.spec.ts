import { expect, test } from "@playwright/test"

test("игра загружается, уровень стартует, пауза работает", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text())
  })

  const play = page.getByRole("button", { name: "Играть" })
  const resume = page.getByRole("button", { name: "Продолжить" })
  const playing = page.locator('[data-screen="playing"]')

  // Игра обрабатывает клавиши в своём кадре — повторяем Esc, пока не появится пауза
  const pauseWithEsc = () =>
    expect(async () => {
      await page.keyboard.press("Escape")
      await expect(resume).toBeVisible({ timeout: 1000 })
    }).toPass()

  await page.goto("/")
  await expect(play).toBeEnabled()
  await play.click()
  await expect(playing).toBeVisible()
  await expect(page.locator("canvas")).toBeVisible()

  await pauseWithEsc()
  await resume.click()
  await expect(playing).toBeVisible()

  // Esc в меню паузы снимает паузу, и то же нажатие не ставит игру на паузу снова
  await pauseWithEsc()
  await page.keyboard.press("Escape")
  await expect(playing).toBeVisible()
  await page.waitForTimeout(300)
  await expect(playing).toBeVisible()

  await pauseWithEsc()
  await page.getByRole("button", { name: "В главное меню" }).click()
  await expect(play).toBeEnabled()

  expect(errors).toEqual([])
})
