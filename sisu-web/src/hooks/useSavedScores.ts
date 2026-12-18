import { useCallback, useEffect, useState } from 'react'
import type { Scores, ScoreKey } from '../types'

const STORAGE_KEY = 'sisu-enem-scores'
const STORAGE_ENABLED_KEY = 'sisu-save-scores-enabled'

const SCORE_KEYS: ScoreKey[] = [
  'redacao',
  'linguagens',
  'matematica',
  'cienciasHumanas',
  'cienciasNatureza',
]

export const EMPTY_SCORES: Scores = {
  redacao: null,
  linguagens: null,
  matematica: null,
  cienciasHumanas: null,
  cienciasNatureza: null,
}

function readSaveEnabled(): boolean {
  try {
    // Saving is on unless the user turned it off
    return localStorage.getItem(STORAGE_ENABLED_KEY) !== 'false'
  } catch {
    return true
  }
}

function readSavedScores(): Scores | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (!saved) return null
    const parsed: unknown = JSON.parse(saved)
    if (typeof parsed !== 'object' || parsed === null) return null

    const scores: Scores = { ...EMPTY_SCORES }
    for (const key of SCORE_KEYS) {
      const value = (parsed as Record<string, unknown>)[key]
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1000) {
        scores[key] = value
      }
    }
    return scores
  } catch {
    return null
  }
}

/**
 * Scores plus the "save in the browser" preference, persisted in localStorage.
 *
 * Kept in one place (not inside ScorePanel) because the page renders a
 * ScorePanel for mobile and another for desktop at the same time: with the
 * state in each panel, the hidden one kept saving after the visible one
 * was switched off.
 */
export function useSavedScores() {
  const [saveEnabled, setSaveEnabledState] = useState(readSaveEnabled)
  const [scores, setScores] = useState<Scores>(() =>
    (saveEnabled && readSavedScores()) || EMPTY_SCORES
  )

  useEffect(() => {
    if (!saveEnabled) return
    try {
      const hasAnyScore = SCORE_KEYS.some(key => scores[key] !== null)
      if (hasAnyScore) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(scores))
      } else {
        // All fields cleared: don't bring old scores back on the next visit
        localStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      // Ignore storage errors (private mode, quota)
    }
  }, [scores, saveEnabled])

  const setSaveEnabled = useCallback((enabled: boolean) => {
    try {
      localStorage.setItem(STORAGE_ENABLED_KEY, String(enabled))
      if (!enabled) localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore storage errors (private mode, quota)
    }
    setSaveEnabledState(enabled)
  }, [])

  return { scores, setScores, saveEnabled, setSaveEnabled }
}
