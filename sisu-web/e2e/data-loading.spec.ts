import { test, expect } from './fixtures/test'
import { fixtureDataset, listedVacancies } from './fixtures/dataset'

// Report item 2: the last data chunk was never requested (fixed chunk count in the code)
test('loads every chunk listed in the manifest', async ({ app, page }) => {
  const requested: string[] = []
  page.on('request', request => {
    const match = /\/data\/([^/]+\.json)$/.exec(request.url())
    if (match) requested.push(match[1])
  })

  await app.goto()

  const chunks = fixtureDataset.chunks.map((_, i) => `vagas-${i}.json`)
  expect(requested.sort()).toEqual(['lookups.json', 'manifest.json', ...chunks].sort())
  await app.expectResultCount(listedVacancies().length)
})

test('hides vacancies without a cut-off score', async ({ app }) => {
  await app.goto()
  const all = fixtureDataset.chunks.flat()
  expect(listedVacancies().length).toBeLessThan(all.length)
  await app.expectResultCount(listedVacancies().length)
})

// Report item 7: the error screen showed English and browser messages
test.describe('error screen', () => {
  test.use({ allowedConsoleErrors: [/Failed to load resource/] })

  const { chunkCount, totalRecords } = fixtureDataset.manifest
  const cases = [
    {
      name: 'manifest unreachable',
      file: 'manifest.json',
      respond: 'abort',
      message: 'Não foi possível carregar o índice dos dados.',
    },
    {
      name: 'lookups not found',
      file: 'lookups.json',
      respond: { status: 404, body: 'not found' },
      message: 'Não foi possível carregar as listas de cursos, instituições e cidades.',
    },
    {
      name: 'last chunk unreachable',
      file: `vagas-${chunkCount - 1}.json`,
      respond: 'abort',
      message: `Não foi possível carregar as vagas (parte ${chunkCount} de ${chunkCount}).`,
    },
    {
      name: 'first chunk with invalid JSON',
      file: 'vagas-0.json',
      respond: { status: 200, body: '{oops', contentType: 'application/json' },
      message: 'Não foi possível carregar as vagas.',
    },
    {
      name: 'manifest with an invalid chunk count',
      file: 'manifest.json',
      respond: { status: 200, json: { chunkCount: 0, totalRecords } },
      message: 'O índice dos dados está inválido.',
    },
    {
      name: 'fewer records than the manifest says',
      file: 'manifest.json',
      respond: { status: 200, json: { chunkCount, totalRecords: totalRecords + 1 } },
      message: `Dados incompletos: ${totalRecords} de ${totalRecords + 1} vagas carregadas.`,
    },
  ] as const

  for (const { name, file, respond, message } of cases) {
    test(name, async ({ page }) => {
      // Registered after the dataset route, so it takes precedence for this file
      await page.route(`**/data/${file}`, route =>
        respond === 'abort' ? route.abort() : route.fulfill(respond)
      )
      await page.goto('./')

      await expect(page.getByRole('heading', { name: 'Erro ao carregar dados' })).toBeVisible()
      await expect(page.getByText(message, { exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Tentar novamente' })).toBeVisible()
    })
  }
})
