'use client'

import React, { useState } from 'react'
import Button from './Button'

interface RetryButtonProps {
  onRetry: () => Promise<void>
  children?: React.ReactNode
  maxAttempts?: number
}

export default function RetryButton({
  onRetry,
  children = 'تلاش دوباره',
  maxAttempts = 3,
}: RetryButtonProps) {
  const [loading, setLoading] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const [error, setError] = useState<string | null>(null)

  const handleRetry = async () => {
    if (attempts >= maxAttempts) {
      setError('تعداد تلاش‌ها تمام شد')
      return
    }

    try {
      setLoading(true)
      setError(null)
      await onRetry()
      setAttempts(0)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطا در تلاش دوباره'
      setError(message)
      setAttempts((prev) => prev + 1)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-2">
      <Button
        variant="primary"
        onClick={handleRetry}
        loading={loading}
        disabled={attempts >= maxAttempts}
      >
        {children}
      </Button>

      {error && (
        <p className="text-sm text-red-600">
          {error} ({attempts}/{maxAttempts})
        </p>
      )}
    </div>
  )
}
