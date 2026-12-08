import * as XLSX from 'xlsx'
import { ValidationService, ValidationError, DatabaseError } from '../validation'

export interface ExcelRow {
  [key: string]: any
}

export interface ExcelParseResult {
  data: ExcelRow[]
  errors: ExcelParseError[]
  columnHeaders: string[]
}

export interface ExcelParseError {
  rowIndex: number
  column: string
  value: any
  error: string
}

export interface ExcelImportRow {
  full_name: string
  national_id?: string | null
  subjects: Array<{
    name: string
    score: number
  }>
  rowIndex: number
  errors: string[]
}

export interface ExcelImportValidationResult {
  validRows: ExcelImportRow[]
  invalidRows: ExcelImportRow[]
  totalRows: number
  validCount: number
  invalidCount: number
}

export class ExcelService {
  /**
   * Parse Excel file and extract data
   * Supports both .xlsx and .xls formats
   */
  static parseExcelFile(file: Buffer | ArrayBuffer): ExcelParseResult {
    try {
      const workbook = XLSX.read(file, { type: 'buffer' })
      
      if (workbook.SheetNames.length === 0) {
        throw new ValidationError('Excel file contains no sheets')
      }

      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      
      // Convert sheet to JSON with header row
      const rawData = XLSX.utils.sheet_to_json(worksheet, { 
        defval: '',
        blankrows: false
      })

      if (rawData.length === 0) {
        throw new ValidationError('Excel sheet contains no data')
      }

      const columnHeaders = Object.keys(rawData[0] || {})
      
      if (columnHeaders.length === 0) {
        throw new ValidationError('Excel sheet has no columns')
      }

      return {
        data: rawData as ExcelRow[],
        errors: [],
        columnHeaders
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new ValidationError('Failed to parse Excel file')
    }
  }

  /**
   * Validate Excel column structure for student import
   * Expected columns: full_name, national_id, and subject columns
   */
  static validateExcelStructure(
    columnHeaders: string[],
    requiredColumns: string[] = ['full_name']
  ): { isValid: boolean; errors: string[] } {
    const errors: string[] = []

    // Check for required columns
    for (const required of requiredColumns) {
      if (!columnHeaders.some(col => col.toLowerCase() === required.toLowerCase())) {
        errors.push(`Missing required column: ${required}`)
      }
    }

    // Check for at least one subject column (anything not full_name or national_id)
    const subjectColumns = columnHeaders.filter(
      col => col.toLowerCase() !== 'full_name' && col.toLowerCase() !== 'national_id'
    )

    if (subjectColumns.length === 0) {
      errors.push('At least one subject column is required')
    }

    return {
      isValid: errors.length === 0,
      errors
    }
  }

  /**
   * Validate individual student import rows
   */
  static validateImportRows(
    data: ExcelRow[],
    columnHeaders: string[]
  ): ExcelImportValidationResult {
    const validRows: ExcelImportRow[] = []
    const invalidRows: ExcelImportRow[] = []

    const subjectColumns = columnHeaders.filter(
      col => col.toLowerCase() !== 'full_name' && col.toLowerCase() !== 'national_id'
    )

    data.forEach((row, rowIndex) => {
      const errors: string[] = []
      const fullName = String(row.full_name || '').trim()
      const nationalId = row.national_id ? String(row.national_id).trim() : null

      // Validate full name
      if (!ValidationService.validateRequiredString(fullName, 1, 200)) {
        errors.push('Full name is required and must be 1-200 characters')
      }

      // Validate national ID if provided
      if (nationalId && !ValidationService.validateNationalId(nationalId)) {
        errors.push('Invalid national ID format')
      }

      // Validate subject scores
      const subjects: Array<{ name: string; score: number }> = []
      for (const subjectCol of subjectColumns) {
        const scoreValue = row[subjectCol]
        
        if (scoreValue !== '' && scoreValue !== null && scoreValue !== undefined) {
          const score = Number(scoreValue)
          
          if (!ValidationService.validateScore(score)) {
            errors.push(`Invalid score for ${subjectCol}: must be between 0-20`)
          } else {
            subjects.push({
              name: subjectCol,
              score
            })
          }
        }
      }

      const importRow: ExcelImportRow = {
        full_name: fullName,
        national_id: nationalId,
        subjects,
        rowIndex: rowIndex + 2, // +2 because row 1 is header, +1 for 1-based indexing
        errors
      }

      if (errors.length === 0) {
        validRows.push(importRow)
      } else {
        invalidRows.push(importRow)
      }
    })

    return {
      validRows,
      invalidRows,
      totalRows: data.length,
      validCount: validRows.length,
      invalidCount: invalidRows.length
    }
  }

  /**
   * Generate Excel export from student data
   */
  static generateExcelExport(
    students: Array<{
      full_name: string
      national_id: string | null
      scores: Array<{
        subject: { name: string }
        score: number
      }>
    }>
  ): Buffer {
    try {
      if (students.length === 0) {
        throw new ValidationError('No students to export')
      }

      // Collect all unique subject names
      const subjectNames = new Set<string>()
      students.forEach(student => {
        student.scores.forEach(score => {
          subjectNames.add(score.subject.name)
        })
      })

      const sortedSubjects = Array.from(subjectNames).sort()

      // Build export data
      const exportData = students.map(student => {
        const row: any = {
          full_name: student.full_name,
          national_id: student.national_id || ''
        }

        // Add scores for each subject
        sortedSubjects.forEach(subjectName => {
          const score = student.scores.find(s => s.subject.name === subjectName)
          row[subjectName] = score ? score.score : ''
        })

        return row
      })

      // Create workbook and worksheet
      const worksheet = XLSX.utils.json_to_sheet(exportData)
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Students')

      // Set column widths
      const columnWidths = [
        { wch: 25 }, // full_name
        { wch: 15 }, // national_id
        ...sortedSubjects.map(() => ({ wch: 12 })) // subject columns
      ]
      worksheet['!cols'] = columnWidths

      // Generate buffer
      const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'buffer' })
      return buffer as Buffer
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error
      }
      throw new DatabaseError('Failed to generate Excel export')
    }
  }
}
