import { expect, test, type Page } from '@playwright/test'

const card = (page: Page, name: string) => page.locator('.card').filter({ has: page.getByRole('heading', { name, exact: true }) })

test.beforeEach(async ({ page }) => { await page.goto('/e2e/home.html') })

test.describe('on a wide window', () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false })

  test('a recipe without a photo shows the first lines of its card', async ({ page }) => {
    await expect(card(page, 'Chicken and leek pie').locator('.written')).toHaveText(['2 chicken legs', '3 leeks', '40 g butter', '40 g flour'])
    await expect(card(page, 'Soup with a lost photo').locator('.written')).toHaveCount(4)
    await expect(card(page, 'Waterzooi').locator('.letter')).toBeVisible()
  })

  test('a recipe with a photo shows the photo', async ({ page }) => {
    await expect(card(page, 'Soup with a photo').getByRole('img', { name: 'Soup with a photo' })).toBeVisible()
    await expect(card(page, 'Soup with a photo').locator('.index')).toHaveCount(0)
  })

  test('a long ingredient stays on its line, inside the card', async ({ page }) => {
    const line = card(page, 'Long lines').locator('.written')
    const paper = card(page, 'Long lines').locator('.paper')
    expect(await line.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    expect(await line.evaluate((el) => (el as HTMLElement).offsetWidth)).toBeLessThanOrEqual(await paper.evaluate((el) => (el as HTMLElement).offsetWidth))
  })
})

test('on a phone the card is small and shows the letter, and the row says its name once', async ({ page }) => {
  const pie = page.getByRole('button', { name: /^Chicken and leek pie/ })
  await expect(pie.locator('.letter')).toBeVisible()
  await expect(pie.locator('.letter')).toHaveText('C')
  await expect(pie.locator('.written').first()).toBeHidden()
  await expect(page.getByRole('button', { name: /Chicken and leek pie.*Chicken and leek pie/ })).toHaveCount(0)
  await pie.tap()
  await expect(page).toHaveURL(/#\/recipe\/0$/)
})

const notice = (page: Page) => page.locator('.shared')
const next = (page: Page) => page.evaluate(() => dispatchEvent(new Event('next')))

for (const [screen, use] of [
  ['a phone', {}],
  ['a wide window', { viewport: { width: 1280, height: 800 }, isMobile: false }],
] as const) {
  test.describe(`recipes from before, on ${screen}`, () => {
    test.use(use)

    test('nothing is asked once the shared recipes are all there are', async ({ page }) => {
      await expect(card(page, 'Waterzooi')).toBeVisible()
      await expect(notice(page)).toHaveCount(0)
    })

    test('it asks for the shared kind, and nobody adds a recipe before that', async ({ page }) => {
      await page.goto('/e2e/home.html?access=ask&movable=3')
      await expect(notice(page).getByRole('heading')).toHaveText('Allow Cookbook to save recipes the new way')
      await expect(card(page, 'Waterzooi')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Add a recipe' })).toHaveCount(0)
      await notice(page).getByRole('button', { name: 'Continue' }).click()
      await expect(notice(page).getByRole('alert')).toContainText('Try again when you’re online')
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    })

    test('it moves the recipes, says when it stopped, and goes on', async ({ page }) => {
      await page.goto('/e2e/home.html?movable=3')
      await notice(page).getByRole('button', { name: 'Move 3 recipes' }).click()
      await expect(notice(page)).toHaveText('Moving your recipes: 0 of 3. Keep this page open.')
      await next(page)
      await expect(notice(page).getByRole('alert')).toContainText('2 recipes still to move. Nothing is lost.')
      await notice(page).getByRole('button', { name: 'Try again' }).click()
      await next(page)
      await expect(notice(page)).toHaveCount(0)
    })

    test('it can wait', async ({ page }) => {
      await page.goto('/e2e/home.html?movable=1&staying=2')
      await expect(notice(page)).toContainText('has to be shared again')
      await expect(notice(page)).toContainText('2 recipes stay as they are')
      await expect(notice(page).getByRole('heading')).toHaveText('Move 1 recipe to the shared kind')
      await notice(page).getByRole('button', { name: 'Not now' }).click()
      await expect(notice(page)).toHaveCount(0)
    })
  })
}
