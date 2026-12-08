'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import Header from '@/components/layout/Header'
import Navigation from '@/components/layout/Navigation'
import { StudentDetail, ScoreDetail, ApiResponse } from '@/lib/types'
import Button from '@/components/ui/Button'
import ScoreInput from '@/components/ui/ScoreInput'
import { useToast } from '@/components/ui/ToastContainer'

function formatPersianNumber(num: number): string {
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
  return String(num).replace(/\d/g, (digit) => persianDigits[parseInt(digit)])
}

function formatGPA(gpa: number): string {
  return formatPersianNumber(gpa.toFixed(2))
}

interface ScoreState {
  [key: number]: number | ''
}

interface ScoreError {
  [key: number]: string
}

export default function StudentReportCardPage() {
  const params = useParams()
  const studentId = parseInt(params.studentId as string)
  const { addToast } = useToast()

  const [student, setStudent] = useState<StudentDetail | null>(null)
  const [scores, setScores] = useState<ScoreDetail[]>([])
  const [gpa, setGPA] = useState<number>(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [scoreValues, setScoreValues] = useState<ScoreState>({})
  const [scoreErrors, setScoreErrors] = useState<ScoreError>({})
  const [savingSubjectId, setSavingSubjectId] = useState<number | null>(null)
  const [downloadingPDF, setDownloadingPDF] = useState(false)

  // Fetch student details and scores
  useEffect(() => {
    const fetchStudentData = async () => {
      try {
        setLoading(true)
        setError(null)

        // Fetch student details
        const studentRes = await fetch(`/api/students/${studentId}`)
        if (!studentRes.ok) {
          throw new Error('Failed to fetch student details')
        }
        const studentData: ApiResponse<StudentDetail> = await studentRes.json()
        if (!studentData.data) {
          throw new Error('Student not found')
        }
        setStudent(studentData.data)

        // Fetch student scores
        const scoresRes = await fetch(`/api/students/${studentId}/scores`)
        if (!scoresRes.ok) {
          throw new Error('Failed to fetch scores')
        }
        const scoresData: ApiResponse<{
          scores: ScoreDetail[]
          gpa: number
        }> = await scoresRes.json()

        if (scoresData.data) {
          setScores(scoresData.data.scores)
          setGPA(scoresData.data.gpa)

          // Initialize score values state
          const initialScores: ScoreState = {}
          scoresData.data.scores.forEach((scoreDetail) => {
            initialScores[scoreDetail.subject.id] = scoreDetail.score ?? ''
          })
          setScoreValues(initialScores)
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'An error occurred'
        setError(message)
        addToast(message, 'error')
      } finally {
        setLoading(false)
      }
    }

    if (studentId) {
      fetchStudentData()
    }
  }, [studentId, addToast])

  // Handle score change
  const handleScoreChange = (subjectId: number, value: number | '') => {
    setScoreValues((prev) => ({
      ...prev,
      [subjectId]: value
    }))
    // Clear error for this subject when user starts editing
    setScoreErrors((prev) => {
      const newErrors = { ...prev }
      delete newErrors[subjectId]
      return newErrors
    })
  }

  // Handle score save
  const handleScoreSave = async (subjectId: number) => {
    const scoreValue = scoreValues[subjectId]

    // Validate score
    if (scoreValue === '') {
      setScoreErrors((prev: any) => ({
        ...prev,
        [subjectId]: 'نمره نمی‌تواند خالی باشد'
      }))
      return
    }

    if (typeof scoreValue !== 'number' || scoreValue < 0 || scoreValue > 20) {
      setScoreErrors((prev: any) => ({
        ...prev,
        [subjectId]: 'نمره باید بین 0 و 20 باشد'
      }))
      return
    }

    try {
      setSavingSubjectId(subjectId)

      const response = await fetch(
        `/api/students/${studentId}/scores/${subjectId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ score: scoreValue })
        }
      )

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to save score')
      }

      const result: ApiResponse<{
        message: string
        score: number
        gpa: number
      }> = await response.json()

      if (result.data) {
        setGPA(result.data.gpa)
        addToast('نمره با موفقیت ذخیره شد', 'success')
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save score'
      setScoreErrors((prev: any) => ({
        ...prev,
        [subjectId]: message
      }))
      addToast(message, 'error')
    } finally {
      setSavingSubjectId(null)
    }
  }

  // Handle PDF download
  const handleDownloadPDF = async () => {
    try {
      setDownloadingPDF(true)
      const response = await fetch(`/api/students/${studentId}/pdf`)

      if (!response.ok) {
        throw new Error('Failed to generate PDF')
      }

      // Create blob from response
      const blob = await response.blob()

      // Create download link
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `report-card-${student?.full_name?.replace(/\s+/g, '-')}-${studentId}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      addToast('کارنامه با موفقیت دانلود شد', 'success')
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to download PDF'
      addToast(message, 'error')
    } finally {
      setDownloadingPDF(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <Navigation />
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center h-96">
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
              <p className="mt-4 text-gray-600">درحال بارگذاری...</p>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (error || !student) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <Navigation />
        <div className="container mx-auto px-4 py-8">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6">
            <h2 className="text-lg font-semibold text-red-800 mb-2">خطا</h2>
            <p className="text-red-700 mb-4">{error || 'دانش‌آموز یافت نشد'}</p>
            <Link href="/classes">
              <Button variant="outline">
                بازگشت به لیست دانش‌آموزان
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <Navigation />

      <div className="container mx-auto px-4 py-8">
        {/* Breadcrumbs */}
        <div className="mb-6 flex items-center space-x-reverse space-x-2 text-sm text-gray-600">
          <Link href="/" className="hover:text-primary-600">
            صفحه اصلی
          </Link>
          <span>/</span>
          <Link href={`/majors/${student.class.major.name}`} className="hover:text-primary-600">
            {student.class.major.name}
          </Link>
          <span>/</span>
          <Link href={`/classes/${student.class_id}`} className="hover:text-primary-600">
            {student.class.name}
          </Link>
          <span>/</span>
          <span className="text-gray-900 font-medium">{student.full_name}</span>
        </div>

        {/* Student Information Card */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-4">
                {student.full_name}
              </h1>
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-gray-600">کد ملی</p>
                  <p className="text-lg font-medium text-gray-900">
                    {student.national_id || 'ثبت نشده'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">کلاس</p>
                  <p className="text-lg font-medium text-gray-900">
                    {student.class.name}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">رشته</p>
                  <p className="text-lg font-medium text-gray-900">
                    {student.class.major.name}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">پایه</p>
                  <p className="text-lg font-medium text-gray-900">
                    {student.class.grade.name}
                  </p>
                </div>
              </div>
            </div>

            {/* GPA Display */}
            <div className="flex items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100 rounded-lg p-6">
              <div className="text-center">
                <p className="text-sm text-primary-600 font-medium mb-2">معدل کلی</p>
                <p className="text-5xl font-bold text-primary-600 mb-2">
                  {formatGPA(gpa)}
                </p>
                <p className="text-sm text-primary-600">
                  از {formatPersianNumber(20)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Scores Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
            <h2 className="text-lg font-semibold text-gray-900">نمرات دروس</h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">
                    درس
                  </th>
                  <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">
                    ضریب
                  </th>
                  <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">
                    نمره
                  </th>
                  <th className="px-6 py-3 text-right text-sm font-semibold text-gray-900">
                    عملیات
                  </th>
                </tr>
              </thead>
              <tbody>
                {scores.map((scoreDetail, index) => (
                  <tr
                    key={scoreDetail.subject.id}
                    className={`border-b border-gray-200 ${
                      index % 2 === 0 ? 'bg-white' : 'bg-gray-50'
                    } hover:bg-primary-50 transition-colors`}
                  >
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {scoreDetail.subject.name}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {formatPersianNumber(Math.round(scoreDetail.subject.coefficient))}
                    </td>
                    <td className="px-6 py-4">
                      {scoreDetail.score === null ? (
                        <span className="text-red-600 font-medium text-sm">غایب</span>
                      ) : (
                        <div className="w-24">
                          <ScoreInput
                            value={scoreValues[scoreDetail.subject.id] ?? ''}
                            onChange={(value) =>
                              handleScoreChange(scoreDetail.subject.id, value)
                            }
                            error={scoreErrors[scoreDetail.subject.id]}
                            disabled={savingSubjectId === scoreDetail.subject.id}
                            min={0}
                            max={20}
                          />
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {scoreDetail.score === null ? (
                        <span className="text-gray-400 text-sm">-</span>
                      ) : (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            handleScoreSave(scoreDetail.subject.id)
                          }
                          loading={savingSubjectId === scoreDetail.subject.id}
                          disabled={
                            scoreValues[scoreDetail.subject.id] ===
                            scoreDetail.score
                          }
                        >
                          ذخیره
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {scores.length === 0 && (
            <div className="px-6 py-8 text-center text-gray-500">
              <p>هیچ درسی برای این دانش‌آموز ثبت نشده است</p>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex items-center space-x-reverse space-x-4">
          <Button
            variant="primary"
            onClick={handleDownloadPDF}
            loading={downloadingPDF}
          >
            دانلود کارنامه PDF
          </Button>
          <Link href={`/students/${studentId}/module-report`}>
            <Button variant="secondary">
              گزارش پودمانی
            </Button>
          </Link>
          <Link href={`/classes/${student.class_id}`}>
            <Button variant="outline">
              بازگشت
            </Button>
          </Link>
        </div>
      </div>
    </div>
  )
}
