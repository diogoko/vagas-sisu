import type { DataManifest, Lookups, Vacancy } from '../../src/types'

/**
 * A small, fixed dataset served in place of public/data (see serveDataset in
 * test.ts). Tests then do not depend on the size or content of the real SISU
 * files, run fast and can name the vacancies they expect.
 *
 * Shape of the data:
 * - 16 offerings (institution + course + campus), each with 4 competition
 *   types: Ampla (AC), Cotas (LB_PPI), Cotas (LI_PCD) and Reserva (V1).
 * - The LI_PCD record of every even offering has no cut-off (nc = 0): the app
 *   hides vacancies without a cut-off, so those are never shown.
 * - Offerings with `minRedacao` 700 make a candidate with a lower essay score
 *   ineligible, whatever the margin (some of them have a low cut-off).
 * - FMP offers a single vacancy per record ("1 vaga"); the others offer more.
 * - No vacancy is in Acre (AC), to show the empty state.
 * - Split in 3 chunks, so a missing chunk changes the result count.
 */

const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ')

const INSTITUICOES = [
  ['UFSCAR', 'UNIVERSIDADE FEDERAL DE SÃO CARLOS'],
  ['UNIFESP', 'UNIVERSIDADE FEDERAL DE SÃO PAULO'],
  ['UFMG', 'UNIVERSIDADE FEDERAL DE MINAS GERAIS'],
  ['UFMT', 'UNIVERSIDADE FEDERAL DE MATO GROSSO'],
  ['FMP', 'FACULDADE MUNICIPAL DE PALHOÇA'],
] as const

const MUNICIPIOS = [
  ['São Carlos', 'SP'],
  ['São Paulo', 'SP'],
  ['Belo Horizonte', 'MG'],
  ['Cuiabá', 'MT'],
  ['Palhoça', 'SC'],
] as const

const CURSOS = [
  'MATEMÁTICA',
  'DIREITO',
  'FÍSICA',
  'MEDICINA',
  'LETRAS - PORTUGUÊS',
  'CIÊNCIA DA COMPUTAÇÃO',
] as const

type Inst = (typeof INSTITUICOES)[number][0]
type Mun = (typeof MUNICIPIOS)[number][0]
type Curso = (typeof CURSOS)[number]

interface Offering {
  inst: Inst
  mun: Mun
  curso: Curso
  grau: 'B' | 'L' | 'T'
  turno: 'M' | 'V' | 'N' | 'I'
  /** Weights: [redacao, linguagens, matematica, humanas, natureza] */
  pesos: number[]
  minRedacao: number
  /** Cut-off of the AC record; the other competition types are lower */
  nc: number
  vagas: number
}

const OFFERINGS: Offering[] = [
  { inst: 'UFSCAR', mun: 'São Carlos', curso: 'MATEMÁTICA', grau: 'L', turno: 'N', pesos: [1, 1, 3, 1, 2], minRedacao: 0, nc: 640, vagas: 30 },
  { inst: 'UFSCAR', mun: 'São Carlos', curso: 'FÍSICA', grau: 'B', turno: 'I', pesos: [1, 1, 3, 1, 3], minRedacao: 0, nc: 655, vagas: 20 },
  { inst: 'UFSCAR', mun: 'São Carlos', curso: 'CIÊNCIA DA COMPUTAÇÃO', grau: 'B', turno: 'I', pesos: [1, 1, 4, 1, 2], minRedacao: 0, nc: 735, vagas: 40 },
  { inst: 'UFSCAR', mun: 'São Carlos', curso: 'LETRAS - PORTUGUÊS', grau: 'L', turno: 'N', pesos: [2, 3, 1, 2, 1], minRedacao: 0, nc: 610, vagas: 25 },
  { inst: 'UNIFESP', mun: 'São Paulo', curso: 'MEDICINA', grau: 'B', turno: 'I', pesos: [1, 1, 2, 1, 3], minRedacao: 700, nc: 790, vagas: 12 },
  { inst: 'UNIFESP', mun: 'São Paulo', curso: 'DIREITO', grau: 'B', turno: 'M', pesos: [2, 2, 1, 2, 1], minRedacao: 0, nc: 720, vagas: 15 },
  { inst: 'UNIFESP', mun: 'São Paulo', curso: 'LETRAS - PORTUGUÊS', grau: 'L', turno: 'V', pesos: [2, 3, 1, 2, 1], minRedacao: 700, nc: 560, vagas: 18 },
  { inst: 'UNIFESP', mun: 'São Paulo', curso: 'MATEMÁTICA', grau: 'L', turno: 'N', pesos: [1, 1, 3, 1, 2], minRedacao: 700, nc: 590, vagas: 22 },
  { inst: 'UFMG', mun: 'Belo Horizonte', curso: 'DIREITO', grau: 'B', turno: 'M', pesos: [2, 2, 1, 2, 1], minRedacao: 0, nc: 745, vagas: 50 },
  { inst: 'UFMG', mun: 'Belo Horizonte', curso: 'MEDICINA', grau: 'B', turno: 'I', pesos: [1, 1, 2, 1, 3], minRedacao: 0, nc: 805, vagas: 32 },
  { inst: 'UFMG', mun: 'Belo Horizonte', curso: 'FÍSICA', grau: 'L', turno: 'N', pesos: [1, 1, 3, 1, 3], minRedacao: 0, nc: 600, vagas: 20 },
  { inst: 'UFMT', mun: 'Cuiabá', curso: 'DIREITO', grau: 'B', turno: 'N', pesos: [2, 2, 1, 2, 1], minRedacao: 0, nc: 680, vagas: 40 },
  { inst: 'UFMT', mun: 'Cuiabá', curso: 'MATEMÁTICA', grau: 'L', turno: 'V', pesos: [1, 1, 3, 1, 2], minRedacao: 0, nc: 575, vagas: 30 },
  { inst: 'UFMT', mun: 'Cuiabá', curso: 'CIÊNCIA DA COMPUTAÇÃO', grau: 'T', turno: 'N', pesos: [1, 1, 4, 1, 2], minRedacao: 0, nc: 630, vagas: 30 },
  { inst: 'FMP', mun: 'Palhoça', curso: 'DIREITO', grau: 'B', turno: 'N', pesos: [1, 1, 1, 1, 1], minRedacao: 0, nc: 620, vagas: 1 },
  { inst: 'FMP', mun: 'Palhoça', curso: 'MEDICINA', grau: 'B', turno: 'I', pesos: [1, 1, 1, 1, 1], minRedacao: 0, nc: 760, vagas: 1 },
]

const TIPOS = [
  { m: 'A', tc: 'AC', ncDelta: 0 },
  { m: 'L', tc: 'LB_PPI', ncDelta: -40 },
  { m: 'L', tc: 'LI_PCD', ncDelta: -70 },
  { m: 'V', tc: 'V1', ncDelta: -25 },
] as const

const CHUNK_SIZE = 25

export interface Dataset {
  manifest: DataManifest
  lookups: Lookups
  chunks: Vacancy[][]
}

/** A vacancy with its lookups resolved, to compute what the page should show. */
export interface FixtureVacancy extends Vacancy {
  sigla: string
  instituicao: string
  curso: string
  municipio: string
  uf: string
}

function buildDataset(): Dataset {
  const lookups: Lookups = {
    instituicoes: INSTITUICOES.map(([s, n]) => ({ s, n, _s: norm(s), _n: norm(n) })),
    municipios: MUNICIPIOS.map(([m, u]) => ({ m, u, _m: norm(m) })),
    cursos: CURSOS.map(n => ({ n, _n: norm(n) })),
  }
  const index = <T>(list: readonly T[], value: T) => list.indexOf(value)

  const vagas: Vacancy[] = OFFERINGS.flatMap((o, k) =>
    TIPOS.map(tipo => {
      const noCutoff = tipo.tc === 'LI_PCD' && k % 2 === 0
      return {
        i: index(INSTITUICOES.map(x => x[0]), o.inst),
        l: index(MUNICIPIOS.map(x => x[0]), o.mun),
        c: index(CURSOS, o.curso),
        g: o.grau,
        t: o.turno,
        m: tipo.m,
        tc: tipo.tc,
        p: o.pesos,
        mn: [o.minRedacao, 0, 0, 0, 0],
        nc: noCutoff ? 0 : o.nc + tipo.ncDelta,
        v: tipo.tc === 'AC' || o.vagas === 1 ? o.vagas : Math.max(2, Math.round(o.vagas / 4)),
        n: noCutoff ? 0 : o.vagas * (3 + (k % 5)),
      }
    })
  )

  const chunks: Vacancy[][] = []
  for (let i = 0; i < vagas.length; i += CHUNK_SIZE) chunks.push(vagas.slice(i, i + CHUNK_SIZE))

  return { manifest: { chunkCount: chunks.length, totalRecords: vagas.length }, lookups, chunks }
}

export const fixtureDataset: Dataset = buildDataset()

/** Every record of the dataset, with institution, course and city resolved. */
export function allVacancies(dataset: Dataset = fixtureDataset): FixtureVacancy[] {
  const { lookups } = dataset
  return dataset.chunks.flat().map(v => ({
    ...v,
    sigla: lookups.instituicoes[v.i].s,
    instituicao: lookups.instituicoes[v.i].n,
    curso: lookups.cursos[v.c].n,
    municipio: lookups.municipios[v.l].m,
    uf: lookups.municipios[v.l].u,
  }))
}

/** The records the page lists: those with a cut-off score. */
export function listedVacancies(dataset: Dataset = fixtureDataset): FixtureVacancy[] {
  return allVacancies(dataset).filter(v => v.nc > 0)
}

/** Records the free-text search finds: course, institution or city, ignoring accents and case. */
export function matchesSearch(v: FixtureVacancy, text: string): boolean {
  const q = norm(text)
  return [v.curso, v.instituicao, v.sigla, v.municipio].some(field => norm(field).includes(q))
}
