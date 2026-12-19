import { test, expect } from './fixtures/test'
import { STORAGE_SAVE_ENABLED, STORAGE_SCORES } from './support/sisu-app'

// Report item 4: switching "Salvar notas no navegador" off was forgotten after
// a reload, and the hidden panel kept saving the scores in the meantime.

test('saves the scores while the switch is on (the default)', async ({ app }) => {
  await app.goto()
  await expect(app.saveSwitch).toBeChecked()

  await app.typeScore('linguagens', '555')
  await expect.poll(() => app.savedScores()).toMatchObject({ linguagens: 555 })
})

test('switching off forgets the scores and stops saving, also after a reload', async ({ app }) => {
  await app.goto()
  await app.typeScore('linguagens', '555')
  await expect.poll(() => app.savedScores()).toMatchObject({ linguagens: 555 })

  await app.activate(app.saveSwitch)
  await expect(app.saveSwitch).not.toBeChecked()
  expect(await app.storage()).toEqual({ [STORAGE_SAVE_ENABLED]: 'false' })

  await app.typeScore('linguagens', '600')
  expect(await app.storage()).not.toHaveProperty(STORAGE_SCORES)

  await app.reload()
  await expect(app.saveSwitch).not.toBeChecked()
  await expect(app.scoreField('linguagens')).toHaveValue('')

  await app.typeScore('linguagens', '610')
  expect(await app.storage()).not.toHaveProperty(STORAGE_SCORES)
})

test('switching back on saves the current scores', async ({ app }) => {
  await app.seedStorage({ [STORAGE_SAVE_ENABLED]: 'false' })
  await app.goto()
  await app.typeScore('linguagens', '610')

  await app.activate(app.saveSwitch)
  await expect(app.saveSwitch).toBeChecked()
  await expect.poll(() => app.storage()).toMatchObject({ [STORAGE_SAVE_ENABLED]: 'true' })
  await expect.poll(() => app.savedScores()).toMatchObject({ linguagens: 610 })
})

test('saved scores come back after a reload', async ({ app }) => {
  await app.goto()
  await app.typeScore('linguagens', '610')
  await expect.poll(() => app.savedScores()).toMatchObject({ linguagens: 610 })

  await app.reload()
  await expect(app.saveSwitch).toBeChecked()
  await expect(app.scoreField('linguagens')).toHaveValue('610')
})

test('clearing every field removes the saved scores', async ({ app }) => {
  await app.goto()
  await app.typeScore('linguagens', '610')
  await expect.poll(() => app.savedScores()).not.toBeNull()

  await app.scoreField('linguagens').clear()
  await expect.poll(() => app.savedScores()).toBeNull()

  await app.reload()
  await expect(app.scoreField('linguagens')).toHaveValue('')
})

test('corrupted saved scores are ignored', async ({ app }) => {
  await app.seedStorage({ [STORAGE_SCORES]: '{"linguagens":"x","redacao":700' })
  await app.goto()
  expect(await app.scoreValues()).toEqual(['', '', '', '', ''])
})

test('saved scores that are not numbers from 0 to 1000 are dropped, the others kept', async ({ app }) => {
  await app.seedStorage({ [STORAGE_SCORES]: '{"linguagens":"x","redacao":700,"matematica":5000}' })
  await app.goto()
  // Panel order: Linguagens, Humanas, Natureza, Matemática, Redação
  expect(await app.scoreValues()).toEqual(['', '', '', '', '700'])
})
