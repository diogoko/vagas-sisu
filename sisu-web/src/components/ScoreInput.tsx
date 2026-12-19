import { useState, useCallback, useId } from 'react'
import { Input } from './ui/input'
import { cn } from '../lib/utils'
import { formatScore, parseScore } from '../lib/score'

interface ScoreInputProps {
  label: string
  value: number | null
  onChange: (value: number | null) => void
  placeholder?: string
}

export function ScoreInput({ label, value, onChange, placeholder = '0-1000' }: ScoreInputProps) {
  // Two panels are on the page at once (mobile and desktop): ids must differ
  const inputId = useId()
  const errorId = useId()
  // The field keeps the text exactly as typed; the score is derived from it
  const [inputValue, setInputValue] = useState(() => formatScore(value))
  const [prevValue, setPrevValue] = useState(value)

  // The score changed from outside this field (the other ScorePanel, saved
  // scores): show it, unless the text already stands for it. An invalid
  // text stands for null, so it is kept while the score stays null.
  if (value !== prevValue) {
    setPrevValue(value)
    if (parseScore(inputValue).value !== value) {
      setInputValue(formatScore(value))
    }
  }

  const { error } = parseScore(inputValue)

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value
    setInputValue(text)
    onChange(parseScore(text).value)
  }, [onChange])

  const handleBlur = useCallback(() => {
    // Tidy a valid number ("0650." becomes "650"); never touch an invalid one
    const parsed = parseScore(inputValue)
    if (parsed.error === null) {
      setInputValue(formatScore(parsed.value))
    }
  }, [inputValue])

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <Input
          id={inputId}
          type="text"
          inputMode="decimal"
          value={inputValue}
          onChange={handleChange}
          onBlur={handleBlur}
          placeholder={placeholder}
          aria-invalid={error !== null}
          aria-describedby={error !== null ? errorId : undefined}
          className={cn(
            "h-12 text-lg pr-8",
            error !== null && "border-destructive focus-visible:ring-destructive",
            value !== null && error === null && "border-green-500 focus-visible:ring-green-500"
          )}
        />
        {value !== null && error === null && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500" aria-hidden="true">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </span>
        )}
      </div>
      {error !== null && (
        <span id={errorId} className="text-xs text-destructive">
          {error}
        </span>
      )}
    </div>
  )
}
