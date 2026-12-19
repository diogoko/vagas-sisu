import { test, expect } from './fixtures/test'

// Report item 5: the decimal comma was dropped, invalid text was silently
// changed, and an invalid value kept the last valid score in the calculation.

const NOT_A_NUMBER = 'Digite só números, como 650,5'
const OUT_OF_RANGE = 'Valor deve estar entre 0 e 1000'

test.beforeEach(async ({ app }) => {
  await app.goto()
})

test('accepts a decimal comma', async ({ app }) => {
  await app.typeScore('linguagens', '650,5')

  const field = app.scoreField('linguagens')
  await expect(field).toHaveValue('650,5')
  await expect(field).toHaveAttribute('aria-invalid', 'false')
  await expect.poll(() => app.savedScores()).toMatchObject({ linguagens: 650.5 })
})

test('accepts a decimal dot and shows it with a comma on leaving the field', async ({ app }) => {
  await app.typeScore('linguagens', '650.5')
  await expect.poll(() => app.savedScores()).toMatchObject({ linguagens: 650.5 })

  await app.activate(app.scoreField('cienciasHumanas'))
  await expect(app.scoreField('linguagens')).toHaveValue('650,5')
})

test('tidies a valid number on leaving the field', async ({ app }) => {
  await app.typeScore('linguagens', '0650,')
  await app.activate(app.scoreField('cienciasHumanas'))
  await expect(app.scoreField('linguagens')).toHaveValue('650')
})

for (const text of ['1e3', '-5', 'abc', '650,5,1', ',']) {
  test(`keeps "${text}" as typed, shows an error and has no score`, async ({ app }) => {
    await app.typeScore('linguagens', text)

    const field = app.scoreField('linguagens')
    await expect(field).toHaveValue(text)
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field).toHaveAccessibleDescription(NOT_A_NUMBER)
    expect((await app.savedScores())?.linguagens ?? null).toBeNull()
  })
}

test('an out-of-range score is not replaced by the last valid one', async ({ app }) => {
  // Typed key by key, the app sees 1, 12 and 120 before 1200
  await app.typeScore('linguagens', '1200')
  await app.typeScores({ cienciasHumanas: 600, cienciasNatureza: 600, matematica: 600, redacao: 600 })

  const field = app.scoreField('linguagens')
  await expect(field).toHaveAccessibleDescription(OUT_OF_RANGE)
  await expect.poll(() => app.savedScores()).toMatchObject({ linguagens: null, redacao: 600 })
  await expect(app.completeMark).toBeHidden()

  await app.activate(app.scoreField('cienciasHumanas'))
  await expect(field).toHaveValue('1200')
  await expect(field).toHaveAccessibleDescription(OUT_OF_RANGE)

  await app.typeScore('linguagens', '700')
  await expect(field).toHaveAttribute('aria-invalid', 'false')
  await expect(app.completeMark).toBeVisible()
  await expect.poll(() => app.savedScores()).toMatchObject({ linguagens: 700 })
})

test('an empty field is not an error', async ({ app }) => {
  await app.typeScore('linguagens', '650')
  await app.scoreField('linguagens').clear()

  await expect(app.scoreField('linguagens')).toHaveAttribute('aria-invalid', 'false')
  await expect.poll(async () => (await app.savedScores())?.linguagens ?? null).toBeNull()
})

test('a saved decimal score comes back with a comma after reloading', async ({ app }) => {
  await app.typeScore('linguagens', '712.3')
  await expect.poll(() => app.savedScores()).toMatchObject({ linguagens: 712.3 })

  await app.reload()
  await expect(app.scoreField('linguagens')).toHaveValue('712,3')
})

test.describe('two score panels', () => {
  test.skip(({ isMobile }) => isMobile, 'checks the hidden mobile panel from the desktop layout')

  test('the hidden panel follows the visible one, and is empty while the score is invalid', async ({ app }) => {
    await app.typeScore('linguagens', '650,5')
    await expect(app.hiddenScoreField('linguagens')).toHaveValue('650,5')

    await app.typeScore('linguagens', '1200')
    await expect(app.hiddenScoreField('linguagens')).toHaveValue('')
    await expect(app.scoreField('linguagens')).toHaveValue('1200')
  })
})
