'use client'

import { useState, useCallback } from 'react'
import { retryAsync } from '@/lib/retry'
import { dataCache } from '@/lib/cache'

interface UseMutationOptions {
  invalidateCache?: string[]
  retryAttempts?: number
  retryDelay?: number
  onSuccess?: (data: any) => void
  onError?: (error: Error) => void
  onFinally?: () => void
}

interface UseMutationState {
  loading: boolean
  error: Error | null
}

export function useMutation<T, R = any>(
  mutationFn: (data: T) => Promise<R>,
  options: UseMutationOptions = {}
): UseMutationState & { mutate: (data: T) => Promise<R | null> } {
  const {
    invalidateCache = [],
    retryAttempts = 2,
    retryDelay = 1000,
    onSuccess,
    onError,
    onFinally,
  } = options

  const [state, setState] = useState<UseMutationState>({
    loading: false,
    error: null,
  })

  const mutate = useCallback(
    async (data: T): Promise<R | null> => {
      try {
        setState({ loading: true, error: null })

        const result = await retryAsync(
          () => mutationFn(data),
          {
            maxAttempts: retryAttempts,
            delayMs: retryDelay,
          }
        )

        // Invalidate cache
        invalidateCache.forEach((pattern) => {
          dataCache.invalidate(pattern)
        })

        onSuccess?.(result)
        return result
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error))
        setState({ loading: false, error: err })
        onError?.(err)
        return null
      } finally {
        setState((prev) => ({ ...prev, loading: false }))
        onFinally?.()
      }
    },
    [mutationFn, invalidateCache, retryAttempts, retryDelay, onSuccess, onError, onFinally]
  )

  return {
    ...state,
    mutate,
  }
}
