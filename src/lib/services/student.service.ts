import { prisma } from '../prisma'
import { ValidationService, ValidationError, NotFoundError, DatabaseError } from '../validation'
import { Student, StudentWithScores, StudentDetail, Subject } from '../types'
import { GPACalculator } from '../gpa'

export class StudentService {
  /**
   * Get student by ID with optional class information
   */
  static async getById(id: number, includeClass: boolean = false): Promise<Student | StudentDetail | null> {
    try {
      if (!ValidationService.validatePositiveInteger(id)) {
        throw new ValidationError('Invalid student ID')
      }

      const student = await prisma.student.findUnique({
        where: { id },
        include: includeClass ? {
          class: {
            include: {
              major: true,
              grade: true
            }
          }
        } : undefined
      })

      return student
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError('Failed to retrieve student')
    }
  }

  /**
   * Get student with scores and calculated GPA
   */
  static async getWithScores(id: number): Promise<StudentWithScores | null> {
    try {
      if (!ValidationService.validatePositiveInteger(id)) {
        throw new ValidationError('Invalid student ID')
      }

      const student = await prisma.student.findUnique({
        where: { id },
        include: {
          class: true,
          scores: {
            include: {
              subject: true
            }
          }
        }
      })

      if (!student) {
        return null
      }

      const gpa = GPACalculator.calculate(student.scores)

      return {
        ...student,
        gpa
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError('Failed to retrieve student with scores')
    }
  }

  /**
   * Create a new student
   */
  static async create(data: {
    full_name: string
    national_id?: string | null
    class_id: number
  }): Promise<Student> {
    try {
      // Validate input data
      if (!ValidationService.validateRequiredString(data.full_name, 1, 200)) {
        throw new ValidationError('Full name is required and must be between 1-200 characters')
      }

      if (!ValidationService.validatePositiveInteger(data.class_id)) {
        throw new ValidationError('Invalid class ID')
      }

      if (data.national_id && !ValidationService.validateNationalId(data.national_id)) {
        throw new ValidationError('Invalid national ID format')
      }

      // Check if national ID is unique using the new validation method
      if (data.national_id) {
        const isUniqueNationalId = await ValidationService.validateUniqueNationalId(data.national_id)
        if (!isUniqueNationalId) {
          throw new ValidationError('National ID is already in use')
        }
      }

      // Check if class exists
      const classExists = await prisma.class.findUnique({
        where: { id: data.class_id }
      })

      if (!classExists) {
        throw new ValidationError('Class does not exist')
      }

      const student = await prisma.student.create({
        data: {
          full_name: data.full_name.trim(),
          national_id: data.national_id?.trim() || null,
          class_id: data.class_id
        }
      })

      return student
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError('Failed to create student')
    }
  }

  /**
   * Update student information
   */
  static async update(id: number, data: {
    full_name?: string
    national_id?: string | null
    class_id?: number
  }): Promise<Student> {
    try {
      if (!ValidationService.validatePositiveInteger(id)) {
        throw new ValidationError('Invalid student ID')
      }

      // Validate input data
      if (data.full_name !== undefined && !ValidationService.validateRequiredString(data.full_name, 1, 200)) {
        throw new ValidationError('Full name must be between 1-200 characters')
      }

      if (data.class_id !== undefined && !ValidationService.validatePositiveInteger(data.class_id)) {
        throw new ValidationError('Invalid class ID')
      }

      if (data.national_id && !ValidationService.validateNationalId(data.national_id)) {
        throw new ValidationError('Invalid national ID format')
      }

      // Check if student exists
      const existingStudent = await prisma.student.findUnique({
        where: { id }
      })

      if (!existingStudent) {
        throw new NotFoundError('Student not found')
      }

      // Check if national ID is unique using the new validation method (excluding current student)
      if (data.national_id) {
        const isUniqueNationalId = await ValidationService.validateUniqueNationalId(data.national_id, id)
        if (!isUniqueNationalId) {
          throw new ValidationError('National ID is already in use')
        }
      }

      // Check if new class exists (if class_id is being updated)
      if (data.class_id && data.class_id !== existingStudent.class_id) {
        const classExists = await prisma.class.findUnique({
          where: { id: data.class_id }
        })

        if (!classExists) {
          throw new ValidationError('Class does not exist')
        }
      }

      const updateData: any = {}
      if (data.full_name !== undefined) updateData.full_name = data.full_name.trim()
      if (data.national_id !== undefined) updateData.national_id = data.national_id?.trim() || null
      if (data.class_id !== undefined) updateData.class_id = data.class_id

      const student = await prisma.student.update({
        where: { id },
        data: updateData
      })

      return student
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to update student')
    }
  }

  /**
   * Delete a student
   */
  static async delete(id: number): Promise<void> {
    try {
      if (!ValidationService.validatePositiveInteger(id)) {
        throw new ValidationError('Invalid student ID')
      }

      // Check if student exists
      const existingStudent = await prisma.student.findUnique({
        where: { id }
      })

      if (!existingStudent) {
        throw new NotFoundError('Student not found')
      }

      await prisma.student.delete({
        where: { id }
      })
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to delete student')
    }
  }

  /**
   * Get students by class ID with pagination
   */
  static async getByClassId(
    classId: number,
    options: {
      page?: number
      pageSize?: number
      search?: string
    } = {}
  ): Promise<{
    students: StudentWithScores[]
    total: number
    page: number
    pageSize: number
    totalPages: number
  }> {
    try {
      if (!ValidationService.validatePositiveInteger(classId)) {
        throw new ValidationError('Invalid class ID')
      }

      const page = Math.max(1, options.page || 1)
      const pageSize = Math.min(100, Math.max(1, options.pageSize || 20))
      const skip = (page - 1) * pageSize

      const where: any = { class_id: classId }
      
      if (options.search) {
        where.OR = [
          { full_name: { contains: options.search } },
          { national_id: { contains: options.search } }
        ]
      }

      const [students, total] = await Promise.all([
        prisma.student.findMany({
          where,
          include: {
            class: true,
            scores: {
              include: {
                subject: true
              }
            }
          },
          skip,
          take: pageSize,
          orderBy: { full_name: 'asc' }
        }),
        prisma.student.count({ where })
      ])

      const studentsWithGPA = students.map(student => ({
        ...student,
        gpa: GPACalculator.calculate(student.scores)
      }))

      return {
        students: studentsWithGPA,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize)
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError('Failed to retrieve students by class')
    }
  }

  /**
   * Check if national ID is already in use by another student
   */
  static async isNationalIdTaken(nationalId: string, excludeStudentId?: number): Promise<boolean> {
    try {
      if (!nationalId) return false

      const where: any = { national_id: nationalId }
      if (excludeStudentId) {
        where.id = { not: excludeStudentId }
      }

      const existingStudent = await prisma.student.findFirst({ where })
      return !!existingStudent
    } catch (error) {
      throw new DatabaseError('Failed to check national ID availability')
    }
  }
}