import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ValidationService, ValidationError, NotFoundError } from '@/lib/validation'
import { withErrorHandler } from '@/lib/error-handler'
import { PDFService, PDFGenerationError } from '@/lib/services/pdf.service'
import { GPACalculator } from '@/lib/gpa'

export const GET = withErrorHandler(async function(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const studentId = parseInt(params.id)

  if (!ValidationService.validatePositiveInteger(studentId)) {
    throw new ValidationError('Invalid student ID')
  }

  try {
    // Fetch student with all necessary data
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        class: {
          include: {
            major: true,
            grade: true
          }
        },
        scores: {
          include: {
            subject: true
          }
        }
      }
    })

    if (!student) {
      throw new NotFoundError('Student not found')
    }

    // Get all subjects for the student's grade and major (same logic as scores API)
    const majorCode = student.class.major.id === 1 ? 'NET' : 'MEC' // 1=شبکه, 2=مکاترونیک
    const gradeNumber = student.class.grade.id
    
    const allSubjects = await prisma.subject.findMany({
      where: {
        grade_id: student.class.grade.id,
        OR: [
          // Include subjects specific to the major
          {
            subject_code: {
              startsWith: `${majorCode}${gradeNumber}_`
            }
          },
          // Include common subjects (COM prefix)
          {
            subject_code: {
              startsWith: `COM${gradeNumber}_`
            }
          }
        ]
      },
      orderBy: {
        name: 'asc'
      }
    })

    // Get existing scores for the student
    const existingScores = student.scores

    // Prepare scores data - include all subjects, even those without scores
    const scores = allSubjects.map(subject => {
      const existingScore = existingScores.find(score => score.subject_id === subject.id)
      return {
        subject: {
          ...subject,
          coefficient: subject.coefficient || 1
        },
        score: existingScore ? existingScore.score : null
      }
    })

    // Calculate GPA from existing scores only
    const scoresWithValues = existingScores.filter(score => score.score !== null).map(score => ({
      ...score,
      subject: {
        ...score.subject,
        coefficient: score.subject.coefficient || 1
      }
    }))
    const gpa = GPACalculator.calculate(scoresWithValues)

    // Calculate class rank
    const classStudents = await prisma.student.findMany({
      where: { class_id: student.class_id },
      include: {
        scores: {
          include: {
            subject: true
          }
        }
      }
    })

    // Calculate GPA for all students and sort by GPA descending
    const studentsWithGPA = classStudents.map(s => ({
      id: s.id,
      gpa: GPACalculator.calculate(s.scores.map(score => ({
        ...score,
        subject: {
          ...score.subject,
          coefficient: score.subject.coefficient || 1
        }
      })))
    })).sort((a, b) => b.gpa - a.gpa)

    // Find current student's rank
    const classRank = studentsWithGPA.findIndex(s => s.id === studentId) + 1

    // Generate PDF using Puppeteer with Persian support
    const pdfBuffer = await PDFService.generateReportCardPDF(
      {
        id: student.id,
        full_name: student.full_name || '',
        national_id: student.national_id,
        class_id: student.class_id,
        created_at: student.created_at,
        class: {
          name: student.class.name,
          major: { name: student.class.major.name },
          grade: { name: student.class.grade.name }
        }
      },
      scores,
      gpa,
      classRank
    )

    // Return PDF as response
    const filename = `report-card-student-${studentId}.pdf`
    
    return new NextResponse(pdfBuffer as any, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-cache, no-store, must-revalidate'
      }
    })
  } catch (error) {
    console.error('PDF Generation Error:', error)
    
    if (error instanceof PDFGenerationError) {
      throw error
    }
    if (error instanceof ValidationError || error instanceof NotFoundError) {
      throw error
    }
    throw new Error('Failed to generate PDF report card: ' + (error instanceof Error ? error.message : 'Unknown error'))
  }
})
