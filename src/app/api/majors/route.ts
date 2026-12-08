import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { ApiResponse, Major } from '@/lib/types'
import { withErrorHandler } from '@/lib/error-handler'

export const GET = withErrorHandler(async function(request: NextRequest) {
    const majors = await prisma.major.findMany({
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

    const response: ApiResponse<Major[]> = {
      success: true,
      data: majors
    }

    return NextResponse.json(response)
})