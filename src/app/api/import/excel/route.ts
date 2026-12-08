import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ApiResponse } from '@/lib/types'
import { withErrorHandler } from '@/lib/error-handler'
import { ValidationService, ValidationError, DatabaseError } from '@/lib/validation'
import * as XLSX from 'xlsx'

interface ImportResponse {
  imported: number
  skipped: number
  errors: string[]
}

// تابع پاک‌سازی کد ملی
function cleanNationalId(nationalId: any): string | null {
  if (!nationalId) return null
  return nationalId.toString().replace(/[^\d]/g, '')
}

// تابع پاک‌سازی نمره
function cleanScore(score: any): number | null {
  if (!score || score === '' || score === 'غ' || score === 'غ.') {
    return null
  }
  const numScore = parseFloat(score)
  return isNaN(numScore) ? null : numScore
}

// تابع پاک‌سازی نام
function cleanName(name: any): string {
  if (!name) return ''
  return name.toString().trim()
}

export const POST = withErrorHandler(async function(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const classId = parseInt(formData.get('classId') as string)

    if (!file) {
      throw new ValidationError('فایل Excel ارسال نشده')
    }

    if (!ValidationService.validatePositiveInteger(classId)) {
      throw new ValidationError('شناسه کلاس نامعتبر است')
    }

    // بررسی وجود کلاس
    const classInfo = await prisma.class.findUnique({
      where: { id: classId },
      include: { grade: true, major: true }
    })

    if (!classInfo) {
      throw new ValidationError('کلاس یافت نشد')
    }

    // خواندن فایل Excel
    const arrayBuffer = await file.arrayBuffer()
    const workbook = XLSX.read(arrayBuffer)
    
    if (workbook.SheetNames.length === 0) {
      throw new ValidationError('فایل Excel خالی است')
    }

    // خواندن اولین شیت
    const worksheet = workbook.Sheets[workbook.SheetNames[0]]
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
      header: 1,
      defval: ''
    })

    if (jsonData.length < 2) {
      throw new ValidationError('فایل Excel باید حداقل یک ردیف داده داشته باشد')
    }

    const headers = jsonData[0] as string[]
    const rows = jsonData.slice(1)

    // تشخیص ایندکس ستون‌ها
    const columnIndexes = {
      nationalId: headers.findIndex(h => h.includes('کد ملی') || h.includes('ملی')),
      firstName: headers.findIndex(h => h.includes('نام') && !h.includes('خانوادگی')),
      lastName: headers.findIndex(h => h.includes('نام خانوادگی') || h.includes('خانوادگی')),
      fullName: headers.findIndex(h => h.includes('نام و نام خانوادگی') || (h.includes('نام') && h.includes('خانوادگی')))
    }

    // یافتن ستون‌های نمرات (دروس)
    const subjectColumns: Array<{ index: number; name: string }> = []
    headers.forEach((header, index) => {
      if (index > Math.max(columnIndexes.nationalId, columnIndexes.firstName, columnIndexes.lastName, columnIndexes.fullName) && 
          header && header.trim() !== '' && 
          !header.includes('ردیف') && 
          !header.includes('پایه') && 
          !header.includes('رشته')) {
        subjectColumns.push({
          index: index,
          name: header.trim()
        })
      }
    })

    let imported = 0
    let skipped = 0
    const errors: string[] = []

    // پردازش هر ردیف
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i] as any[]
      
      try {
        // استخراج اطلاعات دانش‌آموز
        const nationalId = cleanNationalId(row[columnIndexes.nationalId])
        let fullName = ''

        if (columnIndexes.fullName >= 0 && row[columnIndexes.fullName]) {
          fullName = cleanName(row[columnIndexes.fullName])
        } else if (columnIndexes.firstName >= 0 && columnIndexes.lastName >= 0) {
          const firstName = cleanName(row[columnIndexes.firstName])
          const lastName = cleanName(row[columnIndexes.lastName])
          fullName = `${firstName} ${lastName}`.trim()
        }

        if (!fullName) {
          errors.push(`ردیف ${i + 2}: نام دانش‌آموز خالی است`)
          skipped++
          continue
        }

        // بررسی وجود دانش‌آموز با همین کد ملی در همین کلاس
        if (nationalId) {
          const existingStudent = await prisma.student.findFirst({
            where: { 
              national_id: nationalId,
              class_id: classId
            }
          })

          if (existingStudent) {
            skipped++
            continue
          }
        }

        // ایجاد دانش‌آموز
        const student = await prisma.student.create({
          data: {
            full_name: fullName,
            national_id: nationalId,
            class_id: classId
          }
        })

        // ثبت نمرات
        for (const subjectCol of subjectColumns) {
          const score = cleanScore(row[subjectCol.index])
          
          if (score !== null) {
            // یافتن یا ایجاد درس
            let subject = await prisma.subject.findFirst({
              where: { 
                name: subjectCol.name,
                grade_id: classInfo.grade_id
              }
            })

            if (!subject) {
              // ایجاد درس جدید
              const subjectCode = `${subjectCol.name.replace(/\s+/g, '_')}_${Date.now()}`.substring(0, 20)
              subject = await prisma.subject.create({
                data: {
                  name: subjectCol.name,
                  subject_code: subjectCode,
                  units: 1,
                  coefficient: 1.0,
                  grade_id: classInfo.grade_id
                }
              })
            }

            // ثبت نمره
            await prisma.score.create({
              data: {
                student_id: student.id,
                subject_id: subject.id,
                score: score
              }
            })
          }
        }

        imported++
      } catch (error) {
        console.error(`خطا در ردیف ${i + 2}:`, error)
        errors.push(`ردیف ${i + 2}: ${error instanceof Error ? error.message : 'خطای نامشخص'}`)
        skipped++
      }
    }

    const response: ApiResponse<ImportResponse> = {
      success: true,
      data: {
        imported,
        skipped,
        errors
      },
      message: `${imported} دانش‌آموز با موفقیت وارد شد`
    }

    return NextResponse.json(response)

  } catch (error) {
    console.error('Excel Import Error:', error)
    
    const response: ApiResponse<never> = {
      success: false,
      error: error instanceof Error ? error.message : 'خطا در ایمپورت فایل Excel'
    }
    
    return NextResponse.json(response, { status: 500 })
  }
})
