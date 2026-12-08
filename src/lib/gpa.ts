import { Score, Subject, ScoreWithSubject, GPACalculationResult } from './types'
import { ValidationService, ValidationError } from './validation'

export class GPACalculator {
  /**
   * Calculate GPA using coefficient-based formula: sum(score × coefficient) / sum(coefficients)
   * Requirements: 3.3
   */
  static calculate(scores: ScoreWithSubject[]): number {
    const result = this.calculateDetailed(scores)
    return result.gpa
  }

  /**
   * Calculate GPA with detailed breakdown for reporting
   * Requirements: 3.3
   */
  static calculateDetailed(scores: ScoreWithSubject[]): GPACalculationResult {
    if (!Array.isArray(scores) || scores.length === 0) {
      return {
        gpa: 0,
        totalWeighted: 0,
        totalCoefficients: 0,
        validScoresCount: 0
      }
    }

    // Filter out invalid scores and validate data
    const validScores = scores.filter(score => {
      return score && 
             score.subject && 
             typeof score.score === 'number' && 
             typeof score.subject.coefficient === 'number' &&
             ValidationService.validateScore(score.score) &&
             score.subject.coefficient > 0
    })

    if (validScores.length === 0) {
      return {
        gpa: 0,
        totalWeighted: 0,
        totalCoefficients: 0,
        validScoresCount: 0
      }
    }

    const totalWeighted = validScores.reduce((sum, score) => 
      sum + (score.score * score.subject.coefficient), 0
    )
    
    const totalCoefficients = validScores.reduce((sum, score) => 
      sum + score.subject.coefficient, 0
    )
    
    const gpa = totalCoefficients > 0 ? Math.round((totalWeighted / totalCoefficients) * 100) / 100 : 0

    return {
      gpa,
      totalWeighted: Math.round(totalWeighted * 100) / 100,
      totalCoefficients: Math.round(totalCoefficients * 100) / 100,
      validScoresCount: validScores.length
    }
  }

  /**
   * Calculate real-time GPA when a score changes
   * This method efficiently recalculates GPA without requiring a full database query
   * Requirements: 3.3
   */
  static calculateWithScoreUpdate(
    currentScores: ScoreWithSubject[],
    updatedScore: { subject_id: number; score: number },
    subjects: Subject[]
  ): number {
    // Find the subject for the updated score
    const subject = subjects.find(s => s.id === updatedScore.subject_id)
    if (!subject) {
      throw new ValidationError('Subject not found for score update')
    }

    // Validate the new score
    if (!ValidationService.validateScore(updatedScore.score)) {
      throw new ValidationError('Invalid score value for GPA calculation')
    }

    // Create updated scores array
    const updatedScores = currentScores.map(score => {
      if (score.subject_id === updatedScore.subject_id) {
        return {
          ...score,
          score: updatedScore.score
        }
      }
      return score
    })

    // If this is a new score (not an update), add it
    const existingScoreIndex = currentScores.findIndex(s => s.subject_id === updatedScore.subject_id)
    if (existingScoreIndex === -1) {
      updatedScores.push({
        id: 0, // Temporary ID for calculation
        student_id: currentScores[0]?.student_id || 0,
        subject_id: updatedScore.subject_id,
        score: updatedScore.score,
        created_at: new Date(),
        subject
      })
    }

    return this.calculate(updatedScores)
  }

  /**
   * Validate subject-grade level compatibility before score entry
   * Requirements: 6.4
   */
  static validateSubjectGradeCompatibility(
    subjectId: number,
    studentGradeId: number,
    subjects: Subject[]
  ): boolean {
    const subject = subjects.find(s => s.id === subjectId)
    if (!subject) {
      return false
    }

    return subject.grade_id === studentGradeId
  }

  /**
   * Validate multiple subjects for grade level compatibility
   * Requirements: 6.4
   */
  static validateMultipleSubjectsGradeCompatibility(
    subjectIds: number[],
    studentGradeId: number,
    subjects: Subject[]
  ): { valid: boolean; invalidSubjects: number[] } {
    const invalidSubjects: number[] = []

    for (const subjectId of subjectIds) {
      if (!this.validateSubjectGradeCompatibility(subjectId, studentGradeId, subjects)) {
        invalidSubjects.push(subjectId)
      }
    }

    return {
      valid: invalidSubjects.length === 0,
      invalidSubjects
    }
  }

  /**
   * Get subjects available for a specific grade level
   * Requirements: 6.4
   */
  static getAvailableSubjectsForGrade(
    gradeId: number,
    allSubjects: Subject[]
  ): Subject[] {
    return allSubjects.filter(subject => subject.grade_id === gradeId)
  }

  /**
   * Calculate GPA projection with potential score changes
   * Useful for showing users how their GPA would change with different scores
   */
  static calculateProjectedGPA(
    currentScores: ScoreWithSubject[],
    projectedChanges: Array<{ subject_id: number; score: number }>,
    subjects: Subject[]
  ): { currentGPA: number; projectedGPA: number; difference: number } {
    const currentGPA = this.calculate(currentScores)

    // Apply all projected changes
    let projectedScores = [...currentScores]
    
    for (const change of projectedChanges) {
      const subject = subjects.find(s => s.id === change.subject_id)
      if (!subject) continue

      if (!ValidationService.validateScore(change.score)) continue

      const existingIndex = projectedScores.findIndex(s => s.subject_id === change.subject_id)
      
      if (existingIndex >= 0) {
        // Update existing score
        projectedScores[existingIndex] = {
          ...projectedScores[existingIndex],
          score: change.score
        }
      } else {
        // Add new score
        projectedScores.push({
          id: 0,
          student_id: currentScores[0]?.student_id || 0,
          subject_id: change.subject_id,
          score: change.score,
          created_at: new Date(),
          subject
        })
      }
    }

    const projectedGPA = this.calculate(projectedScores)
    const difference = Math.round((projectedGPA - currentGPA) * 100) / 100

    return {
      currentGPA,
      projectedGPA,
      difference
    }
  }
}