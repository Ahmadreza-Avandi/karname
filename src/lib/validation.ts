import { prisma } from './prisma'

export class ValidationService {
  /**
   * Validates Iranian national ID format and checksum
   * @param nationalId - The national ID to validate
   * @returns boolean indicating if the national ID is valid
   */
  static validateNationalId(nationalId: string): boolean {
    if (!nationalId || typeof nationalId !== 'string') {
      return false
    }

    // Remove any non-digit characters
    const cleanId = nationalId.replace(/\D/g, '')

    // Must be exactly 10 digits
    if (cleanId.length !== 10) {
      return false
    }

    // Check for invalid patterns (all same digits)
    if (/^(\d)\1{9}$/.test(cleanId)) {
      return false
    }

    // Calculate checksum using Iranian national ID algorithm
    const digits = cleanId.split('').map(Number)
    const checkDigit = digits[9]
    
    let sum = 0
    for (let i = 0; i < 9; i++) {
      sum += digits[i] * (10 - i)
    }

    const remainder = sum % 11
    const expectedCheckDigit = remainder < 2 ? remainder : 11 - remainder

    return checkDigit === expectedCheckDigit
  }

  /**
   * Validates score value (must be between 0 and 20)
   * @param score - The score to validate
   * @returns boolean indicating if the score is valid
   */
  static validateScore(score: number): boolean {
    return (
      typeof score === 'number' &&
      Number.isFinite(score) &&
      score >= 0 &&
      score <= 20
    )
  }

  /**
   * Validates if a value is a positive integer
   * @param value - The value to validate
   * @returns boolean indicating if the value is a positive integer
   */
  static validatePositiveInteger(value: any): boolean {
    return (
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value > 0
    )
  }

  /**
   * Validates required string field
   * @param value - The value to validate
   * @param minLength - Minimum length (default: 1)
   * @param maxLength - Maximum length (optional)
   * @returns boolean indicating if the string is valid
   */
  static validateRequiredString(
    value: any, 
    minLength: number = 1, 
    maxLength?: number
  ): boolean {
    if (typeof value !== 'string' || value.trim().length < minLength) {
      return false
    }

    if (maxLength && value.trim().length > maxLength) {
      return false
    }

    return true
  }

  /**
   * Validates that a student-subject pair doesn't already have a score
   * @param studentId - The student ID
   * @param subjectId - The subject ID
   * @param excludeScoreId - Optional score ID to exclude from check (for updates)
   * @returns Promise<boolean> indicating if the combination is valid (doesn't exist)
   */
  static async validateUniqueStudentSubject(
    studentId: number, 
    subjectId: number, 
    excludeScoreId?: number
  ): Promise<boolean> {
    try {
      const existingScore = await prisma.score.findFirst({
        where: {
          student_id: studentId,
          subject_id: subjectId,
          ...(excludeScoreId && { id: { not: excludeScoreId } })
        }
      })

      return existingScore === null
    } catch (error) {
      // If there's a database error, we should be conservative and return false
      console.error('Error validating unique student-subject pair:', error)
      return false
    }
  }

  /**
   * Validates that a student exists and belongs to the correct grade for the subject
   * @param studentId - The student ID
   * @param subjectId - The subject ID
   * @returns Promise<boolean> indicating if the student-subject combination is valid
   */
  static async validateStudentSubjectCompatibility(
    studentId: number, 
    subjectId: number
  ): Promise<boolean> {
    try {
      const student = await prisma.student.findUnique({
        where: { id: studentId },
        include: {
          class: {
            include: {
              grade: true
            }
          }
        }
      })

      if (!student) {
        return false
      }

      const subject = await prisma.subject.findUnique({
        where: { id: subjectId }
      })

      if (!subject) {
        return false
      }

      // Check if the subject belongs to the same grade as the student's class
      return student.class.grade.id === subject.grade_id
    } catch (error) {
      console.error('Error validating student-subject compatibility:', error)
      return false
    }
  }

  /**
   * Validates that a national ID is unique in the database
   * @param nationalId - The national ID to check
   * @param excludeStudentId - Optional student ID to exclude from check (for updates)
   * @returns Promise<boolean> indicating if the national ID is unique
   */
  static async validateUniqueNationalId(
    nationalId: string, 
    excludeStudentId?: number
  ): Promise<boolean> {
    if (!nationalId) {
      return true // National ID is optional
    }

    try {
      const existingStudent = await prisma.student.findFirst({
        where: {
          national_id: nationalId,
          ...(excludeStudentId && { id: { not: excludeStudentId } })
        }
      })

      return existingStudent === null
    } catch (error) {
      console.error('Error validating unique national ID:', error)
      return false
    }
  }

  /**
   * Comprehensive validation for score creation/update
   * @param studentId - The student ID
   * @param subjectId - The subject ID
   * @param score - The score value
   * @param excludeScoreId - Optional score ID to exclude from uniqueness check
   * @returns Promise<ValidationResult> with validation results
   */
  static async validateScoreData(
    studentId: number,
    subjectId: number,
    score: number,
    excludeScoreId?: number
  ): Promise<ValidationResult> {
    const errors: string[] = []

    // Validate basic data types
    if (!this.validatePositiveInteger(studentId)) {
      errors.push('Invalid student ID')
    }

    if (!this.validatePositiveInteger(subjectId)) {
      errors.push('Invalid subject ID')
    }

    if (!this.validateScore(score)) {
      errors.push('Score must be between 0 and 20')
    }

    // If basic validation fails, return early
    if (errors.length > 0) {
      return { isValid: false, errors }
    }

    // Validate database constraints
    try {
      const [isUnique, isCompatible] = await Promise.all([
        this.validateUniqueStudentSubject(studentId, subjectId, excludeScoreId),
        this.validateStudentSubjectCompatibility(studentId, subjectId)
      ])

      if (!isUnique) {
        errors.push('A score already exists for this student and subject')
      }

      if (!isCompatible) {
        errors.push('Student and subject are not compatible (different grade levels)')
      }
    } catch (error) {
      errors.push('Database validation failed')
    }

    return {
      isValid: errors.length === 0,
      errors
    }
  }
}

export interface ValidationResult {
  isValid: boolean
  errors: string[]
}

// Custom error classes
export class ValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ValidationError'
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'NotFoundError'
  }
}

export class DatabaseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DatabaseError'
  }
}