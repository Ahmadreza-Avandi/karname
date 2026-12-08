import { prisma } from '../prisma'
import { ValidationService, ValidationError, NotFoundError, DatabaseError } from '../validation'
import { Class, ClassInfo, GradeWithClasses, StudentWithScores } from '../types'
import { GPACalculator } from '../gpa'

export class ClassService {
  /**
   * Get class by ID with optional relations
   */
  static async getById(
    id: number,
    includeRelations: boolean = false
  ): Promise<Class | ClassInfo | null> {
    try {
      if (!ValidationService.validatePositiveInteger(id)) {
        throw new ValidationError('Invalid class ID')
      }

      const classData = await prisma.class.findUnique({
        where: { id },
        include: includeRelations ? {
          major: true,
          grade: true,
          _count: {
            select: { students: true }
          }
        } : {
          _count: { 
        
            select: { students: true }
          }
        }
      })

      return classData
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError('Failed to retrieve class')
    }
  }

  /**
   * Get all classes with student counts
   */
  static async getAll(): Promise<Class[]> {
    try {
      const classes = await prisma.class.findMany({
        include: {
          major: true,
          grade: true,
          _count: {
            select: { students: true }
          }
        },
        orderBy: [
          { major: { name: 'asc' } },
          { grade: { name: 'asc' } },
          { name: 'asc' }
        ]
      })

      return classes
    } catch (error) {
      throw new DatabaseError('Failed to retrieve classes')
    }
  }

  /**
   * Get classes by major ID organized by grades
   */
  static async getByMajorId(majorId: number): Promise<GradeWithClasses[]> {
    try {
      if (!ValidationService.validatePositiveInteger(majorId)) {
        throw new ValidationError('Invalid major ID')
      }

      // Verify major exists
      const major = await prisma.major.findUnique({
        where: { id: majorId }
      })

      if (!major) {
        throw new NotFoundError('Major not found')
      }

      const grades = await prisma.grade.findMany({
        include: {
          classes: {
            where: { major_id: majorId },
            include: {
              _count: {
                select: { students: true }
              }
            },
            orderBy: { name: 'asc' }
          }
        },
        orderBy: { name: 'asc' }
      })

      // Filter out grades that have no classes for this major
      const gradesWithClasses = grades.filter(grade => grade.classes.length > 0)

      return gradesWithClasses
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to retrieve classes by major')
    }
  }

  /**
   * Create a new class
   */
  static async create(data: {
    name: string
    major_id: number
    grade_id: number
  }): Promise<Class> {
    try {
      // Validate input data
      if (!ValidationService.validateRequiredString(data.name, 1, 100)) {
        throw new ValidationError('Class name is required and must be between 1-100 characters')
      }

      if (!ValidationService.validatePositiveInteger(data.major_id)) {
        throw new ValidationError('Invalid major ID')
      }

      if (!ValidationService.validatePositiveInteger(data.grade_id)) {
        throw new ValidationError('Invalid grade ID')
      }

      // Verify major and grade exist
      const [major, grade] = await Promise.all([
        prisma.major.findUnique({ where: { id: data.major_id } }),
        prisma.grade.findUnique({ where: { id: data.grade_id } })
      ])

      if (!major) {
        throw new ValidationError('Major does not exist')
      }

      if (!grade) {
        throw new ValidationError('Grade does not exist')
      }

      const classData = await prisma.class.create({
        data: {
          name: data.name.trim(),
          major_id: data.major_id,
          grade_id: data.grade_id
        },
        include: {
          major: true,
          grade: true,
          _count: {
            select: { students: true }
          }
        }
      })

      return classData
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError('Failed to create class')
    }
  }

  /**
   * Update class information
   */
  static async update(id: number, data: {
    name?: string
    major_id?: number
    grade_id?: number
  }): Promise<Class> {
    try {
      if (!ValidationService.validatePositiveInteger(id)) {
        throw new ValidationError('Invalid class ID')
      }

      // Validate input data
      if (data.name !== undefined && !ValidationService.validateRequiredString(data.name, 1, 100)) {
        throw new ValidationError('Class name must be between 1-100 characters')
      }

      if (data.major_id !== undefined && !ValidationService.validatePositiveInteger(data.major_id)) {
        throw new ValidationError('Invalid major ID')
      }

      if (data.grade_id !== undefined && !ValidationService.validatePositiveInteger(data.grade_id)) {
        throw new ValidationError('Invalid grade ID')
      }

      // Check if class exists
      const existingClass = await prisma.class.findUnique({
        where: { id }
      })

      if (!existingClass) {
        throw new NotFoundError('Class not found')
      }

      // Verify new major and grade exist (if being updated)
      const verificationPromises: Promise<void>[] = []
      if (data.major_id && data.major_id !== existingClass.major_id) {
        verificationPromises.push(
          prisma.major.findUnique({ where: { id: data.major_id } })
            .then(major => {
              if (!major) throw new ValidationError('Major does not exist')
            })
        )
      }

      if (data.grade_id && data.grade_id !== existingClass.grade_id) {
        verificationPromises.push(
          prisma.grade.findUnique({ where: { id: data.grade_id } })
            .then(grade => {
              if (!grade) throw new ValidationError('Grade does not exist')
            })
        )
      }

      await Promise.all(verificationPromises)

      const updateData: any = {}
      if (data.name !== undefined) updateData.name = data.name.trim()
      if (data.major_id !== undefined) updateData.major_id = data.major_id
      if (data.grade_id !== undefined) updateData.grade_id = data.grade_id

      const classData = await prisma.class.update({
        where: { id },
        data: updateData,
        include: {
          major: true,
          grade: true,
          _count: {
            select: { students: true }
          }
        }
      })

      return classData
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to update class')
    }
  }

  /**
   * Delete a class (only if it has no students)
   */
  static async delete(id: number): Promise<void> {
    try {
      if (!ValidationService.validatePositiveInteger(id)) {
        throw new ValidationError('Invalid class ID')
      }

      // Check if class exists and get student count
      const existingClass = await prisma.class.findUnique({
        where: { id },
        include: {
          _count: {
            select: { students: true }
          }
        }
      })

      if (!existingClass) {
        throw new NotFoundError('Class not found')
      }

      if (existingClass._count.students > 0) {
        throw new ValidationError('Cannot delete class with existing students')
      }

      await prisma.class.delete({
        where: { id }
      })
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to delete class')
    }
  }

  /**
   * Get students in a class with their scores and GPA
   */
  static async getStudents(
    classId: number,
    options: {
      page?: number
      pageSize?: number
      search?: string
      sortBy?: 'name' | 'gpa'
      sortOrder?: 'asc' | 'desc'
    } = {}
  ): Promise<{
    students: StudentWithScores[]
    classInfo: ClassInfo
    total: number
    page: number
    pageSize: number
    totalPages: number
  }> {
    try {
      if (!ValidationService.validatePositiveInteger(classId)) {
        throw new ValidationError('Invalid class ID')
      }

      // Get class info
      const classInfo = await prisma.class.findUnique({
        where: { id: classId },
        include: {
          major: true,
          grade: true
        }
      })

      if (!classInfo) {
        throw new NotFoundError('Class not found')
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

      // Get students with scores
      const [students, total] = await Promise.all([
        prisma.student.findMany({
          where,
          include: {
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

      // Calculate GPA for each student and apply sorting
      let studentsWithGPA = students.map(student => ({
        ...student,
        gpa: GPACalculator.calculate(student.scores)
      }))

      // Apply sorting
      if (options.sortBy === 'gpa') {
        studentsWithGPA.sort((a, b) => {
          const order = options.sortOrder === 'desc' ? -1 : 1
          return (a.gpa - b.gpa) * order
        })
      } else if (options.sortBy === 'name') {
        studentsWithGPA.sort((a, b) => {
          const order = options.sortOrder === 'desc' ? -1 : 1
          return a.full_name.localeCompare(b.full_name) * order
        })
      }

      return {
        students: studentsWithGPA,
        classInfo,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize)
      }
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to retrieve class students')
    }
  }

  /**
   * Get class statistics (student count, average GPA, etc.)
   */
  static async getStatistics(classId: number): Promise<{
    studentCount: number
    averageGPA: number
    highestGPA: number
    lowestGPA: number
    subjectCount: number
  }> {
    try {
      if (!ValidationService.validatePositiveInteger(classId)) {
        throw new ValidationError('Invalid class ID')
      }

      // Get class with grade info to find subjects
      const classInfo = await prisma.class.findUnique({
        where: { id: classId },
        include: { grade: true }
      })

      if (!classInfo) {
        throw new NotFoundError('Class not found')
      }

      // Get students with their scores
      const students = await prisma.student.findMany({
        where: { class_id: classId },
        include: {
          scores: {
            include: {
              subject: true
            }
          }
        }
      })

      // Get subject count for this grade
      const subjectCount = await prisma.subject.count({
        where: { grade_id: classInfo.grade.id }
      })

      if (students.length === 0) {
        return {
          studentCount: 0,
          averageGPA: 0,
          highestGPA: 0,
          lowestGPA: 0,
          subjectCount
        }
      }

      // Calculate GPA for each student
      const gpas = students.map(student => GPACalculator.calculate(student.scores))
      const validGPAs = gpas.filter(gpa => gpa > 0)

      if (validGPAs.length === 0) {
        return {
          studentCount: students.length,
          averageGPA: 0,
          highestGPA: 0,
          lowestGPA: 0,
          subjectCount
        }
      }

      const averageGPA = Math.round((validGPAs.reduce((sum, gpa) => sum + gpa, 0) / validGPAs.length) * 100) / 100

      return {
        studentCount: students.length,
        averageGPA,
        highestGPA: Math.max(...validGPAs),
        lowestGPA: Math.min(...validGPAs),
        subjectCount
      }
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to calculate class statistics')
    }
  }

  /**
   * Transfer student to another class
   */
  static async transferStudent(studentId: number, newClassId: number): Promise<void> {
    try {
      if (!ValidationService.validatePositiveInteger(studentId)) {
        throw new ValidationError('Invalid student ID')
      }

      if (!ValidationService.validatePositiveInteger(newClassId)) {
        throw new ValidationError('Invalid class ID')
      }

      // Verify student exists
      const student = await prisma.student.findUnique({
        where: { id: studentId }
      })

      if (!student) {
        throw new NotFoundError('Student not found')
      }

      // Verify new class exists
      const newClass = await prisma.class.findUnique({
        where: { id: newClassId }
      })

      if (!newClass) {
        throw new NotFoundError('Target class not found')
      }

      // Update student's class
      await prisma.student.update({
        where: { id: studentId },
        data: { class_id: newClassId }
      })
    } catch (error) {
      if (error instanceof ValidationError || error instanceof NotFoundError) {
        throw error
      }
      throw new DatabaseError('Failed to transfer student')
    }
  }
}