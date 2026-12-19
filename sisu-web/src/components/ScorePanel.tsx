import { useCallback, useEffect, useId, useRef } from 'react'
import { ScoreInput } from './ScoreInput'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import type { Scores, ScoreKey } from '../types'
import { SCORE_LABELS } from '../types'

interface ScorePanelProps {
  scores: Scores
  onScoresChange: (scores: Scores) => void
  saveEnabled: boolean
  onSaveEnabledChange: (enabled: boolean) => void
  collapsed?: boolean
  onToggleCollapse?: () => void
  /**
   * Called when focus leaves the panel after the user completed the scores
   * while in it. Not called while a score is still being typed.
   */
  onAutoCollapse?: () => void
}

const SCORE_KEYS: ScoreKey[] = [
  'linguagens',
  'cienciasHumanas',
  'cienciasNatureza',
  'matematica',
  'redacao',
]

export function ScorePanel({
  scores,
  onScoresChange,
  saveEnabled,
  onSaveEnabledChange,
  collapsed = false,
  onToggleCollapse,
  onAutoCollapse,
}: ScorePanelProps) {
  // Two panels are on the page at once (mobile and desktop): ids must differ
  const saveSwitchId = useId()
  const handleScoreChange = useCallback((key: ScoreKey, value: number | null) => {
    // Typing an invalid character keeps the score null: nothing changed
    if (scores[key] === value) return
    onScoresChange({ ...scores, [key]: value })
  }, [scores, onScoresChange])

  const handleToggleSave = useCallback((e: React.MouseEvent) => {
    e.stopPropagation() // Prevent card collapse
    onSaveEnabledChange(!saveEnabled)
  }, [saveEnabled, onSaveEnabledChange])

  const filledCount = Object.values(scores).filter(v => v !== null).length
  const isComplete = filledCount === 5

  // Were the scores complete when focus entered the panel? Collapse only if
  // the user completed them now, not after editing complete scores.
  const completeOnFocusIn = useRef(true)
  // A press inside the panel (the save switch, the header) also blurs the
  // field, with no element taking the focus on touch browsers: that is not
  // leaving the panel.
  const pressedInPanel = useRef(false)

  const handlePointerDown = useCallback(() => {
    pressedInPanel.current = true
  }, [])

  // The press is over (the blur it causes, if any, comes before the click,
  // also on touch). Without this, a press that moves no focus (tapping the
  // field already being edited) would block the next real exit.
  const handlePressEnd = useCallback(() => {
    pressedInPanel.current = false
  }, [])

  // Is a mouse button down (also the compatibility mousedown of a tap)? Focus
  // moves on mousedown, before mouseup and click: collapsing right then moves
  // everything below the panel up, and the click lands on another element
  // (tapping "Filtros" right after the last score did nothing).
  const mouseIsDown = useRef(false)
  const pendingCollapse = useRef<(() => void) | null>(null)

  const cancelPendingCollapse = useCallback(() => {
    if (!pendingCollapse.current) return
    document.removeEventListener('mouseup', pendingCollapse.current, true)
    pendingCollapse.current = null
  }, [])

  useEffect(() => {
    if (!onAutoCollapse) return
    const down = () => { mouseIsDown.current = true }
    const up = () => { mouseIsDown.current = false }
    document.addEventListener('mousedown', down, true)
    document.addEventListener('mouseup', up, true)
    return () => {
      document.removeEventListener('mousedown', down, true)
      document.removeEventListener('mouseup', up, true)
      cancelPendingCollapse()
    }
  }, [onAutoCollapse, cancelPendingCollapse])

  // Collapse once the press that took the focus away is over: after mouseup
  // the browser sends the click, then the timeout runs. Leaving with the
  // keyboard collapses right away.
  const collapseAfterPress = useCallback(() => {
    if (!onAutoCollapse) return
    if (!mouseIsDown.current) {
      onAutoCollapse()
      return
    }
    cancelPendingCollapse()
    const afterMouseUp = () => {
      cancelPendingCollapse()
      setTimeout(onAutoCollapse, 0)
    }
    pendingCollapse.current = afterMouseUp
    document.addEventListener('mouseup', afterMouseUp, true)
  }, [onAutoCollapse, cancelPendingCollapse])

  const handleFocus = useCallback((e: React.FocusEvent<HTMLDivElement>) => {
    pressedInPanel.current = false
    if (e.currentTarget.contains(e.relatedTarget)) return // moving between fields
    completeOnFocusIn.current = isComplete
  }, [isComplete])

  const handleBlur = useCallback((e: React.FocusEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget)) return // moving between fields
    const pressed = pressedInPanel.current
    pressedInPanel.current = false
    if (pressed) return
    if (isComplete && !completeOnFocusIn.current) collapseAfterPress()
  }, [isComplete, collapseAfterPress])

  return (
    <Card
      onFocus={onAutoCollapse && handleFocus}
      onBlur={onAutoCollapse && handleBlur}
      onPointerDown={onAutoCollapse && handlePointerDown}
      onPointerCancel={onAutoCollapse && handlePressEnd}
      // Capture: the save switch stops the click from bubbling
      onClickCapture={onAutoCollapse && handlePressEnd}
    >
      <CardHeader
        className="cursor-pointer select-none"
        onClick={onToggleCollapse}
      >
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <span className="text-xl" aria-hidden="true">📊</span>
            Suas Notas do ENEM
            {isComplete && (
              <span className="text-green-500 text-sm font-normal">
                (Completo)
              </span>
            )}
          </CardTitle>
          {onToggleCollapse && (
            <button
              className="text-muted-foreground hover:text-foreground transition-colors"
              aria-label={collapsed ? 'Expandir' : 'Recolher'}
              aria-expanded={!collapsed}
            >
              <svg
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`transition-transform ${collapsed ? '' : 'rotate-180'}`}
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
          )}
        </div>
        {collapsed && filledCount > 0 && (
          <p className="text-sm text-muted-foreground mt-1">
            {filledCount}/5 notas preenchidas
          </p>
        )}
      </CardHeader>
      {!collapsed && (
        <CardContent>
          <div className="flex flex-col gap-3">
            {SCORE_KEYS.map(key => (
              <ScoreInput
                key={key}
                label={SCORE_LABELS[key]}
                value={scores[key]}
                onChange={(value) => handleScoreChange(key, value)}
              />
            ))}
          </div>

          {/* Save toggle */}
          <div className="flex items-center justify-between mt-4 pt-4 border-t">
            <label htmlFor={saveSwitchId} className="text-sm text-muted-foreground">
              Salvar notas no navegador
            </label>
            <button
              id={saveSwitchId}
              role="switch"
              aria-checked={saveEnabled}
              onClick={handleToggleSave}
              className={`
                relative inline-flex h-6 w-11 items-center rounded-full transition-colors
                ${saveEnabled ? 'bg-primary' : 'bg-muted'}
              `}
            >
              <span
                className={`
                  inline-block h-4 w-4 transform rounded-full bg-white transition-transform
                  ${saveEnabled ? 'translate-x-6' : 'translate-x-1'}
                `}
              />
            </button>
          </div>
        </CardContent>
      )}
    </Card>
  )
}
