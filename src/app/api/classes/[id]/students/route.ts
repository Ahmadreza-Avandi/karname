import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ApiResponse, StudentWithScores, Subject, ClassInfo } from '@/lib/types'
import { GPACalculator } from '@/lib/gpa'
import { ValidationService, ValidationError, NotFoundError } from '@/lib/validation'
import { withErrorHandler } from '@/lib/error-handler'

export const GET = withErrorHandler(async function(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
    const classId = parseInt(params.id)

    if (!ValidationService.validatePositiveInteger(classId)) {
      throw new ValidationError('Invalid class ID')
    }

    // Get class info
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

    // Get subjects for this grade
    const subjects = await prisma.subject.findMany({
      where: {
        grade_id: classInfo.grade_id
      },
      orderBy: {
        name: 'asc'
      }
    })

    // Get students with their scores
    const students = await prisma.student.findMany({
      where: {
        class_id: classId
      },
      include: {
        scores: {
          include: {
            subject: true
          }
        }
      },
      orderBy: {
        full_name: 'asc'
      }
    })

    // Calculate GPA for each student
    const studentsWithGPA: StudentWithScores[] = students.map(student => {
      const gpa = GPACalculator.calculate(student.scores)
      return {
        ...student,
        gpa
      }
    })

    const response: ApiResponse<{
      students: StudentWithScores[]
      subjects: Subject[]
      classInfo: ClassInfo
    }> = {
      success: true,
      data: {
        students: studentsWithGPA,
        subjects,
        classInfo
      }
    }

    return NextResponse.json(response)
})