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

test("пункты меню выбирают Enter и пробел", async ({ page }) => {
  const errors = collectErrors(page)
  const playing = screen(page, "playing")

  await page.goto("/")
  await expect(page.getByRole("button", { name: "Играть" })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(playing).toBeVisible()

  for (const key of ["Enter", "Space"]) {
    await pauseWithEsc(page)
    await expect(page.getByRole("button", { name: "Продолжить" })).toBeFocused()
    await page.keyboard.press(key)
    await expect(playing).toBeVisible()
  }

  expect(errors).toEqual([])
})

test("герой рубит разбойника мечом", async ({ page }) => {
  const errors = collectErrors(page)

  await startLevel(page)

  // Герой добегает до первого разбойника, убивает его и бежит дальше. Удары идут всю дорогу:
  // на бегу, в упор и после победы
  await page.keyboard.down("KeyD")
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press("BracketRight", { delay: 30 })
    await page.waitForTimeout(120)
  }
  await page.keyboard.up("KeyD")

  await pauseWithEsc(page)
  expect(errors).toEqual([])
})

/** Ряды HUD: сердца и под ними сюрикены. Игра 640×360 растянута на страницу вдвое */
const HEARTS = { x: 0, y: 8, width: 160, height: 32 }
const SHURIKENS = { x: 0, y: 40, width: 160, height: 28 }

/** Снимок куска экрана, когда герой приземлился и картинка замерла */
async function settled(shoot: () => Promise<Buffer>): Promise<Buffer> {
  let last = await shoot()
  await expect(async () => {
    const previous = last
    last = await shoot()
    expect(last.equals(previous)).toBe(true)
  }).toPass()
  return last
}

test("присевшего героя кинжалы не задевают, а вставшего ранят", async ({
  page,
}) => {
  const errors = collectErrors(page)
  const hearts = () => page.screenshot({ clip: HEARTS })

  await startLevel(page)
  const full = await settled(hearts)

  // Вприсядку до первого разбойника и ещё пару бросков в упор: кинжалы летят над головой
  await page.keyboard.down("KeyS")
  await page.keyboard.down("KeyD")
  await page.waitForTimeout(8000)
  expect((await hearts()).equals(full)).toBe(true)

  await page.keyboard.up("KeyD")
  await page.keyboard.up("KeyS")
  await expect
    .poll(async () => (await hearts()).equals(full), { timeout: 10_000 })
    .toBe(false)

  await pauseWithEsc(page)
  expect(errors).toEqual([])
})

test("герой бросает сюрикены, в HUD их становится меньше", async ({ page }) => {
  const errors = collectErrors(page)
  const shurikens = () => page.screenshot({ clip: SHURIKENS })

  await startLevel(page)

  // Дальше картинка меняется только от броска
  const full = await settled(shurikens)

  await page.keyboard.press("BracketLeft", { delay: 50 })
  await expect.poll(async () => (await shurikens()).equals(full)).toBe(false)

  // Остальные — в разбойника. Последние нажатия — уже без сюрикенов
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("BracketLeft", { delay: 50 })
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
  await page.keyboard.down("KeyD")
  await expect(gameOver).toBeVisible({ timeout: 40_000 })
  await page.keyboard.up("KeyD")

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

/** Начать уровень у самого финиша и без противников: бежать до него через всю карту слишком долго */
async function spawnNearFinish(page: Page): Promise<void> {
  type MapObject = { name: string; type: string; x: number }
  type MapLayer = { objects?: MapObject[] }
  await page.route("**/level-01.tmj", async (route) => {
    const response = await route.fetch()
    const map = (await response.json()) as { layers: MapLayer[] }
    for (const layer of map.layers) {
      const finish = layer.objects?.find(({ type }) => type === "finish")
      const spawn = layer.objects?.find(({ name }) => name === "spawn")
      if (!finish || !spawn) continue
      spawn.x = finish.x - 60
      layer.objects = [spawn, finish]
    }
    await route.fulfill({ response, json: map })
  })
}

test("на финише — победа, играть снова, выход в меню", async ({ page }) => {
  const errors = collectErrors(page)
  const victory = screen(page, "victory")
  const again = page.getByRole("button", { name: "Играть снова" })

  await spawnNearFinish(page)
  await startLevel(page)
  await page.keyboard.down("KeyD")
  await expect(victory).toBeVisible({ timeout: 10_000 })
  await page.keyboard.up("KeyD")
  await expect(page.getByRole("heading", { name: "Победа" })).toBeVisible()

  // На экране победы Esc паузу не ставит
  await page.keyboard.press("Escape")
  await page.waitForTimeout(300)
  await expect(victory).toBeVisible()

  // Герой снова на старте, и уровень можно пройти ещё раз
  await expect(again).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(screen(page, "playing")).toBeVisible()
  await page.keyboard.down("KeyD")
  await expect(victory).toBeVisible({ timeout: 10_000 })
  await page.keyboard.up("KeyD")

  await page.getByRole("button", { name: "В главное меню" }).click()
  await expect(page.getByRole("button", { name: "Играть" })).toBeEnabled()

  expect(errors).toEqual([])
})
