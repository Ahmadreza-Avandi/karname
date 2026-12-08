import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ValidationService, ValidationError, NotFoundError } from '@/lib/validation'
import { withErrorHandler } from '@/lib/error-handler'
import { GPACalculator } from '@/lib/gpa'
import * as XLSX from 'xlsx'

export const GET = withErrorHandler(async function(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const classId = parseInt(params.id)

  if (!ValidationService.validatePositiveInteger(classId)) {
    throw new ValidationError('Invalid class ID')
  }

  try {
    // واکشی اطلاعات کلاس
    const classInfo = await prisma.class.findUnique({
      where: { id: classId },
      include: {
        major: true,
        grade: true
      }
    })

    if (!classInfo) {
      throw new NotFoundError('Class not found')
    }

    // واکشی دانش‌آموزان با نمرات
    const students = await prisma.student.findMany({
      where: { class_id: classId },
      include: {
        scores: {
          include: {
            subject: true
          }
        }
      },
      orderBy: { full_name: 'asc' }
    })

    // محاسبه معدل و رتبه برای هر دانش‌آموز
    const studentsWithGPA = students.map(student => ({
      ...student,
      gpa: GPACalculator.calculate(student.scores)
    }))

    // مرتب‌سازی بر اساس معدل برای محاسبه رتبه
    const sortedByGPA = [...studentsWithGPA].sort((a, b) => b.gpa - a.gpa)

    // اضافه کردن رتبه
    const studentsWithRank = studentsWithGPA.map(student => {
      const rank = sortedByGPA.findIndex(s => s.id === student.id) + 1
      return { ...student, classRank: rank }
    })

    // مرتب‌سازی بر اساس رتبه کلاسی
    const sortedStudents = studentsWithRank.sort((a, b) => a.classRank - b.classRank)

    // تهیه داده‌ها برای Excel (فقط ستون‌های مورد نیاز)
    const excelData = sortedStudents.map((student) => ({
      'رتبه کلاسی': student.classRank,
      'نام دانش‌آموز': student.full_name,
      'کد ملی': student.national_id || '',
      'معدل': student.gpa.toFixed(2)
    }))

    // ایجاد workbook
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.json_to_sheet(excelData)

    // تنظیم عرض ستون‌ها
    const columnWidths = [
      { wch: 12 }, // رتبه کلاسی
      { wch: 25 }, // نام دانش‌آموز
      { wch: 15 }, // کد ملی
      { wch: 10 }, // معدل
    ]

    worksheet['!cols'] = columnWidths

    // اضافه کردن worksheet به workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, `Class-${classId}`)

    // تولید buffer
    const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' })

    // نام فایل (فقط انگلیسی برای جلوگیری از خطا)
    const filename = `class-${classId}-students-${new Date().toISOString().split('T')[0]}.xlsx`

    return new NextResponse(excelBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      }
    })

  } catch (error) {
    console.error('Excel Export Error:', error)
    throw new Error('Failed to export Excel file: ' + (error instanceof Error ? error.message : 'Unknown error'))
  }
})