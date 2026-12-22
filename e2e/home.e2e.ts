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
