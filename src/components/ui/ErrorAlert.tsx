'use client'

import React from 'react'

interface ErrorAlertProps {
  title?: string
  message: string
  onDismiss?: () => void
  onRetry?: () => void
  details?: string
  showDetails?: boolean
}

export default function ErrorAlert({
  title = 'خطا',
  message,
  onDismiss,
  onRetry,
  details,
  showDetails = false,
}: ErrorAlertProps) {
  const [isExpanded, setIsExpanded] = React.useState(showDetails)

  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
      <div className="flex items-start justify-between">
        <div className="flex items-start space-x-reverse space-x-3">
          <div className="flex-shrink-0 mt-0.5">
            <svg
              className="h-5 w-5 text-red-600"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd"
              />
            </svg>
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-medium text-red-800">{title}</h3>
            <p className="mt-1 text-sm text-red-700">{message}</p>

            {onRetry && (
              <button
                onClick={onRetry}
                className="mt-3 text-sm text-red-600 hover:text-red-700 font-medium underline"
              >
                تلاش مجدد
              </button>
            )}

            {details && (
              <div className="mt-3">
                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="text-sm text-red-600 hover:text-red-700 font-medium"
                >
                  {isExpanded ? 'پنهان کردن جزئیات' : 'نمایش جزئیات'}
                </button>

                {isExpanded && (
                  <div className="mt-2 p-3 bg-red-100 rounded text-xs text-red-800 font-mono overflow-auto max-h-32">
                    {details}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {onDismiss && (
          <button
            onClick={onDismiss}
            className="flex-shrink-0 text-red-600 hover:text-red-700 transition-colors"
          >
            <svg
              className="h-5 w-5"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fillRule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        )}
      </div>
    </div>
  )
}
