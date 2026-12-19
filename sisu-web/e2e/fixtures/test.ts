import { test as base, expect, type Page } from '@playwright/test'
import { SisuApp } from '../support/sisu-app'
import { fixtureDataset, type Dataset } from './dataset'

/** Answers the app's requests for data/*.json with the given dataset. */
export async function serveDataset(page: Page, dataset: Dataset) {
  await page.route('**/data/*.json', route => {
    const file = new URL(route.request().url()).pathname.split('/').pop()!
    if (file === 'manifest.json') return route.fulfill({ json: dataset.manifest })
    if (file === 'lookups.json') return route.fulfill({ json: dataset.lookups })
    const chunk = /^vagas-(\d+)\.json$/.exec(file)
    if (chunk && dataset.chunks[Number(chunk[1])]) {
      return route.fulfill({ json: dataset.chunks[Number(chunk[1])] })
    }
    return route.fulfill({ status: 404, body: 'not found' })
  })
}

interface Options {
  /**
   * Data the page receives in place of public/data. Defaults to the small
   * fixture dataset; null serves the real files (see real-data.spec.ts).
   */
  dataset: Dataset | null
  /** Console errors a test expects, such as the ones a failed request logs. */
  allowedConsoleErrors: RegExp[]
}

interface Fixtures {
  app: SisuApp
  /** Page errors and console errors; any of them fails the test. */
  consoleErrors: string[]
}

export const test = base.extend<Options & Fixtures>({
  dataset: [fixtureDataset, { option: true }],
  allowedConsoleErrors: [[], { option: true }],

  page: async ({ page, dataset }, use) => {
    if (dataset) await serveDataset(page, dataset)
    await use(page)
  },

  consoleErrors: [
    async ({ page, allowedConsoleErrors }, use) => {
      const errors: string[] = []
      page.on('pageerror', error => errors.push(`pageerror: ${error.message}`))
      page.on('console', message => {
        if (message.type() !== 'error') return
        if (allowedConsoleErrors.some(pattern => pattern.test(message.text()))) return
        errors.push(`console: ${message.text()}`)
      })
      await use(errors)
      expect(errors, 'the page logged errors').toEqual([])
    },
    { auto: true },
  ],

  app: async ({ page, isMobile }, use) => {
    await use(new SisuApp(page, isMobile))
  },
})

export { expect }
