'use client'

import { useState, useCallback } from 'react'
import { useToast } from '@/components/ui/ToastContainer'
import { ApiError } from '@/lib/api-error'

interface ErrorState {
  error: Error | null
  message: string | null
}

export function useErrorHandler() {
  const [errorState, setErrorState] = useState<ErrorState>({
    error: null,
    message: null,
  })
  const { addToast } = useToast()

  const handleError = useCallback(
    (error: unknown, showToast: boolean = true) => {
      let message = 'خطای نامشخص'
      let errorObj: Error

      if (error instanceof ApiError) {
        message = error.getPersianMessage()
        errorObj = error
      } else if (error instanceof Error) {
        message = error.message
        errorObj = error
      } else {
        errorObj = new Error(String(error))
      }

      setErrorState({
        error: errorObj,
        message,
      })

      if (showToast) {
        addToast(message, 'error')
      }

      console.error('Error handled:', errorObj)
    },
    [addToast]
  )

  const clearError = useCallback(() => {
    setErrorState({ error: null, message: null })
  }, [])

  return {
    ...errorState,
    handleError,
    clearError,
    hasError: errorState.error !== null,
  }
}
