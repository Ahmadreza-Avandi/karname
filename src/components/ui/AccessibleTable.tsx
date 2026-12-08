'use client'

import React from 'react'

interface AccessibleTableProps {
  caption: string
  headers: string[]
  rows: (string | React.ReactNode)[][]
  ariaLabel?: string
}

export default function AccessibleTable({
  caption,
  headers,
  rows,
  ariaLabel,
}: AccessibleTableProps) {
  return (
    <div className="overflow-x-auto">
      <table
        className="w-full border-collapse"
        aria-label={ariaLabel}
        role="table"
      >
        <caption className="sr-only">{caption}</caption>

        <thead>
          <tr className="border-b-2 border-gray-300 bg-gray-50">
            {headers.map((header, index) => (
              <th
                key={index}
                className="px-6 py-3 text-right text-sm font-semibold text-gray-900"
                scope="col"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {rows.map((row, rowIndex) => (
            <tr
              key={rowIndex}
              className="border-b border-gray-200 hover:bg-gray-50 transition-colors"
            >
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className="px-6 py-4 text-sm text-gray-900"
                  role="cell"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {rows.length === 0 && (
        <div className="text-center py-8 text-gray-500">
          <p>هیچ داده‌ای برای نمایش وجود ندارد</p>
        </div>
      )}
    </div>
  )
}
