import { useState, useEffect, useCallback } from 'react'
import type { Vacancy, Lookups, DataManifest } from '../types'

const DATA_BASE_URL = import.meta.env.BASE_URL + 'data/'

async function fetchJson<T>(file: string, errorMessage: string): Promise<T> {
  // no-cache: revalidate with the server, so a new deploy never mixes old and new data files
  // The message is shown to the user: network and JSON errors carry the
  // browser's own text (in English), so they get errorMessage too
  try {
    const response = await fetch(`${DATA_BASE_URL}${file}`, { cache: 'no-cache' })
    if (!response.ok) throw new Error(errorMessage)
    return await response.json()
  } catch {
    throw new Error(errorMessage)
  }
}

interface UseVacancyDataReturn {
  vacancies: Vacancy[]
  lookups: Lookups | null
  isLoading: boolean
  loadProgress: number
  error: string | null
}

export function useVacancyData(): UseVacancyDataReturn {
  const [vacancies, setVacancies] = useState<Vacancy[]>([])
  const [lookups, setLookups] = useState<Lookups | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadProgress, setLoadProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    try {
      setIsLoading(true)
      setError(null)

      // Manifest and lookups first (required for everything)
      const [manifest, lookupsData] = await Promise.all([
        fetchJson<DataManifest>('manifest.json', 'Não foi possível carregar o índice dos dados.'),
        fetchJson<Lookups>('lookups.json', 'Não foi possível carregar as listas de cursos, instituições e cidades.'),
      ])
      const { chunkCount, totalRecords } = manifest
      if (!Number.isInteger(chunkCount) || chunkCount < 1 || !Number.isInteger(totalRecords)) {
        throw new Error('O índice dos dados está inválido.')
      }
      // Progress steps: manifest+lookups, then one per chunk
      const step = 1 / (chunkCount + 1)
      setLookups(lookupsData)
      setLoadProgress(step)

      // Load first chunk immediately
      const firstChunk = await fetchJson<Vacancy[]>('vagas-0.json', 'Não foi possível carregar as vagas.')
      setVacancies(firstChunk)
      setLoadProgress(2 * step)

      // Load remaining chunks in background
      const remainingChunks: Promise<Vacancy[]>[] = []
      for (let i = 1; i < chunkCount; i++) {
        remainingChunks.push(
          fetchJson<Vacancy[]>(`vagas-${i}.json`, `Não foi possível carregar as vagas (parte ${i + 1} de ${chunkCount}).`)
            .then(data => {
              setLoadProgress(prev => prev + step)
              return data
            })
        )
      }

      // Wait for all chunks and combine
      const allChunks = await Promise.all(remainingChunks)
      const allVacancies = [firstChunk, ...allChunks].flat()
      if (allVacancies.length !== totalRecords) {
        throw new Error(`Dados incompletos: ${allVacancies.length.toLocaleString('pt-BR')} de ${totalRecords.toLocaleString('pt-BR')} vagas carregadas.`)
      }
      setVacancies(allVacancies)
      setLoadProgress(1)
      setIsLoading(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar os dados.')
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  return {
    vacancies,
    lookups,
    isLoading,
    loadProgress,
    error,
  }
}
