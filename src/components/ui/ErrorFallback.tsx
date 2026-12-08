'use client'

import React from 'react'
import Button from './Button'
import RetryButton from './RetryButton'

interface ErrorFallbackProps {
  error: Error | string
  onRetry?: () => Promise<void>
  onReset?: () => void
  title?: string
}

export default function ErrorFallback({
  error,
  onRetry,
  onReset,
  title = 'خطا در بارگذاری',
}: ErrorFallbackProps) {
  const message = typeof error === 'string' ? error : error.message

  return (
    <div className="bg-white rounded-lg shadow p-6 text-center">
      <div className="flex items-center justify-center w-12 h-12 mx-auto bg-red-100 rounded-full mb-4">
        <svg
          className="w-6 h-6 text-red-600"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 8v4m0 4v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </div>

      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-gray-600 mb-6">{message}</p>

      <div className="flex items-center justify-center space-x-reverse space-x-3">
        {onRetry && (
          <RetryButton onRetry={onRetry}>
            تلاش دوباره
          </RetryButton>
        )}

        {onReset && (
          <Button variant="outline" onClick={onReset}>
            بازنشانی
          </Button>
        )}
      </div>
    </div>
  )
}
