import fs from 'node:fs'
import path from 'node:path'
import { test } from './fixtures/test'
import { listedVacancies, matchesSearch, type Dataset, type FixtureVacancy } from './fixtures/dataset'

/**
 * Smoke test over the real files in public/data, which the other specs
 * replace with a fixture dataset. Report item 1 was a data bug (a failed
 * join hid 97% of the vacancies) that no test with made-up data would catch.
 * The counts on screen are compared with a calculation of their own over the
 * same files.
 *
 * Run only these with `npm run test:e2e -- --grep @real-data`.
 */

const DATA_DIR = path.resolve(import.meta.dirname, '../public/data')
const readJson = (file: string) => JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'))

function readRealDataset(): Dataset {
  const manifest = readJson('manifest.json')
  const chunks = Array.from({ length: manifest.chunkCount }, (_, i) => readJson(`vagas-${i}.json`))
  return { manifest, lookups: readJson('lookups.json'), chunks }
}

test.describe('real data @real-data', () => {
  test.use({ dataset: null })
  test.skip(({ isMobile }) => isMobile, 'same data on both layouts: desktop is enough')

  test('the counts on screen match the data files', async ({ app }) => {
    test.slow() // about 15 MB of JSON
    const listed = listedVacancies(readRealDataset())
    const count = (predicate: (v: FixtureVacancy) => boolean) => listed.filter(predicate).length

    await app.goto()
    await app.expectResultCount(listed.length)

    await app.setFilters(['SP'])
    await app.expectResultCount(count(v => v.uf === 'SP'))

    await app.setFilters(['MG'])
    await app.expectResultCount(count(v => ['SP', 'MG'].includes(v.uf)))
    await app.setFilters(['SP', 'MG'], false)

    await app.setFilters(['Ampla Concorrência', 'Licenciatura', 'Noturno'])
    await app.expectResultCount(count(v => v.m === 'A' && v.g === 'L' && v.t === 'N'))
    await app.clearFilters(3)

    for (const text of ['matemática', 'sao carlos', 'ufscar']) {
      await app.search(text)
      await app.expectResultCount(count(v => matchesSearch(v, text)))
    }
  })
})
