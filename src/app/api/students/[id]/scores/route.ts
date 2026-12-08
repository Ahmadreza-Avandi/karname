import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ApiResponse, ScoreDetail } from '@/lib/types'
import { GPACalculator } from '@/lib/gpa'
import { ValidationService, ValidationError, NotFoundError } from '@/lib/validation'
import { withErrorHandler } from '@/lib/error-handler'
import { ScoreService } from '@/lib/services/score.service'

export const GET = withErrorHandler(async function(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
    const studentId = parseInt(params.id)

    if (!ValidationService.validatePositiveInteger(studentId)) {
      throw new ValidationError('Invalid student ID')
    }

    // Get student to verify existence and get grade_id and major_id
    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        class: {
          include: {
            grade: true,
            major: true
          }
        }
      }
    })

    if (!student) {
      throw new NotFoundError('Student not found')
    }

    // Get all subjects for the student's grade and major
    // Filter subjects based on major using subject_code pattern
    const majorCode = student.class.major.id === 1 ? 'NET' : 'MEC' // 1=شبکه, 2=مکاترونیک
    const gradeNumber = student.class.grade.id
    
    const subjects = await prisma.subject.findMany({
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
    const existingScores = await prisma.score.findMany({
      where: {
        student_id: studentId
      },
      include: {
        subject: true
      }
    })

    // Create score details array with all subjects
    const scoreDetails: ScoreDetail[] = subjects.map(subject => {
      const existingScore = existingScores.find(score => score.subject_id === subject.id)
      return {
        subject,
        score: existingScore ? existingScore.score : null
      }
    })

    // Calculate GPA from existing scores
    const scoresWithValues = existingScores.filter(score => score.score !== null)
    const gpa = GPACalculator.calculate(scoresWithValues)

    const response: ApiResponse<{ scores: ScoreDetail[], gpa: number }> = {
      success: true,
      data: {
        scores: scoreDetails,
        gpa
      }
    }

    return NextResponse.json(response)
})

export const POST = withErrorHandler(async function(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
    const studentId = parseInt(params.id)

    if (!ValidationService.validatePositiveInteger(studentId)) {
      throw new ValidationError('Invalid student ID')
    }

    const body = await request.json()
    const { scores } = body

    if (!Array.isArray(scores)) {
      throw new ValidationError('Scores must be an array')
    }

    // Use ScoreService to update multiple scores with validation and GPA calculation
    // This automatically handles subject-grade compatibility validation (Requirement 6.4)
    await ScoreService.updateMultiple(studentId, scores)

    // Get updated GPA after score changes (Requirement 3.3 - real-time GPA updates)
    const updatedStudent = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        scores: {
          include: {
            subject: true
          }
        }
      }
    })

    const newGPA = updatedStudent ? GPACalculator.calculate(updatedStudent.scores) : 0

    const response: ApiResponse<{ message: string; gpa: number }> = {
      success: true,
      data: { 
        message: 'Scores updated successfully',
        gpa: newGPA
      }
    }

    return NextResponse.json(response)
})