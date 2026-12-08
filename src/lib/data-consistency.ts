// Utilities for ensuring data consistency across operations

import { dataCache } from './cache'

export interface DataConsistencyOptions {
  invalidatePatterns?: string[]
  refetchPatterns?: string[]
}

export class DataConsistencyManager {
  static invalidateRelated(
    entityType: string,
    entityId?: number | string
  ): void {
    const pattern = entityId ? `${entityType}:${entityId}` : entityType
    dataCache.invalidate(pattern)
  }

  static invalidateMultiple(patterns: string[]): void {
    patterns.forEach((pattern) => {
      dataCache.invalidate(pattern)
    })
  }

  static getRelatedPatterns(entityType: string): string[] {
    // Define which cache patterns should be invalidated when an entity changes
    const patterns: Record<string, string[]> = {
      student: ['students', 'classes', 'scores', 'gpa'],
      score: ['scores', 'gpa', 'students'],
      class: ['classes', 'students', 'majors'],
      major: ['majors', 'classes'],
    }

    return patterns[entityType] || [entityType]
  }

  static invalidateOnMutation(
    entityType: string,
    mutationType: 'create' | 'update' | 'delete'
  ): void {
    const patterns = this.getRelatedPatterns(entityType)
    this.invalidateMultiple(patterns)
  }
}

// Helper function for API calls with automatic cache invalidation
export async function apiCallWithCacheInvalidation<T>(
  fn: () => Promise<T>,
  invalidatePatterns: string[] = []
): Promise<T> {
  const result = await fn()
  DataConsistencyManager.invalidateMultiple(invalidatePatterns)
  return result
}
