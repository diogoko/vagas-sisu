import { expect, type Locator, type Page } from '@playwright/test'

/** Accessible names of the score fields, in the order they appear in the panel. */
export const SCORE_FIELDS = {
  linguagens: 'Linguagens',
  cienciasHumanas: 'Ciências Humanas',
  cienciasNatureza: 'Ciências da Natureza',
  matematica: 'Matemática',
  redacao: 'Redação',
} as const

export type ScoreKey = keyof typeof SCORE_FIELDS
export type ScoreValues = Partial<Record<ScoreKey, string | number>>

export const PANEL_ORDER = Object.keys(SCORE_FIELDS) as ScoreKey[]

export const STORAGE_SCORES = 'sisu-enem-scores'
export const STORAGE_SAVE_ENABLED = 'sisu-save-scores-enabled'

export interface CardInfo {
  index: number
  course: string
  /** "SIGLA - Cidade/UF" */
  place: string
  badge: string
  margin: string
  marginClass: string
  warning: boolean
  text: string
}

/**
 * The page, seen the way the user sees it. The app renders a mobile and a
 * desktop layout at once and hides one with CSS; role-based locators only
 * find elements that are not hidden, so they always reach the layout on
 * screen. Filters live in a bottom sheet on mobile and in the sidebar on
 * desktop: the filter helpers open and close the sheet when needed.
 */
export class SisuApp {
  readonly heading: Locator
  readonly resultCount: Locator
  readonly sort: Locator
  readonly resultList: Locator
  readonly cards: Locator
  readonly emptyState: Locator
  readonly saveSwitch: Locator
  readonly scorePanelHeader: Locator
  readonly scorePanelToggle: Locator
  readonly completeMark: Locator
  /** "N/5 notas preenchidas", shown in the header of the collapsed panel */
  readonly filledSummary: Locator
  readonly filtersButton: Locator
  readonly filterSheet: Locator
  readonly searchBox: Locator
  readonly footer: Locator

  readonly page: Page
  readonly isMobile: boolean

  constructor(page: Page, isMobile: boolean) {
    this.page = page
    this.isMobile = isMobile
    this.heading = page.getByRole('heading', { level: 1, name: 'Vagas SISU' })
    this.resultCount = page.getByRole('status')
    this.sort = page.getByRole('combobox', { name: 'Ordenar:' })
    this.resultList = page.locator('.virtual-list').filter({ visible: true })
    this.cards = this.resultList.locator('[data-index]')
    this.emptyState = page.getByRole('heading', { name: 'Nenhum resultado encontrado' })
    this.saveSwitch = page.getByRole('switch', { name: 'Salvar notas no navegador' })
    this.scorePanelHeader = page.getByText('Suas Notas do ENEM').filter({ visible: true })
    this.scorePanelToggle = page.getByRole('button', { name: /^(Expandir|Recolher)$/ })
    this.completeMark = page.getByText('(Completo)').filter({ visible: true })
    this.filledSummary = page.getByText(/^\d\/5 notas preenchidas$/).filter({ visible: true })
    this.filtersButton = page.getByRole('button', { name: /^Filtros/ })
    this.filterSheet = page.getByRole('dialog', { name: 'Filtros' })
    this.searchBox = page.getByRole('searchbox', { name: 'Buscar curso, instituição ou cidade' })
    this.footer = page.getByRole('contentinfo')
  }

  /** Opens the page and waits until all data is loaded and the first results are listed. */
  async goto() {
    await this.page.goto('./')
    await expect(this.heading).toBeVisible()
    await expect(this.page.getByText('Carregando mais dados...')).toBeHidden()
    await expect(this.cards.first()).toBeVisible()
  }

  async reload() {
    await this.page.reload()
    await expect(this.heading).toBeVisible()
    await expect(this.cards.first()).toBeVisible()
  }

  /** Taps on mobile (touch events, as a phone does) and clicks on desktop. */
  async activate(target: Locator) {
    if (this.isMobile) await target.tap()
    else await target.click()
  }

  /** Taps or clicks a neutral spot outside the score panel. */
  async pressOutside() {
    await this.activate(this.heading)
  }

  // --- Scores

  scoreField(key: ScoreKey): Locator {
    return this.page.getByRole('textbox', { name: SCORE_FIELDS[key], exact: true })
  }

  /** The same field in the layout that is not on screen (it is kept in sync). */
  hiddenScoreField(key: ScoreKey): Locator {
    return this.page.getByLabel(SCORE_FIELDS[key], { exact: true }).filter({ visible: false })
  }

  async openScorePanel() {
    if (await this.scoreField('linguagens').isVisible()) return
    await this.activate(this.scorePanelToggle)
    await expect(this.scoreField('linguagens')).toBeVisible()
  }

  /** Types a score key by key, as a person does (fill() would hide bugs that happen per key). */
  async typeScore(key: ScoreKey, text: string | number) {
    await this.openScorePanel()
    const field = this.scoreField(key)
    await this.activate(field)
    await field.clear()
    await field.pressSequentially(String(text))
  }

  /** Types the given scores in panel order. */
  async typeScores(values: ScoreValues) {
    for (const key of PANEL_ORDER) {
      if (values[key] !== undefined) await this.typeScore(key, values[key])
    }
  }

  async scoreValues(): Promise<string[]> {
    return Promise.all(PANEL_ORDER.map(key => this.scoreField(key).inputValue()))
  }

  async expectScorePanelOpen() {
    await expect(this.scoreField('linguagens')).toBeVisible()
  }

  async expectScorePanelCollapsed() {
    await expect(this.scoreField('linguagens')).toBeHidden()
  }

  // --- Local storage

  async storage(): Promise<Record<string, string>> {
    return this.page.evaluate(() => ({ ...localStorage }))
  }

  async savedScores(): Promise<Record<string, number | null> | null> {
    const raw = (await this.storage())[STORAGE_SCORES]
    return raw === undefined ? null : JSON.parse(raw)
  }

  /** Puts values in localStorage before the app starts (on every load of this page). */
  async seedStorage(values: Record<string, string>) {
    await this.page.addInitScript(entries => {
      for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value)
    }, values)
  }

  // --- Filters and search

  async openFilters() {
    if (!this.isMobile || (await this.filterSheet.isVisible())) return
    await this.activate(this.filtersButton)
    await expect(this.filterSheet).toBeVisible()
  }

  async closeFilters() {
    if (!this.isMobile || !(await this.filterSheet.isVisible())) return
    await this.page.keyboard.press('Escape')
    await expect(this.filterSheet).toBeHidden()
  }

  filter(name: string): Locator {
    return this.page.getByRole('checkbox', { name, exact: true })
  }

  async setFilters(names: string[], checked = true) {
    await this.openFilters()
    for (const name of names) await this.filter(name).setChecked(checked)
    await this.closeFilters()
  }

  async search(text: string) {
    await this.openFilters()
    await this.searchBox.fill(text)
    await this.closeFilters()
  }

  async clearFilters(expectedCount: number) {
    await this.openFilters()
    await this.page.getByRole('button', { name: `Limpar filtros (${expectedCount})` }).click()
    await this.closeFilters()
  }

  // --- Results

  /** Waits for the header to show this count (retries: the list is recalculated after a debounce). */
  async expectResultCount(count: number) {
    const label = count === 1 ? 'resultado' : 'resultados'
    await expect(this.resultCount).toHaveText(`${count.toLocaleString('pt-BR')} ${label}`)
  }

  async selectSort(option: 'chance' | 'notaCorte' | 'concorrencia' | 'curso' | 'instituicao') {
    await this.sort.selectOption(option)
  }

  /** The cards currently rendered by the virtual list, in list order. */
  async renderedCards(): Promise<CardInfo[]> {
    const cards = await this.cards.evaluateAll(items =>
      items.map(item => {
        const el = item as HTMLElement
        const margin = [...el.querySelectorAll('div')].find(d => d.textContent?.startsWith('Margem:'))
        return {
          index: Number(el.dataset.index),
          course: el.querySelector('h3')?.textContent ?? '',
          place: el.querySelector('h3 + p')?.textContent ?? '',
          badge: el.querySelector('.rounded-full')?.textContent ?? '',
          margin: margin?.textContent ?? '',
          marginClass: margin?.className ?? '',
          warning: el.textContent?.includes('não atingem o mínimo') ?? false,
          text: el.textContent ?? '',
        }
      })
    )
    return cards.sort((a, b) => a.index - b.index)
  }

  /** Scrolls through the whole virtual list and returns every card, in order. */
  async allCards(): Promise<CardInfo[]> {
    const seen = new Map<number, CardInfo>()
    const scrollHeight = await this.resultList.evaluate(el => el.scrollHeight)
    for (let y = 0; y <= scrollHeight; y += 400) {
      await this.scrollResults(y)
      for (const card of await this.renderedCards()) seen.set(card.index, card)
    }
    await this.scrollResults(0)
    return [...seen.values()].sort((a, b) => a.index - b.index)
  }

  /** Scrolls the list and waits for the virtualizer to render the new range. */
  async scrollResults(top: number) {
    await this.resultList.evaluate(async (el, y) => {
      el.scrollTop = y
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
      await frame()
      await frame()
    }, top)
  }

  /**
   * Position of each rendered list item and of the card inside it: a card
   * taller than its item, or an item starting before the previous one ends,
   * means cards overlap.
   */
  async cardLayout() {
    return this.cards.evaluateAll(items => {
      const boxes = items
        .map(item => {
          const el = item as HTMLElement
          const slot = el.getBoundingClientRect()
          const card = el.firstElementChild!.getBoundingClientRect()
          return { index: Number(el.dataset.index), top: slot.top, bottom: slot.bottom, cardBottom: card.bottom }
        })
        .sort((a, b) => a.index - b.index)
      let overflowing = 0
      let overlapping = 0
      boxes.forEach((box, i) => {
        if (box.cardBottom > box.bottom + 0.5) overflowing++
        const prev = boxes[i - 1]
        if (prev && prev.index === box.index - 1 && box.top < prev.bottom - 0.5) overlapping++
      })
      return { rendered: boxes.length, overflowing, overlapping }
    })
  }

  async expectNoOverlappingCards() {
    await expect(async () => {
      const layout = await this.cardLayout()
      expect(layout.rendered).toBeGreaterThan(0)
      expect(layout).toMatchObject({ overflowing: 0, overlapping: 0 })
    }).toPass()
  }
}
