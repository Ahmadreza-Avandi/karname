'use client'

import React, { useState } from 'react'

interface ScoreInputProps {
  value: number | ''
  onChange: (value: number | '') => void
  label?: string
  error?: string
  disabled?: boolean
  min?: number
  max?: number
  required?: boolean
}

export default function ScoreInput({
  value,
  onChange,
  label,
  error,
  disabled = false,
  min = 0,
  max = 20,
  required = false,
}: ScoreInputProps) {
  const [isFocused, setIsFocused] = useState(false)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value
    
    if (inputValue === '') {
      onChange('')
      return
    }

    const numValue = parseFloat(inputValue)
    
    if (isNaN(numValue)) return
    
    if (numValue < min || numValue > max) {
      return
    }

    onChange(numValue)
  }

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-sm font-medium text-gray-700">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}
      <div className="relative">
        <input
          type="number"
          value={value}
          onChange={handleChange}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          disabled={disabled}
          min={min}
          max={max}
          step="0.5"
          className={`w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 transition-colors ${
            error
              ? 'border-red-500 focus:ring-red-500'
              : isFocused
              ? 'border-primary-500 focus:ring-primary-500'
              : 'border-gray-300'
          } ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'}`}
          placeholder={`${min} - ${max}`}
        />
        {value !== '' && (
          <div className="absolute left-3 top-2.5 text-sm text-gray-500">
            {value}/{max}
          </div>
        )}
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <p className="text-xs text-gray-500">
        محدوده: {min} تا {max}
      </p>
    </div>
  )
}