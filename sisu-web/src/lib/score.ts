export const MIN_SCORE = 0
export const MAX_SCORE = 1000

export type ScoreParseResult =
  | { value: number | null; error: null }
  | { value: null; error: string }

/**
 * Reads an ENEM score typed by the user.
 *
 * Accepts a comma or a dot as the decimal separator ("650,5" and "650.5").
 * Empty text means "no score". Anything else that is not a number from
 * 0 to 1000 is an error, and the score is null: an invalid field never
 * stands for a number.
 */
export function parseScore(text: string): ScoreParseResult {
  const trimmed = text.trim()
  if (trimmed === '') return { value: null, error: null }

  if (!/^(\d+[.,]?\d*|[.,]\d+)$/.test(trimmed)) {
    return { value: null, error: 'Digite só números, como 650,5' }
  }

  const value = Number(trimmed.replace(',', '.'))
  if (value < MIN_SCORE || value > MAX_SCORE) {
    return { value: null, error: `Valor deve estar entre ${MIN_SCORE} e ${MAX_SCORE}` }
  }

  return { value, error: null }
}

/** Shows a score the Brazilian way: 650.5 becomes "650,5". */
export function formatScore(value: number | null): string {
  if (value === null) return ''
  let text = String(value)
  // Tiny values print as "1e-7", which parseScore rejects: write them out
  if (text.includes('e')) text = value.toFixed(20).replace(/\.?0+$/, '')
  return text.replace('.', ',')
}
