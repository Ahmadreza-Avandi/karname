import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ValidationService, ValidationError, NotFoundError } from '@/lib/validation'
import { withErrorHandler } from '@/lib/error-handler'
import { PDFLibService } from '@/lib/services/pdflib-service'

export const GET = withErrorHandler(async function(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const studentId = parseInt(params.id)

  if (!ValidationService.validatePositiveInteger(studentId)) {
    throw new ValidationError('Invalid student ID')
  }

  // دریافت اطلاعات دانش‌آموز
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      class: {
        include: {
          major: true,
          grade: true
        }
      }
    }
  })

  if (!student) {
    throw new NotFoundError('Student not found')
  }

  // دریافت درس‌ها و پودمان‌های مربوط به پایه دانش‌آموز
  const subjects = await prisma.subject.findMany({
    where: {
      grade_id: student.class.grade_id
    },
    include: {
      modules: {
        orderBy: { module_number: 'asc' },
        include: {
          moduleScores: {
            where: { student_id: studentId }
          }
        }
      }
    },
    orderBy: { subject_code: 'asc' }
  })

  // آماده‌سازی داده‌ها برای PDF
  const reportData = {
    student: {
      id: student.id,
      full_name: student.full_name,
      national_id: student.national_id,
      class_name: student.class.name,
      grade_name: student.class.grade.name,
      major_name: student.class.major.name
    },
    subjects: subjects.map((subject, index) => {
      // تکمیل پودمان‌ها تا 5 عدد
      const modules = []
      for (let i = 1; i <= 5; i++) {
        const module = subject.modules.find(m => m.module_number === i)
        const moduleScore = module?.moduleScores[0]
        
        modules.push({
          module_number: i,
          module_name: module?.module_name || 'تعریف نشده',
          status: moduleScore?.status || 'IN_PROGRESS',
          score: moduleScore?.score || null,
          notes: moduleScore?.notes || null
        })
      }

      // محاسبه میانگین نمرات پودمان‌ها
      const validScores = modules.filter(m => m.score !== null).map(m => m.score!)
      const averageScore = validScores.length > 0 
        ? validScores.reduce((sum, score) => sum + score, 0) / validScores.length 
        : null

      // تعیین نتیجه
      let result = 'ارزیابی نشده'
      let resultClass = ''
      if (averageScore !== null) {
        if (averageScore >= 17) {
          result = `عالی (${averageScore.toFixed(1)})`
          resultClass = 'excellent'
        } else if (averageScore >= 14) {
          result = `خوب (${averageScore.toFixed(1)})`
          resultClass = 'good'
        } else if (averageScore >= 12) {
          result = `قابل قبول (${averageScore.toFixed(1)})`
          resultClass = 'acceptable'
        } else {
          result = `نیاز به تلاش بیشتر (${averageScore.toFixed(1)})`
          resultClass = 'needs-work'
        }
      }

      return {
        row_number: index + 1,
        subject_code: subject.subject_code,
        subject_name: subject.name,
        units: subject.units,
        modules,
        result,
        resultClass,
        averageScore
      }
    })
  }

  // تولید PDF با pdf-lib و پشتیبانی فارسی
  try {
    const pdfBuffer = await PDFLibService.generateModuleReportPDF(reportData)

    // بازگشت PDF به عنوان پاسخ
    const filename = `module-report-student-${studentId}.pdf`
    
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      }
    })
  } catch (error) {
    console.error('PDF Generation Error:', error)
    throw new Error('Failed to generate module PDF report: ' + (error instanceof Error ? error.message : 'Unknown error'))
  }
})