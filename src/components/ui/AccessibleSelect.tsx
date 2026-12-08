'use client'

import React, { useRef, useEffect } from 'react'

interface Option {
  value: string | number
  label: string
}

interface AccessibleSelectProps {
  options: Option[]
  value?: string | number
  onChange: (value: string | number) => void
  placeholder?: string
  label?: string
  disabled?: boolean
  required?: boolean
  error?: string
}

export default function AccessibleSelect({
  options,
  value,
  onChange,
  placeholder = 'انتخاب کنید',
  label,
  disabled = false,
  required = false,
  error,
}: AccessibleSelectProps) {
  const selectRef = useRef<HTMLSelectElement>(null)
  const id = React.useId()

  useEffect(() => {
    if (selectRef.current && value !== undefined) {
      selectRef.current.value = String(value)
    }
  }, [value])

  return (
    <div className="space-y-2">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-gray-900">
          {label}
          {required && <span className="text-red-600 mr-1">*</span>}
        </label>
      )}

      <select
        ref={selectRef}
        id={id}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        required={required}
        aria-invalid={!!error}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`w-full px-4 py-2 border rounded-lg text-right focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100 disabled:cursor-not-allowed ${
          error
            ? 'border-red-300 focus:ring-red-500'
            : 'border-gray-300 focus:border-primary-500'
        }`}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>

      {error && (
        <p id={`${id}-error`} className="text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
