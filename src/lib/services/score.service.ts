import { prisma } from '../prisma'
import { ValidationService, ValidationError, NotFoundError, DatabaseError } from '../validation'
import { Score, ScoreDetail, Subject } from '../types'
import { GPACalculator } from '../gpa'

export class ScoreService {
  /**
   * Get score by student and subject
   */
  static async getByStudentAndSubject(studentId: number, subjectId: number): Promise<Score | null> {
    try {
      if (!ValidationService.validatePositiveInteger(studentId)) {
        throw new ValidationError('Invalid student ID')
      }

      if (!ValidationService.validatePositiveInteger(subjectId)) {
        throw new ValidationError('Invalid subject ID')
      }

      const score = await prisma.score.findUnique({
        where: {
          student_id_subject_id: {
            student_id: studentId,
            subject_id: subjectId
          }
        },
        include: {
          student: true,
          subject: true
        }
      })

      return score
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError('Failed to retrieve score')
    }
  }

  /**
   * Get all scores for a student with subject details
   */
  static async getByStudentId(studentId: number): Promise<ScoreDetail[]> {
    try {
      if (!ValidationService.validatePositiveInteger(studentId)) {
        throw new ValidationError('Invalid student ID')
      }

      // First get the student to find their grade level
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
        throw new NotFoundError('Student not found')
      }

      // Get all subjects for the student's grade level
      const subjects = await prisma.subject.findMany({
        where: { grade_id: student.class.grade.id },
        orderBy: { name: 'asc' }
      })

      // Get existing scores for the student
      const existingScores = await prisma.score.findMany({
        where: { student_id: studentId },
        include: { subject: true }
      })

      // Create a map of existing scores by subject ID
      const scoresMap = new Map(
        existingScores.map(score => [score.subject_id, score.score])
      )

      // Return all subjects with their scores (null if no score exists)
      const scoreDetails: ScoreDetail[] = subjects.map(subject => ({
        subject,
        score: scoresMap.get(subject.id) || null
      }))

      return scoreDetails
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to retrieve student scores')
    }
  }

  /**
   * Create or update a score
   */
  static async upsert(data: {
    student_id: number
    subject_id: number
    score: number
  }): Promise<Score> {
    try {
      // Use comprehensive validation that includes all constraints
      const validation = await ValidationService.validateScoreData(
        data.student_id,
        data.subject_id,
        data.score
      )

      if (!validation.isValid) {
        throw new ValidationError(validation.errors.join('; '))
      }

      const score = await prisma.score.upsert({
        where: {
          student_id_subject_id: {
            student_id: data.student_id,
            subject_id: data.subject_id
          }
        },
        update: {
          score: data.score
        },
        create: {
          student_id: data.student_id,
          subject_id: data.subject_id,
          score: data.score
        },
        include: {
          student: true,
          subject: true
        }
      })

      return score
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to save score')
    }
  }

  /**
   * Update multiple scores for a student
   */
  static async updateMultiple(
    studentId: number,
    scores: Array<{ subject_id: number; score: number }>
  ): Promise<Score[]> {
    try {
      if (!ValidationService.validatePositiveInteger(studentId)) {
        throw new ValidationError('Invalid student ID')
      }

      if (!Array.isArray(scores) || scores.length === 0) {
        throw new ValidationError('Scores array is required and cannot be empty')
      }

      // Validate all scores first
      for (const scoreData of scores) {
        if (!ValidationService.validatePositiveInteger(scoreData.subject_id)) {
          throw new ValidationError('Invalid subject ID in scores array')
        }
        if (!ValidationService.validateScore(scoreData.score)) {
          throw new ValidationError('All scores must be between 0 and 20')
        }
      }

      // Verify student exists and get their grade level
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
        throw new NotFoundError('Student not found')
      }

      // Verify all subjects exist and belong to the student's grade level
      const subjectIds = scores.map(s => s.subject_id)
      const subjects = await prisma.subject.findMany({
        where: { id: { in: subjectIds } }
      })

      if (subjects.length !== subjectIds.length) {
        throw new ValidationError('One or more subjects not found')
      }

      // Use GPACalculator to validate multiple subjects-grade compatibility (Requirement 6.4)
      const validation = GPACalculator.validateMultipleSubjectsGradeCompatibility(
        subjectIds, 
        student.class.grade.id, 
        subjects
      )
      
      if (!validation.valid) {
        throw new ValidationError(`Subjects with IDs ${validation.invalidSubjects.join(', ')} do not belong to student's grade level`)
      }

      // Use transaction to update all scores
      const updatedScores = await prisma.$transaction(
        scores.map(scoreData =>
          prisma.score.upsert({
            where: {
              student_id_subject_id: {
                student_id: studentId,
                subject_id: scoreData.subject_id
              }
            },
            update: {
              score: scoreData.score
            },
            create: {
              student_id: studentId,
              subject_id: scoreData.subject_id,
              score: scoreData.score
            },
            include: {
              student: true,
              subject: true
            }
          })
        )
      )

      return updatedScores
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to update multiple scores')
    }
  }

  /**
   * Delete a score
   */
  static async delete(studentId: number, subjectId: number): Promise<void> {
    try {
      if (!ValidationService.validatePositiveInteger(studentId)) {
        throw new ValidationError('Invalid student ID')
      }

      if (!ValidationService.validatePositiveInteger(subjectId)) {
        throw new ValidationError('Invalid subject ID')
      }

      // Check if score exists
      const existingScore = await prisma.score.findUnique({
        where: {
          student_id_subject_id: {
            student_id: studentId,
            subject_id: subjectId
          }
        }
      })

      if (!existingScore) {
        throw new NotFoundError('Score not found')
      }

      await prisma.score.delete({
        where: {
          student_id_subject_id: {
            student_id: studentId,
            subject_id: subjectId
          }
        }
      })
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to delete score')
    }
  }

  /**
   * Get scores by subject ID
   */
  static async getBySubjectId(subjectId: number): Promise<Score[]> {
    try {
      if (!ValidationService.validatePositiveInteger(subjectId)) {
        throw new ValidationError('Invalid subject ID')
      }

      const scores = await prisma.score.findMany({
        where: { subject_id: subjectId },
        include: {
          student: true,
          subject: true
        },
        orderBy: {
          student: {
            full_name: 'asc'
          }
        }
      })

      return scores
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError('Failed to retrieve scores by subject')
    }
  }

  /**
   * Get score statistics for a subject
   */
  static async getSubjectStatistics(subjectId: number): Promise<{
    count: number
    average: number
    highest: number
    lowest: number
  }> {
    try {
      if (!ValidationService.validatePositiveInteger(subjectId)) {
        throw new ValidationError('Invalid subject ID')
      }

      const scores = await prisma.score.findMany({
        where: { subject_id: subjectId },
        select: { score: true }
      })

      if (scores.length === 0) {
        return {
          count: 0,
          average: 0,
          highest: 0,
          lowest: 0
        }
      }

      const scoreValues = scores.map(s => s.score)
      const sum = scoreValues.reduce((acc, score) => acc + score, 0)
      const average = Math.round((sum / scoreValues.length) * 100) / 100

      return {
        count: scores.length,
        average,
        highest: Math.max(...scoreValues),
        lowest: Math.min(...scoreValues)
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError('Failed to calculate subject statistics')
    }
  }

  /**
   * Update score with real-time GPA calculation
   * Returns the updated score along with the new GPA
   * Requirements: 3.3 (real-time GPA updates)
   */
  static async updateWithGPACalculation(data: {
    student_id: number
    subject_id: number
    score: number
  }): Promise<{ score: Score; newGPA: number }> {
    try {
      // Get existing score to exclude from uniqueness check
      const existingScore = await this.getByStudentAndSubject(data.student_id, data.subject_id)
      
      // Use comprehensive validation that includes all constraints
      const validation = await ValidationService.validateScoreData(
        data.student_id,
        data.subject_id,
        data.score,
        existingScore?.id // Exclude existing score from uniqueness check
      )

      if (!validation.isValid) {
        throw new ValidationError(validation.errors.join('; '))
      }

      // Get current student scores for GPA calculation
      const currentScores = await prisma.score.findMany({
        where: { student_id: data.student_id },
        include: { subject: true }
      })

      // Get all subjects for the student's grade
      const student = await prisma.student.findUnique({
        where: { id: data.student_id },
        include: {
          class: {
            include: { grade: true }
          }
        }
      })

      if (!student) {
        throw new NotFoundError('Student not found')
      }

      const subjects = await prisma.subject.findMany({
        where: { grade_id: student.class.grade.id }
      })

      // Calculate new GPA with the updated score
      const newGPA = GPACalculator.calculateWithScoreUpdate(
        currentScores,
        { subject_id: data.subject_id, score: data.score },
        subjects
      )

      // Update the score in database directly (skip validation since we already validated)
      const updatedScore = await prisma.score.upsert({
        where: {
          student_id_subject_id: {
            student_id: data.student_id,
            subject_id: data.subject_id
          }
        },
        update: {
          score: data.score
        },
        create: {
          student_id: data.student_id,
          subject_id: data.subject_id,
          score: data.score
        },
        include: {
          student: true,
          subject: true
        }
      })

      return {
        score: updatedScore,
        newGPA
      }
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to update score with GPA calculation')
    }
  }

  /**
   * Get available subjects for a student's grade level
   * Requirements: 6.4 (subject-grade level compatibility)
   */
  static async getAvailableSubjectsForStudent(studentId: number): Promise<Subject[]> {
    try {
      if (!ValidationService.validatePositiveInteger(studentId)) {
        throw new ValidationError('Invalid student ID')
      }

      const student = await prisma.student.findUnique({
        where: { id: studentId },
        include: {
          class: {
            include: { grade: true }
          }
        }
      })

      if (!student) {
        throw new NotFoundError('Student not found')
      }

      const subjects = await prisma.subject.findMany({
        where: { grade_id: student.class.grade.id },
        orderBy: { name: 'asc' }
      })

      return subjects
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to retrieve available subjects for student')
    }
  }
}