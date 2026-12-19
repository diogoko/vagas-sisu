import { describe, expect, it } from 'vitest'
import { formatScore, parseScore } from './score'

const NOT_A_NUMBER = 'Digite só números, como 650,5'
const OUT_OF_RANGE = 'Valor deve estar entre 0 e 1000'

describe('parseScore', () => {
  it.each([
    ['650,5', 650.5],
    ['650.5', 650.5],
    ['650', 650],
    ['0650,', 650],
    [',5', 0.5],
    ['0', 0],
    ['1000', 1000],
    ['  700  ', 700],
  ])('reads "%s" as %d', (text, value) => {
    expect(parseScore(text)).toEqual({ value, error: null })
  })

  it.each(['', '   '])('reads "%s" as no score, without error', text => {
    expect(parseScore(text)).toEqual({ value: null, error: null })
  })

  it.each(['1e3', '-5', 'abc', '650,5,1', ',', '..', '6 50', '+5'])('rejects "%s" as not a number', text => {
    expect(parseScore(text)).toEqual({ value: null, error: NOT_A_NUMBER })
  })

  it.each(['1200', '1000,1', '9999'])('rejects "%s" as out of range', text => {
    expect(parseScore(text)).toEqual({ value: null, error: OUT_OF_RANGE })
  })
})

describe('formatScore', () => {
  it.each([
    [null, ''],
    [650, '650'],
    [650.5, '650,5'],
    [712.3, '712,3'],
    [1e-7, '0,0000001'],
  ])('shows %s as "%s"', (value, text) => {
    expect(formatScore(value)).toBe(text)
  })

  it('writes what parseScore reads back', () => {
    for (const value of [0, 0.5, 650.5, 1000, 1e-7]) {
      expect(parseScore(formatScore(value)).value).toBe(value)
    }
  })
})
