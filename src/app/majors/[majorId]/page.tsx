'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import Header from '@/components/layout/Header'
import Navigation from '@/components/layout/Navigation'
import { GradeWithClasses, ApiResponse } from '@/lib/types'

export default function ClassesPage() {
  const params = useParams()
  const majorId = params.majorId as string
  const [grades, setGrades] = useState<GradeWithClasses[]>([])
  const [majorName, setMajorName] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        setLoading(true)
        const response = await fetch(`/api/classes?major_id=${majorId}`)
        const data: ApiResponse<any> = await response.json()
        
        if (data.success && data.data) {
          // Group classes by grade
          const gradeMap = new Map<number, GradeWithClasses>()
          
          data.data.forEach((classItem: any) => {
            const gradeId = classItem.grade.id
            if (!gradeMap.has(gradeId)) {
              gradeMap.set(gradeId, {
                id: gradeId,
                name: classItem.grade.name,
                classes: []
              })
            }
            gradeMap.get(gradeId)!.classes.push(classItem)
          })

          const gradesArray = Array.from(gradeMap.values()).sort((a, b) => 
            a.name.localeCompare(b.name)
          )
          
          setGrades(gradesArray)
          
          // Get major name from first class
          if (data.data.length > 0) {
            setMajorName(data.data[0].major.name)
          }
        } else {
          setError('خطا در بارگذاری کلاس‌ها')
        }
      } catch (err) {
        setError('خطا در برقراری ارتباط با سرور')
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    if (majorId) {
      fetchClasses()
    }
  }, [majorId])

  return (
    <>
      <Header />
      <Navigation />
      <main className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          {/* Breadcrumb */}
          <div className="mb-6 flex items-center space-x-reverse space-x-2 text-sm text-gray-600">
            <Link href="/" className="hover:text-primary-600 transition-colors">
              صفحه اصلی
            </Link>
            <span>/</span>
            <span className="text-gray-900 font-medium">{majorName}</span>
          </div>

          {/* Page Title */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              {majorName}
            </h1>
            <p className="text-gray-600">
              لطفاً یک کلاس را انتخاب کنید تا دانش‌آموزان آن را مشاهده کنید
            </p>
          </div>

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

          {/* Grades and Classes */}
          {!loading && grades.length > 0 && (
            <div className="space-y-8">
              {grades.map((grade) => (
                <div key={grade.id}>
                  {/* Grade Title */}
                  <div className="mb-4">
                    <h2 className="text-2xl font-bold text-gray-900 pb-3 border-b-2 border-primary-600">
                      {grade.name}
                    </h2>
                  </div>

                  {/* Classes Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {grade.classes.map((classItem) => (
                      <Link
                        key={classItem.id}
                        href={`/classes/${classItem.id}`}
                        className="group"
                      >
                        <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 p-6 h-full border-r-4 border-orange-500 hover:border-orange-600">
                          {/* Class Icon */}
                          <div className="mb-4 flex items-center justify-center w-12 h-12 bg-orange-100 rounded-lg group-hover:bg-orange-200 transition-colors">
                            <svg
                              className="w-6 h-6 text-orange-600"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 6.253v13m0-13C6.5 6.253 2 10.998 2 17s4.5 10.747 10 10.747c5.5 0 10-4.998 10-10.747S17.5 6.253 12 6.253z"
                              />
                            </svg>
                          </div>

                          {/* Class Name */}
                          <h3 className="text-xl font-bold text-gray-900 mb-2 group-hover:text-orange-600 transition-colors">
                            {classItem.name}
                          </h3>

                          {/* Student Count */}
                          <div className="flex items-center text-gray-600 mb-4">
                            <svg
                              className="w-5 h-5 ml-2"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z"
                              />
                            </svg>
                            <span>
                              {classItem._count?.students || 0} دانش‌آموز
                            </span>
                          </div>

                          {/* Action Button */}
                          <div className="pt-4 border-t border-gray-200">
                            <button className="w-full text-orange-600 font-semibold hover:text-orange-700 transition-colors text-sm">
                              مشاهده دانش‌آموزان →
                            </button>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Empty State */}
          {!loading && grades.length === 0 && !error && (
            <div className="text-center py-12">
              <svg
                className="mx-auto h-12 w-12 text-gray-400 mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                />
              </svg>
              <p className="text-gray-600 text-lg">
                هیچ کلاسی یافت نشد
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  )
}
