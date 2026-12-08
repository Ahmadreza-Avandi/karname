'use client'

import React, { useState } from 'react'
import ExcelUpload from '@/components/ui/ExcelUpload'
import ExcelPreviewTable from '@/components/ui/ExcelPreviewTable'
import Button from '@/components/ui/Button'
import Toast from '@/components/ui/Toast'
import { ExcelService, ExcelImportRow } from '@/lib/services/excel.service'

type ImportStep = 'upload' | 'preview' | 'confirm' | 'importing' | 'success'

interface ImportState {
  step: ImportStep
  file: File | null
  validRows: ExcelImportRow[]
  invalidRows: ExcelImportRow[]
  error: string | null
  successMessage: string | null
}

export default function ExcelImportClient() {
  const [state, setState] = useState<ImportState>({
    step: 'upload',
    file: null,
    validRows: [],
    invalidRows: [],
    error: null,
    successMessage: null
  })

  const handleFileSelect = async (file: File) => {
    try {
      setState(prev => ({ ...prev, error: null }))

      // Read file as buffer
      const arrayBuffer = await file.arrayBuffer()
      const buffer = Buffer.from(arrayBuffer)

      // Parse Excel file
      const parseResult = ExcelService.parseExcelFile(buffer)

      // Validate structure
      const structureValidation = ExcelService.validateExcelStructure(
        parseResult.columnHeaders
      )

      if (!structureValidation.isValid) {
        setState(prev => ({
          ...prev,
          error: `خطا در ساختار فایل: ${structureValidation.errors.join(', ')}`
        }))
        return
      }

      // Validate rows
      const validationResult = ExcelService.validateImportRows(
        parseResult.data,
        parseResult.columnHeaders
      )

      setState(prev => ({
        ...prev,
        step: 'preview',
        file,
        validRows: validationResult.validRows,
        invalidRows: validationResult.invalidRows
      }))
    } catch (error) {
      const message = error instanceof Error ? error.message : 'خطای نامشخص'
      setState(prev => ({
        ...prev,
        error: `خطا در پردازش فایل: ${message}`
      }))
    }
  }

  const handleRowEdit = (rowIndex: number, field: string, value: any) => {
    setState(prev => {
      const allRows = [...prev.validRows, ...prev.invalidRows]
      const row = allRows[rowIndex]

      if (!row) return prev

      if (field === 'full_name') {
        row.full_name = value
      } else if (field === 'national_id') {
        row.national_id = value || null
      } else if (field.startsWith('score_')) {
        const subjectName = field.replace('score_', '')
        const score = value ? Number(value) : null

        if (score !== null && score >= 0 && score <= 20) {
          const existingSubject = row.subjects.find(
            s => s.name === subjectName
          )
          if (existingSubject) {
            existingSubject.score = score
          } else {
            row.subjects.push({ name: subjectName, score })
          }
        }
      }

      // Re-validate the row
      const errors: string[] = []
      if (!row.full_name || row.full_name.trim().length === 0) {
        errors.push('نام کامل الزامی است')
      }
      if (row.national_id && !/^\d{10}$/.test(row.national_id)) {
        errors.push('کد ملی باید 10 رقم باشد')
      }

      row.errors = errors

      // Separate valid and invalid rows
      const validRows = allRows.filter(r => r.errors.length === 0)
      const invalidRows = allRows.filter(r => r.errors.length > 0)

      return {
        ...prev,
        validRows,
        invalidRows
      }
    })
  }

  const handleConfirmImport = () => {
    if (state.validRows.length === 0) {
      setState(prev => ({
        ...prev,
        error: 'هیچ ردیف معتبری برای وارد کردن وجود ندارد'
      }))
      return
    }

    setState(prev => ({ ...prev, step: 'confirm' }))
  }

  const handleImport = async () => {
    try {
      setState(prev => ({ ...prev, step: 'importing', error: null }))

      const response = await fetch('/api/import/excel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          rows: state.validRows
        })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'خطا در وارد کردن داده‌ها')
      }

      setState(prev => ({
        ...prev,
        step: 'success',
        successMessage: `${data.importedCount} دانش‌آموز با موفقیت وارد شدند`
      }))

      // Reset after 3 seconds
      setTimeout(() => {
        setState({
          step: 'upload',
          file: null,
          validRows: [],
          invalidRows: [],
          error: null,
          successMessage: null
        })
      }, 3000)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'خطای نامشخص'
      setState(prev => ({
        ...prev,
        step: 'preview',
        error: message
      }))
    }
  }

  const handleReset = () => {
    setState({
      step: 'upload',
      file: null,
      validRows: [],
      invalidRows: [],
      error: null,
      successMessage: null
    })
  }

  return (
    <div className="space-y-6">
      {state.error && (
        <Toast
          type="error"
          message={state.error}
          onClose={() => setState(prev => ({ ...prev, error: null }))}
        />
      )}

      {state.successMessage && (
        <Toast
          type="success"
          message={state.successMessage}
          onClose={() => setState(prev => ({ ...prev, successMessage: null }))}
        />
      )}

      {state.step === 'upload' && (
        <div className="bg-white rounded-lg shadow p-6">
          <ExcelUpload onFileSelect={handleFileSelect} />
        </div>
      )}

      {state.step === 'preview' && (
        <div className="bg-white rounded-lg shadow p-6 space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              پیش‌نمایش داده‌ها
            </h2>
            <p className="text-gray-600">
              {state.validRows.length} ردیف معتبر و {state.invalidRows.length}{' '}
              ردیف نامعتبر
            </p>
          </div>

          <ExcelPreviewTable
            validRows={state.validRows}
            invalidRows={state.invalidRows}
            onRowEdit={handleRowEdit}
          />

          <div className="flex gap-3 justify-end">
            <Button variant="outline" onClick={handleReset}>
              انصراف
            </Button>
            <Button
              onClick={handleConfirmImport}
              disabled={state.validRows.length === 0}
            >
              تایید و ادامه
            </Button>
          </div>
        </div>
      )}

      {state.step === 'confirm' && (
        <div className="bg-white rounded-lg shadow p-6 space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h3 className="font-semibold text-blue-900 mb-2">
              تایید وارد کردن داده‌ها
            </h3>
            <p className="text-blue-800">
              آیا مطمئن هستید که می‌خواهید {state.validRows.length} دانش‌آموز را
              وارد کنید؟
            </p>
          </div>

          <div className="flex gap-3 justify-end">
            <Button
              variant="outline"
              onClick={() => setState(prev => ({ ...prev, step: 'preview' }))}
            >
              بازگشت
            </Button>
            <Button onClick={handleImport}>
              تایید و وارد کردن
            </Button>
          </div>
        </div>
      )}

      {state.step === 'importing' && (
        <div className="bg-white rounded-lg shadow p-6 text-center space-y-4">
          <div className="animate-spin inline-block">
            <div className="text-4xl">⏳</div>
          </div>
          <p className="text-gray-600">درحال وارد کردن داده‌ها...</p>
        </div>
      )}

      {state.step === 'success' && (
        <div className="bg-white rounded-lg shadow p-6 text-center space-y-4">
          <div className="text-4xl">✅</div>
          <p className="text-gray-600">{state.successMessage}</p>
          <p className="text-sm text-gray-500">
            صفحه به‌زودی بازنشانی می‌شود...
          </p>
        </div>
      )}
    </div>
  )
}
