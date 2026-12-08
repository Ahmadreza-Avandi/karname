'use client'

import { useState } from 'react'

interface ClassActionsProps {
  classId: string
  className?: string
  onImportSuccess?: () => void
}

export default function ClassActions({ classId, className, onImportSuccess }: ClassActionsProps) {
  const [uploading, setUploading] = useState(false)

  const handleExcelExport = async () => {
    try {
      const response = await fetch(`/api/classes/${classId}/export-excel`)
      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `class-${classId}-students.xlsx`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      } else {
        alert('خطا در دانلود فایل Excel')
      }
    } catch (error) {
      console.error('خطا در دانلود فایل Excel:', error)
      alert('خطا در دانلود فایل Excel')
    }
  }

  const handleExcelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setUploading(true)
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('classId', classId)

      const response = await fetch('/api/import/excel', {
        method: 'POST',
        body: formData
      })

      const result = await response.json()

      if (result.success) {
        alert(`✅ موفقیت! ${result.data.imported} دانش‌آموز وارد شد`)
        onImportSuccess?.()
      } else {
        alert(`❌ خطا: ${result.error}`)
      }
    } catch (error) {
      console.error('خطا در آپلود فایل:', error)
      alert('خطا در آپلود فایل Excel')
    } finally {
      setUploading(false)
      // پاک کردن input
      event.target.value = ''
    }
  }

  return (
    <div className={`flex gap-3 ${className}`}>
      <button
        onClick={handleExcelExport}
        className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        دانلود Excel
      </button>
      
      <label className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 cursor-pointer ${
        uploading 
          ? 'bg-gray-400 text-white cursor-not-allowed' 
          : 'bg-blue-600 text-white hover:bg-blue-700'
      }`}>
        {uploading ? (
          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
        ) : (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
        )}
        {uploading ? 'در حال آپلود...' : 'آپلود Excel'}
        <input
          type="file"
          accept=".xlsx,.xls"
          className="hidden"
          onChange={handleExcelUpload}
          disabled={uploading}
        />
      </label>
    </div>
  )
}