import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ApiResponse, StudentDetail } from '@/lib/types'
import { ValidationService, ValidationError, NotFoundError } from '@/lib/validation'
import { withErrorHandler } from '@/lib/error-handler'

export const GET = withErrorHandler(async function(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
    const studentId = parseInt(params.id)

    if (!ValidationService.validatePositiveInteger(studentId)) {
      throw new ValidationError('Invalid student ID')
    }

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

    const response: ApiResponse<StudentDetail> = {
      success: true,
      data: student
    }

    return NextResponse.json(response)
})