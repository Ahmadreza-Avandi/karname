// API Response Types
export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    pageSize: number
    total: number
    totalPages: number
  }
}

// Database Model Types
export interface Major {
  id: number
  name: string
  _count?: {
    classes: number
  }
}

export interface Grade {
  id: number
  name: string
  _count?: {
    classes: number
  }
}

export interface Class {
  id: number
  name: string
  major_id: number
  grade_id: number
  major?: Major
  grade?: Grade
  _count?: {
    students: number
  }
}

export interface Student {
  id: number
  full_name: string
  national_id: string | null
  class_id: number
  created_at: Date
  class?: Class
}

export interface Subject {
  id: number
  name: string
  grade_id: number
  coefficient: number
  grade?: Grade
}

export interface Score {
  id: number
  student_id: number
  subject_id: number
  score: number
  created_at: Date
  student?: Student
  subject?: Subject
}

// Extended Types for API Responses
export interface StudentWithScores extends Student {
  scores: (Score & { subject: Subject })[]
  gpa: number
}

export interface GradeWithClasses extends Grade {
  classes: Class[]
}

export interface ClassInfo extends Class {
  major: Major
  grade: Grade
}

export interface StudentDetail {
  id: number
  full_name: string
  national_id: string | null
  class_id: number
  created_at: Date
  class: {
    name: string
    major: { name: string }
    grade: { name: string }
  }
}

export interface ScoreDetail {
  subject: Subject
  score: number | null
}

// GPA Calculation Types
export interface GPACalculationResult {
  gpa: number
  totalWeighted: number
  totalCoefficients: number
  validScoresCount: number
}

export interface ScoreWithSubject extends Score {
  subject: Subject
}