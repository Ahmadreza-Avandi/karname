'use client'

import React from 'react'

interface FormFieldProps {
  label: string
  error?: string
  required?: boolean
  children: React.ReactNode
  helpText?: string
}

export default function FormField({
  label,
  error,
  required = false,
  children,
  helpText,
}: FormFieldProps) {
  const fieldId = React.useId()
  const errorId = `${fieldId}-error`
  const helpId = `${fieldId}-help`

  return (
    <div className="mb-4">
      <label
        htmlFor={fieldId}
        className="block text-sm font-medium text-gray-900 mb-2"
      >
        {label}
        {required && <span className="text-red-600 mr-1">*</span>}
      </label>

      <div>
        {React.cloneElement(children as React.ReactElement, {
          id: fieldId,
          'aria-invalid': !!error,
          'aria-describedby': error ? errorId : helpText ? helpId : undefined,
        })}
      </div>

      {error && (
        <p id={errorId} className="mt-1 text-sm text-red-600">
          {error}
        </p>
      )}

      {helpText && !error && (
        <p id={helpId} className="mt-1 text-sm text-gray-500">
          {helpText}
        </p>
      )}
    </div>
  )
}
