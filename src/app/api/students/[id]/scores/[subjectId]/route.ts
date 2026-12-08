import { NextRequest, NextResponse } from 'next/server'
import { ApiResponse } from '@/lib/types'
import { ValidationService, ValidationError } from '@/lib/validation'
import { withErrorHandler } from '@/lib/error-handler'
import { ScoreService } from '@/lib/services/score.service'

/**
 * Update a single score with real-time GPA calculation
 * Requirements: 3.3 (real-time GPA updates), 6.4 (subject-grade compatibility)
 */
export const PUT = withErrorHandler(async function(
  request: NextRequest,
  { params }: { params: { id: string; subjectId: string } }
) {
    const studentId = parseInt(params.id)
    const subjectId = parseInt(params.subjectId)

    if (!ValidationService.validatePositiveInteger(studentId)) {
      throw new ValidationError('Invalid student ID')
    }

    if (!ValidationService.validatePositiveInteger(subjectId)) {
      throw new ValidationError('Invalid subject ID')
    }

    const body = await request.json()
    const { score } = body

    if (!ValidationService.validateScore(score)) {
      throw new ValidationError('Score must be between 0 and 20')
    }

    // Use ScoreService to update score with real-time GPA calculation
    const result = await ScoreService.updateWithGPACalculation({
      student_id: studentId,
      subject_id: subjectId,
      score: score
    })

    const response: ApiResponse<{ 
      message: string
      score: number
      gpa: number 
    }> = {
      success: true,
      data: { 
        message: 'Score updated successfully',
        score: result.score.score,
        gpa: result.newGPA
      }
    }

    return NextResponse.json(response)
})

/**
 * Delete a score
 */
export const DELETE = withErrorHandler(async function(
  request: NextRequest,
  { params }: { params: { id: string; subjectId: string } }
) {
    const studentId = parseInt(params.id)
    const subjectId = parseInt(params.subjectId)

    if (!ValidationService.validatePositiveInteger(studentId)) {
      throw new ValidationError('Invalid student ID')
    }

    if (!ValidationService.validatePositiveInteger(subjectId)) {
      throw new ValidationError('Invalid subject ID')
    }

    await ScoreService.delete(studentId, subjectId)

    const response: ApiResponse<{ message: string }> = {
      success: true,
      data: { message: 'Score deleted successfully' }
    }

    return NextResponse.json(response)
})