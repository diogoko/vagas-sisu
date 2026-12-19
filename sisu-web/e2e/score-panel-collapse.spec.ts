import { test, expect } from './fixtures/test'
import { STORAGE_SCORES } from './support/sisu-app'

// Report item 5 (related problems): on mobile the score panel collapsed after
// the first digit of the last score; after the fix, collapsing on blur made
// the first tap after the last score land on the wrong element.

const FOUR_SCORES = { linguagens: 650, cienciasHumanas: 650, cienciasNatureza: 650, matematica: 650 }
const ALL_SCORES = { ...FOUR_SCORES, redacao: 650 }

test.describe('mobile', () => {
  test.skip(({ isMobile }) => !isMobile, 'the score panel only collapses in the mobile layout')

  test.beforeEach(async ({ app }) => {
    await app.goto()
  })

  test('stays open while the last score is typed, and keeps every digit', async ({ app }) => {
    await app.typeScores(ALL_SCORES)
    await app.expectScorePanelOpen()
    await expect.poll(() => app.savedScores()).toMatchObject({ redacao: 650 })
  })

  test('moving to another field does not collapse; tapping outside does', async ({ app }) => {
    await app.typeScores(ALL_SCORES)
    await app.activate(app.scoreField('matematica'))
    await app.expectScorePanelOpen()

    await app.pressOutside()
    await app.expectScorePanelCollapsed()
    await expect(app.filledSummary).toHaveText('5/5 notas preenchidas')
  })

  test('editing scores that were already complete does not collapse', async ({ app }) => {
    await app.typeScores(ALL_SCORES)
    await app.pressOutside()
    await app.expectScorePanelCollapsed()

    await app.activate(app.scorePanelHeader)
    await app.expectScorePanelOpen()
    await app.typeScore('cienciasNatureza', '610')
    await app.pressOutside()
    await app.expectScorePanelOpen()
    await expect.poll(() => app.savedScores()).toMatchObject({ cienciasNatureza: 610 })
  })

  test('tapping the header with a field focused collapses once', async ({ app }) => {
    await app.typeScores(ALL_SCORES)
    await app.activate(app.scorePanelHeader)
    await app.expectScorePanelCollapsed()
    // No second toggle from the blur that the tap caused
    await app.page.waitForTimeout(300)
    await app.expectScorePanelCollapsed()
  })

  test('tapping the save switch right after the last score does not collapse', async ({ app }) => {
    await app.typeScores(ALL_SCORES)
    await app.activate(app.saveSwitch)
    await expect(app.saveSwitch).not.toBeChecked()
    await app.expectScorePanelOpen()
  })

  test('an invalid last score does not collapse', async ({ app }) => {
    await app.typeScores({ ...FOUR_SCORES, redacao: 1200 })
    await app.activate(app.filtersButton)
    await expect(app.filterSheet).toBeVisible()
    await app.closeFilters()
    await app.expectScorePanelOpen()
  })

  test('Tab to the save switch does not collapse; Tab out of the panel does', async ({ app, page }) => {
    await app.typeScores(ALL_SCORES)
    await page.keyboard.press('Tab')
    await expect(app.saveSwitch).toBeFocused()
    await app.expectScorePanelOpen()

    await page.keyboard.press('Tab')
    await app.expectScorePanelCollapsed()
  })

  for (const how of ['tap', 'click'] as const) {
    test(`the first ${how} on "Filtros" after the last score opens the filters`, async ({ app }) => {
      await app.typeScores(ALL_SCORES)
      if (how === 'tap') await app.filtersButton.tap()
      else await app.filtersButton.click()

      await expect(app.filterSheet).toBeVisible()
      await app.closeFilters()
      await app.expectScorePanelCollapsed()
    })
  }

  test('the first tap on the sort menu after the last score reaches it', async ({ app }) => {
    await app.typeScores(ALL_SCORES)
    await app.sort.tap()
    await expect(app.sort).toBeFocused()
    await app.expectScorePanelCollapsed()
  })

  test('with the mouse button held down outside, collapses only on release', async ({ app, page }) => {
    await app.typeScores(ALL_SCORES)
    const box = (await app.heading.boundingBox())!
    await page.mouse.move(box.x + 10, box.y + 10)
    await page.mouse.down()
    await page.waitForTimeout(300)
    await app.expectScorePanelOpen()

    await page.mouse.up()
    await app.expectScorePanelCollapsed()
  })
})

test.describe('mobile, with complete saved scores', () => {
  test.skip(({ isMobile }) => !isMobile, 'the score panel only collapses in the mobile layout')

  test('the page opens with the panel collapsed', async ({ app }) => {
    await app.seedStorage({ [STORAGE_SCORES]: JSON.stringify(ALL_SCORES) })
    await app.goto()
    await app.expectScorePanelCollapsed()
    await expect(app.filledSummary).toHaveText('5/5 notas preenchidas')
  })
})

test.describe('desktop', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop layout only')

  test('the score panel never collapses by itself', async ({ app }) => {
    await app.goto()
    await app.typeScores(ALL_SCORES)
    await app.pressOutside()
    await app.expectScorePanelOpen()

    await app.reload()
    await app.expectScorePanelOpen()
  })
})
