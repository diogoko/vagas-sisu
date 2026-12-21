import type { Page } from '@playwright/test'
import { test, expect } from './fixtures/test'
import { SCORE_FIELDS } from './support/sisu-app'

// Report item 8: score labels not tied to their fields, duplicate ids, and a
// mobile filter sheet that Escape did not close and that let the focus out.

test.beforeEach(async ({ app }) => {
  await app.goto()
})

test('no element id is repeated', async ({ page }) => {
  const duplicates = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('[id]')].map(e => e.id)
    return ids.filter((id, i) => ids.indexOf(id) !== i)
  })
  expect(duplicates).toEqual([])
})

test('each score field is named by its label', async ({ app, page }) => {
  for (const label of Object.values(SCORE_FIELDS)) {
    // Both panels have the field; only the one on screen is exposed
    await expect(page.getByLabel(label, { exact: true })).toHaveCount(2)
    await expect(page.getByRole('textbox', { name: label, exact: true })).toHaveCount(1)
  }

  await page.locator('label').filter({ hasText: /^Matemática$/, visible: true }).click()
  await expect(app.scoreField('matematica')).toBeFocused()
})

test('an invalid score is described by its error message', async ({ app }) => {
  const field = app.scoreField('matematica')
  await app.typeScore('matematica', '1200')
  await expect(field).toHaveAttribute('aria-invalid', 'true')
  await expect(field).toHaveAccessibleDescription('Valor deve estar entre 0 e 1000')

  await app.typeScore('matematica', '700')
  await expect(field).toHaveAttribute('aria-invalid', 'false')
  await expect(field).not.toHaveAttribute('aria-describedby')
})

test('the sort menu and the search box have names', async ({ app }) => {
  await expect(app.sort).toHaveCount(1)
  await expect(app.sort).toBeVisible()

  await app.openFilters()
  await expect(app.searchBox).toHaveCount(1)
})

test('the result count is announced', async ({ app }) => {
  await expect(app.resultCount).toHaveCount(1)
  await expect(app.resultCount).toHaveText(/\d resultados?$/)
})

// The filter sheet is part of the mobile layout
test.describe('mobile filter sheet', { tag: '@mobile-only' }, () => {
  /** Where the focus is, relative to the sheet. */
  const focus = (page: Page) =>
    page.evaluate(() => {
      const el = document.activeElement
      return {
        inSheet: !!el?.closest('[role=dialog]'),
        isSheet: el?.getAttribute('role') === 'dialog',
        tag: el?.tagName,
        label: el?.getAttribute('aria-label') ?? el?.textContent?.trim() ?? '',
      }
    })

  test('the trigger says it opens a dialog and whether it is open', async ({ app }) => {
    await expect(app.filtersButton).toHaveAttribute('aria-haspopup', 'dialog')
    await expect(app.filtersButton).toHaveAttribute('aria-expanded', 'false')
    await app.openFilters()
    await expect(app.filtersButton).toHaveAttribute('aria-expanded', 'true')
  })

  test('opening moves the focus to the sheet, not to the search box', async ({ app, page }) => {
    await app.openFilters()
    await expect(app.filterSheet).toHaveAttribute('aria-modal', 'true')
    // Focusing the search box would pop the phone keyboard over the filters
    expect(await focus(page)).toMatchObject({ isSheet: true })
  })

  test('Escape closes the sheet and gives the focus back to "Filtros"', async ({ app, page }) => {
    await app.openFilters()
    await page.keyboard.press('Escape')
    await expect(app.filterSheet).toBeHidden()
    await expect(app.filtersButton).toBeFocused()
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('')

    // Escape with the sheet closed does nothing
    await page.keyboard.press('Escape')
    await expect(app.filterSheet).toBeHidden()
  })

  test('Escape in the search box closes the sheet and keeps the text', async ({ app, page }) => {
    await app.openFilters()
    await app.searchBox.tap()
    await app.searchBox.pressSequentially('direito')
    await page.keyboard.press('Escape')
    await expect(app.filterSheet).toBeHidden()

    await app.openFilters()
    await expect(app.searchBox).toHaveValue('direito')
  })

  test('Tab and Shift+Tab keep the focus inside the sheet', async ({ app, page }) => {
    await app.openFilters()

    await page.keyboard.press('Shift+Tab')
    expect(await focus(page)).toMatchObject({ inSheet: true, label: 'Fechar' })
    await page.keyboard.press('Tab')
    expect(await focus(page)).toMatchObject({ inSheet: true, tag: 'INPUT' })
    await expect(app.searchBox).toBeFocused()

    // More presses than there are controls in the sheet, both ways
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab')
      expect((await focus(page)).inSheet, `Tab #${i + 1}`).toBe(true)
    }
    for (let i = 0; i < 20; i++) {
      await page.keyboard.press('Shift+Tab')
      expect((await focus(page)).inSheet, `Shift+Tab #${i + 1}`).toBe(true)
    }
  })

  test('toggling a filter with the keyboard keeps the focus on it', async ({ app, page }) => {
    await app.openFilters()
    const sp = app.filter('SP')
    await sp.focus()
    await page.keyboard.press('Space')
    await expect(sp).toBeChecked()
    await expect(sp).toBeFocused()
    await expect(app.filtersButton).toContainText('1')
  })

  test('tapping outside or on the X closes the sheet and gives the focus back', async ({ app, page }) => {
    await app.openFilters()
    // The backdrop above the sheet
    await page.mouse.click(195, 40)
    await expect(app.filterSheet).toBeHidden()
    await expect(app.filtersButton).toBeFocused()

    await app.openFilters()
    await app.filterSheet.getByRole('button', { name: 'Fechar' }).tap()
    await expect(app.filterSheet).toBeHidden()
    await expect(app.filtersButton).toBeFocused()
  })
})

// The score panel can only be closed in the mobile layout
test('the score panel toggle says whether the panel is open', { tag: '@mobile-only' }, async ({ app }) => {
  await expect(app.scorePanelToggle).toHaveAttribute('aria-expanded', 'true')
  await app.activate(app.scorePanelToggle)
  await expect(app.scorePanelToggle).toHaveAttribute('aria-expanded', 'false')
})
