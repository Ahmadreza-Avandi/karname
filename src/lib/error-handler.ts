import { NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { ValidationError, NotFoundError, DatabaseError } from './validation'
import { ApiResponse } from './types'

export class ApiErrorHandler {
  static handle(error: any): NextResponse {
    console.error('API Error:', error)

    // Handle custom validation errors
    if (error instanceof ValidationError) {
      const response: ApiResponse<never> = {
        success: false,
        error: error.message
      }
      return NextResponse.json(response, { status: 400 })
    }

    // Handle not found errors
    if (error instanceof NotFoundError) {
      const response: ApiResponse<never> = {
        success: false,
        error: error.message
      }
      return NextResponse.json(response, { status: 404 })
    }

    // Handle database errors
    if (error instanceof DatabaseError) {
      const response: ApiResponse<never> = {
        success: false,
        error: error.message
      }
      return NextResponse.json(response, { status: 500 })
    }

    // Handle Prisma errors
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      return this.handlePrismaError(error)
    }

    if (error instanceof Prisma.PrismaClientValidationError) {
      const response: ApiResponse<never> = {
        success: false,
        error: 'Invalid data provided'
      }
      return NextResponse.json(response, { status: 400 })
    }

    // Handle generic errors
    const response: ApiResponse<never> = {
      success: false,
      error: 'Internal server error'
    }
    return NextResponse.json(response, { status: 500 })
  }

  private static handlePrismaError(error: Prisma.PrismaClientKnownRequestError): NextResponse {
    let message = 'Database operation failed'
    let status = 500

    switch (error.code) {
      case 'P2002':
        // Unique constraint violation
        const target = error.meta?.target as string[]
        if (target?.includes('national_id')) {
          message = 'National ID already exists'
        } else if (target?.includes('student_id_subject_id')) {
          message = 'Score already exists for this student and subject'
        } else {
          message = 'Duplicate entry detected'
        }
        status = 409
        break

      case 'P2025':
        // Record not found
        message = 'Record not found'
        status = 404
        break

      case 'P2003':
        // Foreign key constraint violation
        message = 'Referenced record does not exist'
        status = 400
        break

      case 'P2014':
        // Required relation missing
        message = 'Required relationship is missing'
        status = 400
        break

      default:
        message = 'Database operation failed'
        status = 500
    }

    const response: ApiResponse<never> = {
      success: false,
      error: message
    }

    return NextResponse.json(response, { status })
  }
}

// Higher-order function to wrap API handlers with error handling
export function withErrorHandler<T extends any[], R>(
  handler: (...args: T) => Promise<NextResponse>
) {
  return async (...args: T): Promise<NextResponse> => {
    try {
      return await handler(...args)
    } catch (error) {
      return ApiErrorHandler.handle(error)
    }
  }
}