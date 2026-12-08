import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ApiResponse, Class } from '@/lib/types'
import { ValidationService, ValidationError } from '@/lib/validation'
import { withErrorHandler } from '@/lib/error-handler'

export const GET = withErrorHandler(async function(request: NextRequest) {
    const { searchParams } = new URL(request.url)
    const majorIdParam = searchParams.get('major_id')
    const gradeIdParam = searchParams.get('grade_id')

    const whereClause: any = {}
    
    if (majorIdParam) {
      const majorId = parseInt(majorIdParam)
      if (!ValidationService.validatePositiveInteger(majorId)) {
        throw new ValidationError('Invalid major ID')
      }
      whereClause.major_id = majorId
    }
    
    if (gradeIdParam) {
      const gradeId = parseInt(gradeIdParam)
      if (!ValidationService.validatePositiveInteger(gradeId)) {
        throw new ValidationError('Invalid grade ID')
      }
      whereClause.grade_id = gradeId
    }

    const classes = await prisma.class.findMany({
      where: whereClause,
      include: {
        major: true,
        grade: true,
        _count: {
          select: {
            students: true
          }
        }
      },
      orderBy: [
        { grade: { name: 'asc' } },
        { name: 'asc' }
      ]
    })

    const response: ApiResponse<Class[]> = {
      success: true,
      data: classes
    }

    return NextResponse.json(response)
})