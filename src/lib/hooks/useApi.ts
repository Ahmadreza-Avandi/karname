'use client'

import { useState, useCallback, useEffect } from 'react'
import { retryAsync } from '@/lib/retry'
import { dataCache } from '@/lib/cache'

interface UseApiOptions {
  cacheKey?: string
  cacheTtl?: number
  retryAttempts?: number
  retryDelay?: number
  onError?: (error: Error) => void
}

interface UseApiState<T> {
  data: T | null
  loading: boolean
  error: Error | null
}

export function useApi<T>(
  url: string,
  options: UseApiOptions = {}
): UseApiState<T> & { refetch: () => Promise<void> } {
  const {
    cacheKey,
    cacheTtl,
    retryAttempts = 3,
    retryDelay = 1000,
    onError,
  } = options

  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: true,
    error: null,
  })

  const fetchData = useCallback(async () => {
    try {
      setState((prev) => ({ ...prev, loading: true, error: null }))

      // Check cache first
      if (cacheKey && dataCache.has(cacheKey)) {
        const cachedData = dataCache.get<T>(cacheKey)
        setState({ data: cachedData, loading: false, error: null })
        return
      }

      // Fetch with retry
      const result = await retryAsync(
        async () => {
          const response = await fetch(url)
          if (!response.ok) {
            throw new Error(`API error: ${response.statusText}`)
          }
          return response.json()
        },
        {
          maxAttempts: retryAttempts,
          delayMs: retryDelay,
        }
      )

      // Cache the result
      if (cacheKey) {
        dataCache.set(cacheKey, result.data, cacheTtl)
      }

      setState({ data: result.data, loading: false, error: null })
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error))
      setState({ data: null, loading: false, error: err })
      onError?.(err)
    }
  }, [url, cacheKey, cacheTtl, retryAttempts, retryDelay, onError])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  return {
    ...state,
    refetch: fetchData,
  }
}
