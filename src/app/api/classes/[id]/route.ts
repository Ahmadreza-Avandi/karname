import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ApiResponse, ClassInfo } from '@/lib/types'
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

    const classInfo = await prisma.class.findUnique({
      where: { id: classId },
      include: {
        major: true,
        grade: true,
        _count: {
          select: {
            students: true
          }
        }
      }
    })

    if (!classInfo) {
      throw new NotFoundError('Class not found')
    }

    const response: ApiResponse<ClassInfo> = {
      success: true,
      data: classInfo
    }

    return NextResponse.json(response)
})