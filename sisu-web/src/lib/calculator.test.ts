import { describe, expect, it } from 'vitest'
import {
  calcularNotaPonderada,
  getChanceLevel,
  matchesFilters,
  processVacancies,
  verificarMinimos,
} from './calculator'
import type { Filters, Lookups, Scores, Vacancy } from '../types'

const lookups: Lookups = {
  instituicoes: [
    { s: 'UFSCAR', n: 'UNIVERSIDADE FEDERAL DE SÃO CARLOS', _s: 'ufscar', _n: 'universidade federal de sao carlos' },
    { s: 'UFMT', n: 'UNIVERSIDADE FEDERAL DE MATO GROSSO', _s: 'ufmt', _n: 'universidade federal de mato grosso' },
  ],
  cursos: [
    { n: 'MATEMÁTICA', _n: 'matematica' },
    { n: 'DIREITO', _n: 'direito' },
  ],
  municipios: [
    { m: 'São Carlos', u: 'SP', _m: 'sao carlos' },
    { m: 'Cuiabá', u: 'MT', _m: 'cuiaba' },
  ],
}

const vacancy = (overrides: Partial<Vacancy> = {}): Vacancy => ({
  i: 0, l: 0, c: 0, g: 'B', t: 'I', m: 'A', tc: 'AC',
  p: [1, 1, 1, 1, 1], mn: [0, 0, 0, 0, 0], nc: 600, v: 10, n: 50,
  ...overrides,
})

const noFilters: Filters = {
  ufs: [], cursos: [], instituicoes: [], modalidades: [], graus: [], turnos: [],
  tiposConcorrencia: [], searchText: '',
}

const scores = (overrides: Partial<Scores> = {}): Scores => ({
  redacao: 700, linguagens: 600, matematica: 600, cienciasHumanas: 600, cienciasNatureza: 600,
  ...overrides,
})

describe('calcularNotaPonderada', () => {
  it('weights each score (order: redação, linguagens, matemática, humanas, natureza)', () => {
    expect(calcularNotaPonderada(scores(), [1, 1, 1, 1, 1])).toBe(620)
    expect(calcularNotaPonderada(scores({ matematica: 800 }), [0, 0, 3, 0, 1])).toBe(750)
  })

  it('needs every score', () => {
    expect(calcularNotaPonderada(scores({ redacao: null }), [1, 1, 1, 1, 1])).toBeNull()
  })

  it('is null when all weights are zero', () => {
    expect(calcularNotaPonderada(scores(), [0, 0, 0, 0, 0])).toBeNull()
  })
})

describe('verificarMinimos', () => {
  it('passes when every score reaches its minimum', () => {
    expect(verificarMinimos(scores(), [700, 600, 0, 0, 0])).toBe(true)
  })

  it('fails when one score is below its minimum', () => {
    expect(verificarMinimos(scores(), [701, 0, 0, 0, 0])).toBe(false)
  })
})

describe('getChanceLevel', () => {
  it.each([
    [15, 'muito-alta'],
    [10, 'muito-alta'],
    [5, 'alta'],
    [2, 'boa'],
    [0, 'razoavel'],
    [-0.1, 'arriscada'],
  ] as const)('%d%% margin is "%s"', (margin, level) => {
    expect(getChanceLevel(margin)).toBe(level)
  })
})

describe('matchesFilters', () => {
  const sp = vacancy()
  const mt = vacancy({ i: 1, l: 1, c: 1, g: 'L', t: 'N', m: 'L', tc: 'LB_PPI' })

  it('filters by state, modality, degree, shift and competition type', () => {
    expect(matchesFilters(sp, { ...noFilters, ufs: ['SP'] }, lookups)).toBe(true)
    expect(matchesFilters(mt, { ...noFilters, ufs: ['SP'] }, lookups)).toBe(false)
    expect(matchesFilters(mt, { ...noFilters, modalidades: ['L'], graus: ['L'], turnos: ['N'] }, lookups)).toBe(true)
    expect(matchesFilters(mt, { ...noFilters, tiposConcorrencia: ['AC'] }, lookups)).toBe(false)
  })

  it.each(['MATEMÁTICA', 'matematica', 'ufscar', 'Universidade Federal de São', 'são carlos', '  sao   carlos '])(
    'searches "%s" in course, institution and city, ignoring accents, case and spaces',
    text => {
      expect(matchesFilters(sp, { ...noFilters, searchText: text }, lookups)).toBe(true)
      expect(matchesFilters(mt, { ...noFilters, searchText: text }, lookups)).toBe(false)
    },
  )
})

describe('processVacancies', () => {
  it('leaves out vacancies without a cut-off score', () => {
    const { results, totalCount, matchingCount } = processVacancies(
      [vacancy(), vacancy({ nc: 0 })], scores(), noFilters, lookups,
    )
    expect(results).toHaveLength(1)
    expect({ totalCount, matchingCount }).toEqual({ totalCount: 2, matchingCount: 1 })
  })

  it('computes score, margin and competition', () => {
    const [result] = processVacancies([vacancy({ nc: 600 })], scores(), noFilters, lookups).results
    expect(result).toMatchObject({
      notaCalculada: 620,
      margem: 20,
      atendeMinimos: true,
      chanceLevel: 'boa',
      concorrencia: 5,
      curso: lookups.cursos[0],
    })
    expect(result.margemPercent).toBeCloseTo(3.333, 3)
  })

  // Report item 6: below a minimum score the application is eliminated
  it('marks a vacancy below a minimum score as ineligible, even with a positive margin', () => {
    const [result] = processVacancies(
      [vacancy({ nc: 400, mn: [750, 0, 0, 0, 0] })], scores(), noFilters, lookups,
    ).results
    expect(result.margem).toBeGreaterThan(0)
    expect(result).toMatchObject({ atendeMinimos: false, chanceLevel: 'inelegivel' })
  })

  it('"chance" lists eligible vacancies first, each group by margin', () => {
    const list = [
      vacancy({ nc: 500, mn: [750, 0, 0, 0, 0] }), // ineligible, +24%
      vacancy({ nc: 610 }),                       // eligible, +1.6%
      vacancy({ nc: 640, mn: [750, 0, 0, 0, 0] }), // ineligible, -3.1%
      vacancy({ nc: 550 }),                       // eligible, +12.7%
    ]
    const order = processVacancies(list, scores(), noFilters, lookups, 'chance').results.map(r => r.nc)
    expect(order).toEqual([550, 610, 500, 640])
  })

  it('without every score, lists vacancies without a calculation', () => {
    const [result] = processVacancies([vacancy()], scores({ redacao: null }), noFilters, lookups).results
    expect(result).toMatchObject({ notaCalculada: 0, margem: 0, atendeMinimos: false })
  })

  it.each([
    ['notaCorte', [550, 600, 610]],
    ['concorrencia', [610, 550, 600]],
  ] as const)('sorts by "%s"', (sortBy, expected) => {
    const list = [
      vacancy({ nc: 600, v: 10, n: 90 }),
      vacancy({ nc: 550, v: 10, n: 50 }),
      vacancy({ nc: 610, v: 10, n: 10 }),
    ]
    expect(processVacancies(list, scores(), noFilters, lookups, sortBy).results.map(r => r.nc)).toEqual(expected)
  })

  it('sorts course and institution names the Portuguese way', () => {
    const list = [vacancy({ c: 1, i: 1 }), vacancy({ c: 0, i: 0 })]
    const byCourse = processVacancies(list, scores(), noFilters, lookups, 'curso').results
    expect(byCourse.map(r => r.curso.n)).toEqual(['DIREITO', 'MATEMÁTICA'])
    const byInstitution = processVacancies(list, scores(), noFilters, lookups, 'instituicao').results
    expect(byInstitution.map(r => r.instituicao.s)).toEqual(['UFMT', 'UFSCAR'])
  })
})
