import { test, expect } from './fixtures/test'
import { listedVacancies, matchesSearch, type FixtureVacancy } from './fixtures/dataset'

const listed = listedVacancies()
const count = (predicate: (v: FixtureVacancy) => boolean) => listed.filter(predicate).length

test.beforeEach(async ({ app }) => {
  await app.goto()
})

test('lists every vacancy with a cut-off when no filter is set', async ({ app }) => {
  await app.expectResultCount(listed.length)
})

test.describe('state filter', () => {
  test('one state', async ({ app }) => {
    await app.setFilters(['SP'])
    await app.expectResultCount(count(v => v.uf === 'SP'))
  })

  test('two states, and only those states are listed', async ({ app }) => {
    await app.setFilters(['SP', 'MG'])
    await app.expectResultCount(count(v => ['SP', 'MG'].includes(v.uf)))

    const places = (await app.allCards()).map(card => card.place)
    expect(places.length).toBeGreaterThan(0)
    for (const place of places) expect(place).toMatch(/\/(SP|MG)$/)
  })

  test('a state without vacancies shows the empty state', async ({ app }) => {
    await app.setFilters(['AC'])
    await app.expectResultCount(0)
    await expect(app.emptyState).toBeVisible()
  })
})

test('modality, degree and shift filters combine, and "Limpar filtros" removes them', async ({ app }) => {
  await app.setFilters(['Ampla Concorrência'])
  await app.expectResultCount(count(v => v.m === 'A'))

  await app.setFilters(['Licenciatura'])
  await app.expectResultCount(count(v => v.m === 'A' && v.g === 'L'))

  await app.setFilters(['Noturno'])
  await app.expectResultCount(count(v => v.m === 'A' && v.g === 'L' && v.t === 'N'))

  await app.clearFilters(3)
  await app.expectResultCount(listed.length)
})

test.describe('search', () => {
  // Course, institution (name or acronym) or city; accents, case and outer spaces ignored
  for (const text of ['matematica', 'MATEMÁTICA', 'sao carlos', 'ufscar', 'cuiabá', 'direito', '  fisica  ']) {
    test(`"${text}"`, async ({ app }) => {
      const expected = count(v => matchesSearch(v, text))
      expect(expected, 'the fixture dataset should have matches').toBeGreaterThan(0)
      await app.search(text)
      await app.expectResultCount(expected)
    })
  }

  test('without matches shows the empty state', async ({ app }) => {
    await app.search('xyzabc')
    await app.expectResultCount(0)
    await expect(app.emptyState).toBeVisible()
  })
})

test.describe('sorting', () => {
  const numberIn = (text: string, label: RegExp) =>
    Number(label.exec(text)![1].replace(/\./g, '').replace(',', '.'))
  const cutOff = (text: string) => numberIn(text, /Nota de Corte \d{4}([\d.,]+)/)
  const applicantsPerSeat = (text: string) => numberIn(text, /([\d.,]+) cand\/vaga/)

  const isSorted = <T>(values: T[], compare: (a: T, b: T) => number) =>
    values.every((value, i) => i === 0 || compare(values[i - 1], value) <= 0)

  test('"Menor nota de corte" lists the lowest cut-off first', async ({ app }) => {
    await app.selectSort('notaCorte')
    const lowest = Math.min(...listed.map(v => v.nc))
    await expect(async () => {
      const cuts = (await app.renderedCards()).map(card => cutOff(card.text))
      expect(cuts[0]).toBe(lowest)
      expect(isSorted(cuts, (a, b) => a - b)).toBe(true)
    }).toPass()
  })

  test('"Menor concorrência" lists the fewest applicants per seat first', async ({ app }) => {
    await app.selectSort('concorrencia')
    await expect(async () => {
      const ratios = (await app.renderedCards()).map(card => applicantsPerSeat(card.text))
      expect(isSorted(ratios, (a, b) => a - b)).toBe(true)
    }).toPass()
  })

  test('"Nome do curso" sorts alphabetically by course', async ({ app }) => {
    await app.selectSort('curso')
    await expect(async () => {
      const courses = (await app.renderedCards()).map(card => card.course)
      expect(isSorted(courses, (a, b) => a.localeCompare(b, 'pt-BR'))).toBe(true)
    }).toPass()
  })

  test('"Nome da instituição" sorts alphabetically by acronym', async ({ app }) => {
    await app.selectSort('instituicao')
    await expect(async () => {
      const acronyms = (await app.renderedCards()).map(card => card.place.split(' - ')[0])
      expect(isSorted(acronyms, (a, b) => a.localeCompare(b, 'pt-BR'))).toBe(true)
    }).toPass()
  })
})
