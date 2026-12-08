import { NextRequest, NextResponse } from 'next/server'
import { ApiResponse } from '@/lib/types'
import { ValidationService, ValidationError } from '@/lib/validation'
import { withErrorHandler } from '@/lib/error-handler'

export const POST = withErrorHandler(async function(request: NextRequest) {
    const body = await request.json()
    const { national_id } = body

    if (!national_id || typeof national_id !== 'string') {
      throw new ValidationError('National ID is required')
    }

    const isValid = ValidationService.validateNationalId(national_id)

    const response: ApiResponse<{ valid: boolean, message: string }> = {
      success: true,
      data: {
        valid: isValid,
        message: isValid ? 'National ID is valid' : 'National ID is invalid'
      }
    }

    return NextResponse.json(response)
})