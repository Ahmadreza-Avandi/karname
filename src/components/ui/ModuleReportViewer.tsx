 'use client'

import React, { useState, useEffect } from 'react'
import Button from './Button'
import LoadingSkeleton from './LoadingSkeleton'
import ErrorAlert from './ErrorAlert'

interface ModuleReportData {
  student: {
    id: number
    full_name: string | null
    national_id: string | null
    class_name: string
    grade_name: string
    major_name: string
  }
  subjects: Array<{
    row_number: number
    subject_code: string
    subject_name: string
    units: number | null
    modules: Array<{
      module_number: number
      module_name: string
      status: string
      score: number | null
      notes: string | null
    }>
    result: string
    resultClass: string
    averageScore: number | null
  }>
}

interface ModuleReportViewerProps {
  studentId: number
}

export default function ModuleReportViewer({ studentId }: ModuleReportViewerProps) {
  const [reportData, setReportData] = useState<ModuleReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [downloadingPDF, setDownloadingPDF] = useState(false)

  useEffect(() => {
    fetchReportData()
  }, [studentId])

  const fetchReportData = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const response = await fetch(`/api/students/${studentId}/module-report`)
      if (!response.ok) {
        throw new Error('خطا در دریافت اطلاعات گزارش')
      }
      
      const data = await response.json()
      setReportData(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطای نامشخص')
    } finally {
      setLoading(false)
    }
  }

  const downloadPDF = async () => {
    try {
      setDownloadingPDF(true)
      
      const response = await fetch(`/api/students/${studentId}/module-pdf`)
      if (!response.ok) {
        throw new Error('خطا در تولید PDF')
      }
      
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.style.display = 'none'
      a.href = url
      a.download = `module-report-${reportData?.student.full_name?.replace(/\s+/g, '-') || 'student'}-${studentId}.pdf`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دانلود PDF')
    } finally {
      setDownloadingPDF(false)
    }
  }

  const getStatusText = (status: string): string => {
    switch (status) {
      case 'IN_PROGRESS': return 'در حال انجام'
      case 'COMPLETED': return 'تکمیل شده'
      case 'NEEDS_REVIEW': return 'نیاز به بازنگری'
      default: return 'شروع نشده'
    }
  }

  const getResultClass = (resultClass: string): string => {
    switch (resultClass) {
      case 'excellent': return 'bg-green-100 text-green-800'
      case 'good': return 'bg-yellow-100 text-yellow-800'
      case 'acceptable': return 'bg-orange-100 text-orange-800'
      case 'needs-work': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  if (loading) {
    return <LoadingSkeleton />
  }

  if (error) {
    return (
      <ErrorAlert 
        message={error} 
        onRetry={fetchReportData}
      />
    )
  }

  if (!reportData) {
    return <div className="text-center py-8">اطلاعاتی یافت نشد</div>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex justify-between items-start mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              گزارش پیشرفت تحصیلی دانش‌آموز
            </h1>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-gray-600">نام و نام خانوادگی:</span>
                <span className="font-medium mr-2">{reportData.student.full_name || 'ثبت نشده'}</span>
              </div>
              <div>
                <span className="text-gray-600">کد ملی:</span>
                <span className="font-medium mr-2">{reportData.student.national_id || 'ثبت نشده'}</span>
              </div>
              <div>
                <span className="text-gray-600">کلاس:</span>
                <span className="font-medium mr-2">{reportData.student.class_name}</span>
              </div>
            </div>
          </div>
          <Button
            onClick={downloadPDF}
            disabled={downloadingPDF}
            className="bg-green-600 hover:bg-green-700"
          >
            {downloadingPDF ? 'در حال تولید PDF...' : 'دانلود PDF'}
          </Button>
        </div>
      </div>

      {/* Report Table */}
      <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-green-50">
              <tr>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ردیف
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  کد درس
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  نام درس پودمانی
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  واحد
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  پودمان‌ها
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  نتیجه
                </th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ملاحظه
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {reportData.subjects.map((subject) => (
                <tr key={subject.subject_code} className="hover:bg-gray-50">
                  <td className="px-4 py-4 text-center text-sm text-gray-900">
                    {subject.row_number}
                  </td>
                  <td className="px-4 py-4 text-center text-sm font-medium text-gray-900">
                    {subject.subject_code}
                  </td>
                  <td className="px-4 py-4 text-right text-sm text-gray-900">
                    {subject.subject_name}
                  </td>
                  <td className="px-4 py-4 text-center text-sm text-gray-900">
                    {subject.units || 1}
                  </td>
                  <td className="px-4 py-4 text-right text-xs text-gray-700">
                    <div className="space-y-1">
                      {subject.modules.map((module) => (
                        <div key={module.module_number} className="flex justify-between">
                          <span>پودمان {module.module_number}: {module.module_name}</span>
                          <span className="text-gray-500">({getStatusText(module.status)})</span>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-center text-sm">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getResultClass(subject.resultClass)}`}>
                      {subject.result}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-center text-sm text-gray-500">
                    -
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}