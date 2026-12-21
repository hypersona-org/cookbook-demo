import { expect, test, type Page } from '@playwright/test'

/** Answers every question the page asks with `answer`, and counts them. */
function answers(page: Page, answer: boolean) {
  const asked: string[] = []
  page.on('dialog', (question) => { asked.push(question.message()); void (answer ? question.accept() : question.dismiss()) })
  return asked
}

test.beforeEach(async ({ page }) => {
  await page.goto('/e2e/add-recipe.html')
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('Escape asks every time, and "no" keeps the recipe', async ({ page }) => {
  const asked = answers(page, false)
  const name = page.getByLabel('Name', { exact: true })
  await name.fill('Waterzooi')
  for (let times = 1; times <= 3; times++) {
    await page.keyboard.press('Escape')
    expect(asked).toHaveLength(times)
    await expect(name).toBeVisible()
    await expect(name).toHaveValue('Waterzooi')
  }
})

test('a dialog the browser closes by itself asks too, and opens again on "no"', async ({ page }) => {
  const asked = answers(page, false)
  await page.getByLabel('Name', { exact: true }).fill('Waterzooi')
  await page.getByRole('dialog').evaluate((dialog: HTMLDialogElement) => dialog.close())
  await expect.poll(() => asked.length).toBe(1)
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Waterzooi')
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('closing the photo picker without a photo leaves the dialog open', async ({ page }) => {
  const asked = answers(page, true)
  // What a browser sends when its file picker is closed; a test cannot press Cancel in the picker itself.
  await page.locator('input[type=file]').first().evaluate((input) => input.dispatchEvent(new Event('cancel', { bubbles: true })))
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(asked).toEqual([])
})

test('Escape closes an empty dialog at once', async ({ page }) => {
  const asked = answers(page, false)
  await page.keyboard.press('Escape')
  await expect(page.getByText('Closed')).toBeVisible()
  expect(asked).toEqual([])
})
