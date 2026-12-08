import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ApiResponse, Grade } from '@/lib/types'
import { withErrorHandler } from '@/lib/error-handler'

export const GET = withErrorHandler(async function(request: NextRequest) {
    const grades = await prisma.grade.findMany({
      include: {
        _count: {
          select: {
            classes: true
          }
        }
      },
      orderBy: {
        name: 'asc'
      }
    })

    const response: ApiResponse<Grade[]> = {
      success: true,
      data: grades
    }

    return NextResponse.json(response)
})