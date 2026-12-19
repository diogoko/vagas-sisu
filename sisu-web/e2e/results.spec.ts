import type { Page } from '@playwright/test'
import { test, expect } from './fixtures/test'
import { listedVacancies, matchesSearch } from './fixtures/dataset'

const SCORES = { linguagens: 650, cienciasHumanas: 650, cienciasNatureza: 650, matematica: 650, redacao: 650 }

test.beforeEach(async ({ app }) => {
  await app.goto()
})

// Report item 3: cards had a fixed height in the virtual list and overlapped
test.describe('cards do not overlap', () => {
  test('without scores', async ({ app }) => {
    await app.expectNoOverlappingCards()
  })

  test('with scores, the minimum-score warning, deep scrolling and a new sort order', async ({ app }) => {
    // A low essay score adds the minimum-score warning to some cards
    await app.typeScores({ ...SCORES, redacao: 300 })
    await app.pressOutside()
    await expect(app.cards.first()).toContainText('Sua Nota')
    await app.expectNoOverlappingCards()

    await app.scrollResults(3000)
    await app.expectNoOverlappingCards()
    await app.scrollResults(1_000_000)
    await app.expectNoOverlappingCards()

    await app.selectSort('curso')
    await app.scrollResults(0)
    await app.expectNoOverlappingCards()
  })
})

// Report item 6: misleading cards
test.describe('without scores', () => {
  test('sorts by lowest cut-off, with "Melhor chance" unavailable', async ({ app }) => {
    await expect(app.sort).toHaveValue('notaCorte')
    await expect(app.sort.getByRole('option', { name: 'Melhor chance' })).toBeDisabled()
  })

  test('cards and footer name the right SISU edition', async ({ app, page }) => {
    await expect(app.cards.first()).toContainText('Nota de Corte 2026')
    await expect(app.footer).toContainText('SISU 2026')
    await expect(page.locator('body')).not.toContainText('2024')
  })
})

test.describe('sort order follows the scores', () => {
  test('goes back to "Melhor chance" once the scores are complete', async ({ app }) => {
    await app.typeScores(SCORES)
    await expect(app.sort).toHaveValue('chance')
  })

  test('"Melhor chance" falls back to the lowest cut-off while a score is missing', async ({ app }) => {
    await app.typeScores(SCORES)
    await expect(app.sort).toHaveValue('chance')

    await app.openScorePanel()
    await app.scoreField('linguagens').clear()
    await expect(app.sort).toHaveValue('notaCorte')

    await app.typeScore('linguagens', 650)
    await expect(app.sort).toHaveValue('chance')
  })

  test('an order the user picked is kept when scores change', async ({ app }) => {
    await app.typeScores(SCORES)
    await app.selectSort('concorrencia')

    await app.openScorePanel()
    await app.scoreField('redacao').clear()
    await expect(app.sort).toHaveValue('concorrencia')

    await app.typeScore('redacao', 650)
    await expect(app.sort).toHaveValue('concorrencia')
  })
})

test('ineligible vacancies are marked and listed last under "Melhor chance"', async ({ app }) => {
  // UNIFESP has vacancies that require 700 in the essay, some with a low cut-off
  const essay = 600
  const found = listedVacancies().filter(v => matchesSearch(v, 'unifesp'))
  const ineligible = found.filter(v => v.mn[0] > essay)
  expect(ineligible.length).toBeGreaterThan(0)
  expect(ineligible.length).toBeLessThan(found.length)

  await app.typeScores({ ...SCORES, redacao: essay })
  await app.search('unifesp')
  await app.expectResultCount(found.length)
  await expect(app.sort).toHaveValue('chance')

  const cards = await app.allCards()
  expect(cards).toHaveLength(found.length)

  const isIneligible = (card: { badge: string }) => card.badge.includes('INELEGÍVEL')
  const firstIneligible = cards.findIndex(isIneligible)
  expect(firstIneligible).toBe(found.length - ineligible.length)
  expect(cards.slice(firstIneligible).every(isIneligible)).toBe(true)

  for (const card of cards.slice(firstIneligible)) {
    expect(card.warning).toBe(true)
    expect(card.marginClass).toContain('text-muted-foreground')
    expect(card.marginClass).not.toMatch(/green|red/)
  }
  for (const card of cards.slice(0, firstIneligible)) {
    expect(card.warning).toBe(false)
    expect(card.marginClass).toMatch(/green|red/)
  }
  // Below the minimum even with a positive margin (these were "MUITO ALTA")
  expect(cards.slice(firstIneligible).some(card => card.margin.includes('+'))).toBe(true)

  // Each group by margin, best first
  const percent = (margin: string) =>
    Number(/\(([-+][\d.,]+)%\)/.exec(margin)![1].replace(/\./g, '').replace(',', '.'))
  for (const group of [cards.slice(0, firstIneligible), cards.slice(firstIneligible)]) {
    const margins = group.map(card => percent(card.margin))
    expect(margins).toEqual([...margins].sort((a, b) => b - a))
  }
})

// Report item 7: texts without accents and "1 vagas"
test.describe('interface texts', () => {
  const visibleTexts = (page: Page) =>
    page.evaluate(() => {
      const parts = [document.body.innerText]
      document.querySelectorAll('[placeholder]').forEach(e => parts.push(e.getAttribute('placeholder')!))
      document.querySelectorAll('[title]').forEach(e => parts.push(e.getAttribute('title')!))
      document.querySelectorAll('option').forEach(e => parts.push(e.textContent!))
      return parts.join('\n')
    })

  const UNACCENTED = /\b(Redacao|Matematica|Ciencias|Concorrencia|concorrencia|instituicao|Tecnologico|Bonus|RAZOAVEL|voce|informacoes|minimos|Nao|nao|e apenas|1 vagas|Failed)\b/

  test('are accented', async ({ app, page }) => {
    await app.openFilters()
    const text = await visibleTexts(page)

    for (const label of ['Redação', 'Matemática', 'Ciências Humanas', 'Ciências da Natureza']) {
      expect(text).toContain(label)
    }
    for (const label of ['Menor concorrência', 'Nome da instituição']) expect(text).toContain(label)
    for (const label of ['Ampla Concorrência', 'Bônus', 'Tecnológico', 'Curso, instituição ou cidade...']) {
      expect(text).toContain(label)
    }
    expect(text).toContain('Esta ferramenta é apenas informativa.')
    expect(text).toContain('informações oficiais')

    const lines = text.split('\n').filter(line => UNACCENTED.test(line))
    expect(lines).toEqual([])
  })

  test('cards with scores are accented too', async ({ app, page }) => {
    await app.typeScores({ ...SCORES, redacao: 300 })
    await app.pressOutside()
    await expect(app.cards.first()).toContainText('Sua Nota')

    const text = await visibleTexts(page)
    expect(text).toContain('Tipo de Concorrência')
    expect(text.split('\n').filter(line => UNACCENTED.test(line))).toEqual([])
  })

  test('"1 vaga" in the singular', async ({ app }) => {
    await app.search('fmp')
    await app.expectResultCount(listedVacancies().filter(v => matchesSearch(v, 'fmp')).length)
    await expect(app.cards.first()).toContainText(/\b1 vaga\b/)
    await expect(app.resultList).not.toContainText('1 vagas')
  })

  test('"N vagas" in the plural', async ({ app }) => {
    await app.search('ufscar')
    await app.expectResultCount(listedVacancies().filter(v => matchesSearch(v, 'ufscar')).length)
    await expect(app.cards.first()).toContainText(/\b([2-9]|\d{2,}) vagas\b/)
  })
})

test('mobile layout has no horizontal scrolling', async ({ app, page, isMobile }) => {
  test.skip(!isMobile, 'mobile layout only')
  await app.typeScores(SCORES)
  await app.pressOutside()
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth)
})
