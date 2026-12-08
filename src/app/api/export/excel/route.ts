import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { withErrorHandler } from '@/lib/error-handler'
import { ExcelService } from '@/lib/services/excel.service'
import { ValidationService, ValidationError } from '@/lib/validation'

export const GET = withErrorHandler(async function(request: NextRequest) {
  try {
    const classIdParam = request.nextUrl.searchParams.get('classId')

    if (!classIdParam) {
      throw new ValidationError('classId parameter is required')
    }

    const classId = parseInt(classIdParam, 10)

    if (!ValidationService.validatePositiveInteger(classId)) {
      throw new ValidationError('Invalid class ID')
    }

    // Verify class exists
    const classRecord = await prisma.class.findUnique({
      where: { id: classId }
    })

    if (!classRecord) {
      throw new ValidationError('Class not found')
    }

    // Get all students in the class with their scores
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

    if (students.length === 0) {
      throw new ValidationError('No students found in this class')
    }

    // Generate Excel file
    const buffer = ExcelService.generateExcelExport(students)

    // Return as downloadable file
    return new NextResponse(buffer, {
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="students_${classId}_${new Date().toISOString().split('T')[0]}.xlsx"`
      }
    })
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message
        },
        { status: 400 }
      )
    }

    return NextResponse.json(
      {
        success: false,
        error: 'Export failed'
      },
      { status: 500 }
    )
  }
})
