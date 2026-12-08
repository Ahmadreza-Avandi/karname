// Utility for handling optimistic updates in the UI

export interface OptimisticUpdateOptions<T> {
  onSuccess?: (data: T) => void
  onError?: (error: Error, rollback: () => void) => void
  onFinally?: () => void
}

export async function optimisticUpdate<T>(
  updateFn: () => Promise<T>,
  rollbackFn: () => void,
  options: OptimisticUpdateOptions<T> = {}
): Promise<T | null> {
  const { onSuccess, onError, onFinally } = options

  try {
    const result = await updateFn()
    onSuccess?.(result)
    return result
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error))
    rollbackFn()
    onError?.(err, rollbackFn)
    return null
  } finally {
    onFinally?.()
  }
}

// Hook-friendly version for React components
export function useOptimisticUpdate<T>(
  updateFn: () => Promise<T>,
  options: OptimisticUpdateOptions<T> = {}
) {
  return async (rollbackFn: () => void) => {
    return optimisticUpdate(updateFn, rollbackFn, options)
  }
}
