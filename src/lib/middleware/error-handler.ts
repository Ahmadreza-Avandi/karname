import { NextResponse, NextRequest } from 'next/server'
import { ApiError } from '@/lib/api-error'
import { Prisma } from '@prisma/client'

export interface ApiErrorResponse {
  success: false
  error: string
  statusCode: number
  details?: any
}

export function createErrorResponse(
  error: unknown,
  statusCode: number = 500
): NextResponse<ApiErrorResponse> {
  let message = 'خطای سیستم'
  let details: any = undefined

  if (error instanceof ApiError) {
    message = error.getPersianMessage()
    statusCode = error.statusCode
    details = error.details
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    ;({ message, statusCode, details } = handlePrismaError(error))
  } else if (error instanceof Prisma.PrismaClientValidationError) {
    message = 'داده‌های ارسالی نامعتبر است'
    statusCode = 422
  } else if (error instanceof Error) {
    message = error.message
  }

  console.error('API Error:', error)

  return NextResponse.json(
    {
      success: false,
      error: message,
      statusCode,
      ...(process.env.NODE_ENV === 'development' && { details }),
    },
    { status: statusCode }
  )
}

function handlePrismaError(
  error: Prisma.PrismaClientKnownRequestError
): { message: string; statusCode: number; details?: any } {
  switch (error.code) {
    case 'P2002':
      return {
        message: 'این رکورد قبلاً وجود دارد',
        statusCode: 409,
        details: error.meta,
      }
    case 'P2025':
      return {
        message: 'رکورد مورد نظر یافت نشد',
        statusCode: 404,
      }
    case 'P2003':
      return {
        message: 'رکورد مرتبط یافت نشد',
        statusCode: 400,
        details: error.meta,
      }
    case 'P2014':
      return {
        message: 'رابطه مورد نیاز وجود ندارد',
        statusCode: 400,
      }
    default:
      return {
        message: 'خطا در عملیات پایگاه داده',
        statusCode: 500,
      }
  }
}

export function withErrorHandler<T extends any[], R>(
  handler: (...args: T) => Promise<NextResponse<R>>
) {
  return async (...args: T): Promise<NextResponse> => {
    try {
      return await handler(...args)
    } catch (error) {
      return createErrorResponse(error)
    }
  }
}
