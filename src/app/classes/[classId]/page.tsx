'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import Header from '@/components/layout/Header'
import Navigation from '@/components/layout/Navigation'
import DataTable, { Column } from '@/components/ui/DataTable'
import ClassActions from '@/components/ui/ClassActions'
import { StudentWithScores, ClassInfo, ApiResponse } from '@/lib/types'

function formatPersianNumber(num: number | string): string {
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
  return String(num).replace(/\d/g, (digit) => persianDigits[parseInt(digit)])
}

function formatGPA(gpa: number): string {
  return formatPersianNumber(Number(gpa).toFixed(2))
}

export default function StudentListPage() {
  const params = useParams()
  const classId = params.classId as string
  const [students, setStudents] = useState<StudentWithScores[]>([])
  const [originalStudents, setOriginalStudents] = useState<StudentWithScores[]>([])
  const [classInfo, setClassInfo] = useState<ClassInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sortType, setSortType] = useState<'gpa-desc' | 'gpa-asc' | 'name' | 'original'>('gpa-desc')

  useEffect(() => {
    const fetchStudents = async () => {
      try {
        setLoading(true)
        const response = await fetch(`/api/classes/${classId}/students`)
        const data: ApiResponse<any> = await response.json()
        
        if (data.success && data.data) {
          const studentsData = data.data.students
          // مرتب‌سازی پیش‌فرض بر اساس معدل (بالاترین به پایین‌ترین)
          const sortedStudents = [...studentsData].sort((a, b) => b.gpa - a.gpa)
          setStudents(sortedStudents)
          setOriginalStudents(studentsData)
          setClassInfo(data.data.classInfo)
        } else {
          setError('خطا در بارگذاری دانش‌آموزان')
        }
      } catch (err) {
        setError('خطا در برقراری ارتباط با سرور')
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    if (classId) {
      fetchStudents()
    }
  }, [classId])

  const handleImportSuccess = () => {
    // بازخوانی لیست دانش‌آموزان
    window.location.reload()
  }

  // محاسبه رتبه کلاسی بر اساس معدل
  const studentsWithRank = students.map((student, index) => {
    const sortedByGPA = [...students].sort((a, b) => b.gpa - a.gpa)
    const rank = sortedByGPA.findIndex(s => s.id === student.id) + 1
    return { ...student, classRank: rank }
  })

  const columns: Column<StudentWithScores & { classRank: number }>[] = [
    {
      key: 'classRank',
      label: 'رتبه کلاسی',
      sortable: true,
      render: (value) => (
        <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold ${
          value === 1 ? 'bg-yellow-100 text-yellow-800' :
          value === 2 ? 'bg-gray-100 text-gray-800' :
          value === 3 ? 'bg-orange-100 text-orange-800' :
          'bg-blue-100 text-blue-800'
        }`}>
          {formatPersianNumber(value as number)}
        </span>
      )
    },
    {
      key: 'full_name',
      label: 'نام دانش‌آموز',
      sortable: true,
      width: '300px',
      render: (value, row) => (
        <div className="flex items-center justify-between">
          <Link
            href={`/students/${row.id}`}
            className="text-primary-600 hover:text-primary-700 font-medium transition-colors"
          >
            {value as string}
          </Link>
          <button
            onClick={async (e) => {
              e.stopPropagation()
              try {
                const response = await fetch(`/api/students/${row.id}/pdf`)
                if (response.ok) {
                  const blob = await response.blob()
                  const url = window.URL.createObjectURL(blob)
                  const a = document.createElement('a')
                  a.href = url
                  a.download = `report-card-${value}.pdf`
                  document.body.appendChild(a)
                  a.click()
                  window.URL.revokeObjectURL(url)
                  document.body.removeChild(a)
                } else {
                  alert('خطا در دانلود کارنامه')
                }
              } catch (error) {
                console.error('خطا در دانلود PDF:', error)
                alert('خطا در دانلود کارنامه')
              }
            }}
            className="mr-2 px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700 transition-colors flex items-center gap-1"
            title="دانلود کارنامه PDF"
          >
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            PDF
          </button>
        </div>
      )
    },
    {
      key: 'national_id',
      label: 'کد ملی',
      sortable: true,
      render: (value) => (value as string) || '-'
    },
    {
      key: 'gpa',
      label: 'معدل',
      sortable: true,
      render: (value) => (
        <span className={`font-semibold ${
          (value as number) >= 15 ? 'text-green-600' :
          (value as number) >= 12 ? 'text-blue-600' :
          'text-orange-600'
        }`}>
          {formatGPA(value as number)}
        </span>
      )
    }
  ]

  return (
    <>
      <Header />
      <Navigation />
      <main className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          {/* Breadcrumb */}
          {classInfo && (
            <div className="mb-6 flex items-center space-x-reverse space-x-2 text-sm text-gray-600">
              <Link href="/" className="hover:text-primary-600 transition-colors">
                صفحه اصلی
              </Link>
              <span>/</span>
              <Link 
                href={`/majors/${classInfo.major_id}`}
                className="hover:text-primary-600 transition-colors"
              >
                {classInfo.major?.name}
              </Link>
              <span>/</span>
              <span className="text-gray-900 font-medium">{classInfo.name}</span>
            </div>
          )}

          {/* Page Title */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              {classInfo?.name}
            </h1>
            <p className="text-gray-600">
              {classInfo?.major?.name} - {classInfo?.grade?.name}
            </p>
          </div>

          {/* Statistics */}
          {!loading && classInfo && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <div className="bg-white rounded-lg shadow p-6 border-r-4 border-primary-600">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-600 text-sm">تعداد دانش‌آموزان</p>
                    <p className="text-3xl font-bold text-gray-900">
                      {formatPersianNumber(students.length)}
                    </p>
                  </div>
                  <svg className="w-12 h-12 text-primary-600 opacity-20" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
                  </svg>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-6 border-r-4 border-green-600">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-600 text-sm">میانگین معدل</p>
                    <p className="text-3xl font-bold text-green-600">
                      {students.length > 0 
                        ? formatGPA(students.reduce((sum, s) => sum + s.gpa, 0) / students.length)
                        : '۰'
                      }
                    </p>
                  </div>
                  <svg className="w-12 h-12 text-green-600 opacity-20" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow p-6 border-r-4 border-blue-600">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-gray-600 text-sm">بهترین معدل</p>
                    <p className="text-3xl font-bold text-blue-600">
                      {students.length > 0 
                        ? formatGPA(Math.max(...students.map(s => s.gpa)))
                        : '۰'
                      }
                    </p>
                  </div>
                  <svg className="w-12 h-12 text-blue-600 opacity-20" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
                  </svg>
                </div>
              </div>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
              {error}
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="flex justify-center items-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            </div>
          )}

          {/* Action Buttons */}
          {!loading && classInfo && (
            <div className="mb-6">
              <div className="flex justify-between items-center mb-3">
                {students.length > 0 ? (
                  <h3 className="text-lg font-semibold text-gray-900">مرتب‌سازی دانش‌آموزان</h3>
                ) : (
                  <h3 className="text-lg font-semibold text-gray-900">مدیریت کلاس</h3>
                )}
                <div className="flex gap-3">
                  <ClassActions 
                    classId={classId} 
                    onImportSuccess={handleImportSuccess}
                  />
                  {students.length > 0 && (
                    <button
                      onClick={async () => {
                        try {
                          const response = await fetch(`/api/classes/${classId}/report-cards`)
                          if (response.ok) {
                            const blob = await response.blob()
                            const url = window.URL.createObjectURL(blob)
                            const a = document.createElement('a')
                            a.href = url
                            a.download = `class-${classInfo?.name}-report-cards.pdf`
                            document.body.appendChild(a)
                            a.click()
                            window.URL.revokeObjectURL(url)
                            document.body.removeChild(a)
                          } else {
                            alert('خطا در دانلود کارنامه کلاس')
                          }
                        } catch (error) {
                          console.error('خطا در دانلود PDF:', error)
                          alert('خطا در دانلود کارنامه کلاس')
                        }
                      }}
                      className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2"
                      title="دانلود کارنامه کل کلاس"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                      </svg>
                      کارنامه کل کلاس
                    </button>
                  )}
                </div>
              </div>
              {students.length > 0 && (
                <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => {
                    const sorted = [...originalStudents].sort((a, b) => b.gpa - a.gpa)
                    setStudents(sorted)
                    setSortType('gpa-desc')
                  }}
                  className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                    sortType === 'gpa-desc' 
                      ? 'bg-green-600 text-white' 
                      : 'bg-green-100 text-green-700 hover:bg-green-200'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11l5-5m0 0l5 5m-5-5v12" />
                  </svg>
                  بر اساس رتبه (۱ تا آخر)
                </button>
                
                <button
                  onClick={() => {
                    const sorted = [...originalStudents].sort((a, b) => a.gpa - b.gpa)
                    setStudents(sorted)
                    setSortType('gpa-asc')
                  }}
                  className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                    sortType === 'gpa-asc' 
                      ? 'bg-red-600 text-white' 
                      : 'bg-red-100 text-red-700 hover:bg-red-200'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 13l-5 5m0 0l-5-5m5 5V6" />
                  </svg>
                  پایین‌ترین معدل
                </button>
                
                <button
                  onClick={() => {
                    const sorted = [...originalStudents].sort((a, b) => a.full_name.localeCompare(b.full_name, 'fa'))
                    setStudents(sorted)
                    setSortType('name')
                  }}
                  className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                    sortType === 'name' 
                      ? 'bg-blue-600 text-white' 
                      : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                  </svg>
                  مرتب‌سازی الفبایی
                </button>

                <button
                  onClick={() => {
                    setStudents([...originalStudents])
                    setSortType('original')
                  }}
                  className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 ${
                    sortType === 'original' 
                      ? 'bg-gray-600 text-white' 
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  ترتیب اصلی
                </button>
                </div>
              )}
            </div>
          )}

          {/* Students Table */}
          {!loading && (
            <div className="bg-white rounded-lg shadow">
              <DataTable
                data={studentsWithRank}
                columns={columns}
                searchableFields={['full_name', 'national_id']}
                itemsPerPage={studentsWithRank.length} // نمایش همه دانش‌آموزان بدون صفحه‌بندی
                emptyMessage="هیچ دانش‌آموزی یافت نشد"
                onRowClick={(student) => {
                  // فقط اگر روی نام کلیک شد، نه روی دکمه PDF
                  const target = event?.target as HTMLElement
                  if (!target.closest('button')) {
                    window.location.href = `/students/${student.id}`
                  }
                }}
              />
            </div>
          )}
        </div>
      </main>
    </>
  )
}
