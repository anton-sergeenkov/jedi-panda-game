import { expect, test, type Page } from "@playwright/test"

/** Ошибки страницы и консоли: в конце теста их должно быть ноль */
function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text())
  })
  return errors
}

const screen = (page: Page, name: string) =>
  page.locator(`[data-screen="${name}"]`)

/** Игра обрабатывает клавиши в своём кадре — повторяем Esc, пока не появится пауза */
const pauseWithEsc = (page: Page) =>
  expect(async () => {
    await page.keyboard.press("Escape")
    await expect(page.getByRole("button", { name: "Продолжить" })).toBeVisible({
      timeout: 1000,
    })
  }).toPass()

async function startLevel(page: Page): Promise<void> {
  await page.goto("/")
  const play = page.getByRole("button", { name: "Играть" })
  await expect(play).toBeEnabled()
  await play.click()
  await expect(screen(page, "playing")).toBeVisible()
  await expect(page.locator("canvas")).toBeVisible()
}

test("игра загружается, уровень стартует, пауза работает", async ({ page }) => {
  const errors = collectErrors(page)
  const resume = page.getByRole("button", { name: "Продолжить" })
  const playing = screen(page, "playing")

  await startLevel(page)

  await pauseWithEsc(page)
  await resume.click()
  await expect(playing).toBeVisible()

  // Esc в меню паузы снимает паузу, и то же нажатие не ставит игру на паузу снова
  await pauseWithEsc(page)
  await page.keyboard.press("Escape")
  await expect(playing).toBeVisible()
  await page.waitForTimeout(300)
  await expect(playing).toBeVisible()

  await pauseWithEsc(page)
  await page.getByRole("button", { name: "В главное меню" }).click()
  await expect(page.getByRole("button", { name: "Играть" })).toBeEnabled()

  expect(errors).toEqual([])
})

test("герой рубит разбойника мечом", async ({ page }) => {
  const errors = collectErrors(page)

  await startLevel(page)

  // Герой добегает до первого разбойника, убивает его и бежит дальше. Удары идут всю дорогу:
  // на бегу, в упор и после победы
  await page.keyboard.down("ArrowRight")
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press("KeyX", { delay: 30 })
    await page.waitForTimeout(120)
  }
  await page.keyboard.up("ArrowRight")

  await pauseWithEsc(page)
  expect(errors).toEqual([])
})

/** Ряд сюрикенов в HUD, под сердцами. Игра 640×360 растянута на страницу вдвое */
const SHURIKENS = { x: 0, y: 40, width: 160, height: 28 }

test("герой бросает сюрикены, в HUD их становится меньше", async ({ page }) => {
  const errors = collectErrors(page)
  const shurikens = () => page.screenshot({ clip: SHURIKENS })

  await startLevel(page)

  // Герой приземлился, картинка замерла: дальше она меняется только от броска
  let full = await shurikens()
  await expect(async () => {
    const previous = full
    full = await shurikens()
    expect(full.equals(previous)).toBe(true)
  }).toPass()

  await page.keyboard.press("KeyC", { delay: 50 })
  await expect.poll(async () => (await shurikens()).equals(full)).toBe(false)

  // Остальные — в разбойника. Последние нажатия — уже без сюрикенов
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("KeyC", { delay: 50 })
    await page.waitForTimeout(250)
  }

  await pauseWithEsc(page)
  expect(errors).toEqual([])
})

test("разбойник побеждает героя: поражение, заново, выход в меню", async ({
  page,
}) => {
  test.setTimeout(60_000)
  const errors = collectErrors(page)
  const gameOver = screen(page, "gameOver")

  await startLevel(page)

  // Первый разбойник стоит на прямой дороге от старта. Если просто бежать вправо, герой
  // упирается в него (сквозь разбойника не пройти) и получает кинжалы в упор,
  // пока не кончится здоровье
  await page.keyboard.down("ArrowRight")
  await expect(gameOver).toBeVisible({ timeout: 40_000 })
  await page.keyboard.up("ArrowRight")

  // На экране поражения Esc паузу не ставит
  await page.keyboard.press("Escape")
  await page.waitForTimeout(300)
  await expect(gameOver).toBeVisible()

  await page.getByRole("button", { name: "Заново" }).click()
  await expect(screen(page, "playing")).toBeVisible()

  await pauseWithEsc(page)
  await page.getByRole("button", { name: "В главное меню" }).click()
  await expect(page.getByRole("button", { name: "Играть" })).toBeEnabled()

  expect(errors).toEqual([])
})
