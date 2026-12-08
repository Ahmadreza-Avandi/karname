'use client'

import React, { useState } from 'react'
import Button from './Button'
import Toast from './Toast'

interface ExcelExportButtonProps {
  classId: number
  className?: string
}

export default function ExcelExportButton({
  classId,
  className
}: ExcelExportButtonProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const handleExport = async () => {
    try {
      setLoading(true)
      setError(null)
      setSuccess(null)

      const response = await fetch(
        `/api/export/excel?classId=${classId}`
      )

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'خطا در دانلود فایل')
      }

      // Get filename from Content-Disposition header
      const contentDisposition = response.headers.get('content-disposition')
      let filename = `students_${classId}.xlsx`
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/)
        if (match) {
          filename = match[1]
        }
      }

      // Create blob and download
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      setSuccess('فایل با موفقیت دانلود شد')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'خطای نامشخص'
      setError(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {error && (
        <Toast
          type="error"
          message={error}
          onClose={() => setError(null)}
        />
      )}

      {success && (
        <Toast
          type="success"
          message={success}
          onClose={() => setSuccess(null)}
        />
      )}

      <Button
        onClick={handleExport}
        loading={loading}
        className={className}
      >
        دانلود اکسل
      </Button>
    </>
  )
}
