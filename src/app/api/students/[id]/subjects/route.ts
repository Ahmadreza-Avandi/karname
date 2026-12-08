import { NextRequest, NextResponse } from 'next/server'
import { ApiResponse, Subject } from '@/lib/types'
import { ValidationService, ValidationError } from '@/lib/validation'
import { withErrorHandler } from '@/lib/error-handler'
import { ScoreService } from '@/lib/services/score.service'

/**
 * Get available subjects for a student's grade level
 * Requirements: 6.4 (subject-grade level compatibility)
 */
export const GET = withErrorHandler(async function(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
    const studentId = parseInt(params.id)

    if (!ValidationService.validatePositiveInteger(studentId)) {
      throw new ValidationError('Invalid student ID')
    }

    const subjects = await ScoreService.getAvailableSubjectsForStudent(studentId)

    const response: ApiResponse<{ subjects: Subject[] }> = {
      success: true,
      data: { subjects }
    }

    return NextResponse.json(response)
})