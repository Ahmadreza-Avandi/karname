'use client'

import React, { useState } from 'react'
import { ExcelImportRow } from '@/lib/services/excel.service'

interface ExcelPreviewTableProps {
  validRows: ExcelImportRow[]
  invalidRows: ExcelImportRow[]
  onRowEdit?: (rowIndex: number, field: string, value: any) => void
}

export default function ExcelPreviewTable({
  validRows,
  invalidRows,
  onRowEdit
}: ExcelPreviewTableProps) {
  const [editingCell, setEditingCell] = useState<{
    rowIndex: number
    field: string
  } | null>(null)

  const allRows = [...validRows, ...invalidRows]

  if (allRows.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        هیچ داده‌ای برای نمایش وجود ندارد
      </div>
    )
  }

  // Collect all subject names
  const allSubjects = new Set<string>()
  allRows.forEach(row => {
    row.subjects.forEach(subject => {
      allSubjects.add(subject.name)
    })
  })
  const sortedSubjects = Array.from(allSubjects).sort()

  const handleCellChange = (
    rowIndex: number,
    field: string,
    value: any
  ) => {
    onRowEdit?.(rowIndex, field, value)
    setEditingCell(null)
  }

  const getScoreForSubject = (row: ExcelImportRow, subjectName: string) => {
    const subject = row.subjects.find(s => s.name === subjectName)
    return subject?.score ?? ''
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="bg-gray-100 border-b-2 border-gray-300">
            <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 w-12">
              ردیف
            </th>
            <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 min-w-40">
              نام کامل
            </th>
            <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 min-w-32">
              کد ملی
            </th>
            {sortedSubjects.map(subject => (
              <th
                key={subject}
                className="px-4 py-2 text-right text-sm font-semibold text-gray-700 min-w-24"
              >
                {subject}
              </th>
            ))}
            <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700 w-20">
              وضعیت
            </th>
          </tr>
        </thead>
        <tbody>
          {allRows.map((row, idx) => {
            const isInvalid = invalidRows.includes(row)
            return (
              <tr
                key={idx}
                className={`border-b ${
                  isInvalid
                    ? 'bg-red-50 hover:bg-red-100'
                    : 'bg-white hover:bg-gray-50'
                }`}
              >
                <td className="px-4 py-2 text-sm text-gray-600">
                  {row.rowIndex}
                </td>
                <td
                  className="px-4 py-2 text-sm text-gray-700 cursor-pointer hover:bg-blue-100"
                  onClick={() =>
                    setEditingCell({ rowIndex: idx, field: 'full_name' })
                  }
                >
                  {editingCell?.rowIndex === idx &&
                  editingCell?.field === 'full_name' ? (
                    <input
                      autoFocus
                      type="text"
                      defaultValue={row.full_name}
                      onBlur={(e) =>
                        handleCellChange(idx, 'full_name', e.target.value)
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleCellChange(idx, 'full_name', e.currentTarget.value)
                        }
                      }}
                      className="w-full px-2 py-1 border border-blue-500 rounded"
                    />
                  ) : (
                    row.full_name
                  )}
                </td>
                <td
                  className="px-4 py-2 text-sm text-gray-700 cursor-pointer hover:bg-blue-100"
                  onClick={() =>
                    setEditingCell({ rowIndex: idx, field: 'national_id' })
                  }
                >
                  {editingCell?.rowIndex === idx &&
                  editingCell?.field === 'national_id' ? (
                    <input
                      autoFocus
                      type="text"
                      defaultValue={row.national_id || ''}
                      onBlur={(e) =>
                        handleCellChange(idx, 'national_id', e.target.value)
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          handleCellChange(idx, 'national_id', e.currentTarget.value)
                        }
                      }}
                      className="w-full px-2 py-1 border border-blue-500 rounded"
                    />
                  ) : (
                    row.national_id || '-'
                  )}
                </td>
                {sortedSubjects.map(subject => (
                  <td
                    key={subject}
                    className="px-4 py-2 text-sm text-gray-700 cursor-pointer hover:bg-blue-100"
                    onClick={() =>
                      setEditingCell({ rowIndex: idx, field: `score_${subject}` })
                    }
                  >
                    {editingCell?.rowIndex === idx &&
                    editingCell?.field === `score_${subject}` ? (
                      <input
                        autoFocus
                        type="number"
                        min="0"
                        max="20"
                        step="0.5"
                        defaultValue={getScoreForSubject(row, subject)}
                        onBlur={(e) =>
                          handleCellChange(
                            idx,
                            `score_${subject}`,
                            e.target.value
                          )
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handleCellChange(
                              idx,
                              `score_${subject}`,
                              e.currentTarget.value
                            )
                          }
                        }}
                        className="w-full px-2 py-1 border border-blue-500 rounded"
                      />
                    ) : (
                      getScoreForSubject(row, subject) || '-'
                    )}
                  </td>
                ))}
                <td className="px-4 py-2 text-sm">
                  {isInvalid ? (
                    <span className="inline-block px-2 py-1 bg-red-200 text-red-800 rounded text-xs font-medium">
                      خطا
                    </span>
                  ) : (
                    <span className="inline-block px-2 py-1 bg-green-200 text-green-800 rounded text-xs font-medium">
                      تایید
                    </span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {invalidRows.length > 0 && (
        <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <h3 className="font-semibold text-red-800 mb-3">خطاهای پیدا شده:</h3>
          <div className="space-y-2">
            {invalidRows.map((row, idx) => (
              <div key={idx} className="text-sm text-red-700">
                <strong>ردیف {row.rowIndex}:</strong>
                <ul className="list-disc list-inside ml-2">
                  {row.errors.map((error, errorIdx) => (
                    <li key={errorIdx}>{error}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
