// Centralized API error handling

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public details?: any
  ) {
    super(message)
    this.name = 'ApiError'
  }

  static fromResponse(response: Response, data?: any): ApiError {
    const message = data?.error || data?.message || 'An error occurred'
    return new ApiError(response.status, message, data)
  }

  static isRetryable(statusCode: number): boolean {
    // Retry on network errors and server errors
    return statusCode >= 500 || statusCode === 408 || statusCode === 429
  }

  isRetryable(): boolean {
    return ApiError.isRetryable(this.statusCode)
  }

  getPersianMessage(): string {
    const messages: Record<number, string> = {
      400: 'درخواست نامعتبر است',
      401: 'احراز هویت ناموفق',
      403: 'دسترسی رد شد',
      404: 'منبع یافت نشد',
      409: 'تضاد در داده‌ها',
      422: 'داده‌های ارسالی نامعتبر است',
      429: 'تعداد درخواست‌ها بیش از حد است',
      500: 'خطای سرور',
      502: 'درگاه نامعتبر',
      503: 'سرویس در دسترس نیست',
      504: 'زمان انتظار سرور تمام شد',
    }

    return messages[this.statusCode] || this.message
  }
}

export async function handleApiResponse<T>(response: Response): Promise<T> {
  const data = await response.json()

  if (!response.ok) {
    throw ApiError.fromResponse(response, data)
  }

  return data
}
