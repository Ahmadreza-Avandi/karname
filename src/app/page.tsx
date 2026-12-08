'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import Header from '@/components/layout/Header'
import Navigation from '@/components/layout/Navigation'
import { Major, ApiResponse } from '@/lib/types'

export default function Home() {
  const [majors, setMajors] = useState<Major[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchMajors = async () => {
      try {
        setLoading(true)
        const response = await fetch('/api/majors')
        const data: ApiResponse<Major[]> = await response.json()
        
        if (data.success && data.data) {
          setMajors(data.data)
        } else {
          setError('خطا در بارگذاری رشته‌ها')
        }
      } catch (err) {
        setError('خطا در برقراری ارتباط با سرور')
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    fetchMajors()
  }, [])

  return (
    <>
      <Header />
      <Navigation />
      <main className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          {/* Page Title */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">
              رشته‌های تحصیلی
            </h1>
            <p className="text-gray-600">
              لطفاً یک رشته را انتخاب کنید تا کلاس‌های آن را مشاهده کنید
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

          {/* Majors Grid */}
          {!loading && majors.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {majors.map((major) => (
                <Link
                  key={major.id}
                  href={`/majors/${major.id}`}
                  className="group"
                >
                  <div className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-200 p-6 h-full border-r-4 border-primary-600 hover:border-primary-700">
                    {/* Major Icon */}
                    <div className="mb-4 flex items-center justify-center w-12 h-12 bg-primary-100 rounded-lg group-hover:bg-primary-200 transition-colors">
                      <svg
                        className="w-6 h-6 text-primary-600"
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

                    {/* Major Name */}
                    <h2 className="text-xl font-bold text-gray-900 mb-2 group-hover:text-primary-600 transition-colors">
                      {major.name}
                    </h2>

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
                        {major._count?.classes || 0} کلاس
                      </span>
                    </div>

                    {/* Action Button */}
                    <div className="pt-4 border-t border-gray-200">
                      <button className="w-full text-primary-600 font-semibold hover:text-primary-700 transition-colors text-sm">
                        مشاهده کلاس‌ها →
                      </button>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Empty State */}
          {!loading && majors.length === 0 && !error && (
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
                هیچ رشته‌ای یافت نشد
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  )
}