import jsPDF from 'jspdf'
import 'jspdf-arabic-support'

export interface ModuleReportData {
  student: {
    id: number
    full_name: string | null
    national_id: string | null
    class_name: string
    grade_name: string
    major_name: string
  }
  subjects: Array<{
    row_number: number
    subject_code: string
    subject_name: string
    units: number | null
    modules: Array<{
      module_number: number
      module_name: string
      status: string
      score: number | null
      notes: string | null
    }>
    result: string
    resultClass: string
    averageScore: number | null
  }>
}

export class JSPDFService {
  /**
   * Generate module report PDF for a student - Simple black and white
   */
  static async generateModuleReportPDF(reportData: ModuleReportData): Promise<Buffer> {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    })

    // Enable Arabic/Persian support
    doc.setLanguage('ar')
    doc.setFont('helvetica')
    doc.setFontSize(12)

    let yPos = 20

    // Header - Black text only
    doc.setFontSize(16)
    doc.text('Module Progress Report', 105, yPos, { align: 'center' })
    yPos += 10

    // Student Info - Convert Persian to English labels
    doc.setFontSize(10)
    const studentName = reportData.student.full_name || 'N/A'
    const nationalId = reportData.student.national_id || 'N/A'
    const className = reportData.student.class_name || 'N/A'
    
    doc.text(`Student: ${studentName}`, 20, yPos)
    yPos += 6
    doc.text(`National ID: ${nationalId}`, 20, yPos)
    yPos += 6
    doc.text(`Class: ${className}`, 20, yPos)
    yPos += 10

    // Table Header - Simple lines, no colors
    doc.setFontSize(8)
    doc.setFont('helvetica', 'bold')
    doc.text('Row', 15, yPos)
    doc.text('Code', 30, yPos)
    doc.text('Subject', 50, yPos)
    doc.text('Units', 90, yPos)
    doc.text('Modules', 110, yPos)
    doc.text('Result', 170, yPos)
    
    // Draw line under header
    yPos += 2
    doc.line(10, yPos, 200, yPos)
    yPos += 5
    doc.setFont('helvetica', 'normal')

    // Table Rows
    reportData.subjects.forEach((subject) => {
      if (yPos > 270) {
        doc.addPage()
        yPos = 20
      }

      const startY = yPos

      doc.setFontSize(8)
      doc.text(subject.row_number.toString(), 15, yPos)
      doc.text(subject.subject_code, 30, yPos)
      doc.text(subject.subject_name.substring(0, 25), 50, yPos)
      doc.text((subject.units || 1).toString(), 90, yPos)
      
      // Modules
      let moduleY = yPos
      subject.modules.forEach((module) => {
        const statusText = this.getStatusText(module.status)
        doc.text(
          `M${module.module_number}: ${module.module_name.substring(0, 15)} (${statusText})`,
          110,
          moduleY,
          { maxWidth: 55 }
        )
        moduleY += 4
      })

      doc.text(subject.result, 170, yPos)

      yPos = Math.max(yPos + 20, moduleY + 2)
      
      // Draw line under row
      doc.line(10, yPos, 200, yPos)
      yPos += 3
    })

    // Footer
    yPos += 10
    doc.setFontSize(8)
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 105, yPos, { align: 'center' })

    const pdfBuffer = Buffer.from(doc.output('arraybuffer'))
    return pdfBuffer
  }

  private static getStatusText(status: string): string {
    switch (status) {
      case 'IN_PROGRESS': return 'In Progress'
      case 'COMPLETED': return 'Completed'
      case 'NEEDS_REVIEW': return 'Needs Review'
      default: return 'Not Started'
    }
  }

  /**
   * Generate simple report card PDF - Black and white only
   */
  static async generateReportCardPDF(
    student: any,
    scores: any[],
    gpa: number
  ): Promise<Buffer> {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    })

    // Enable Arabic/Persian support
    doc.setLanguage('ar')
    doc.setFont('helvetica')
    let yPos = 20

    // Header
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text('Student Report Card', 105, yPos, { align: 'center' })
    doc.setFont('helvetica', 'normal')
    yPos += 15

    // Student Info
    doc.setFontSize(10)
    doc.text(`Name: ${student.full_name || 'N/A'}`, 20, yPos)
    yPos += 7
    doc.text(`National ID: ${student.national_id || 'N/A'}`, 20, yPos)
    yPos += 7
    doc.text(`Class: ${student.class.name}`, 20, yPos)
    yPos += 7
    doc.text(`Major: ${student.class.major.name}`, 20, yPos)
    yPos += 7
    doc.text(`Grade: ${student.class.grade.name}`, 20, yPos)
    yPos += 15

    // GPA Box - Simple border, no fill
    doc.rect(150, 30, 40, 20)
    doc.setFontSize(10)
    doc.text('GPA', 170, 38, { align: 'center' })
    doc.setFontSize(16)
    doc.setFont('helvetica', 'bold')
    doc.text(gpa.toFixed(2), 170, 46, { align: 'center' })
    doc.setFont('helvetica', 'normal')

    // Scores Table Header
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text('Subject', 25, yPos)
    doc.text('Coefficient', 100, yPos)
    doc.text('Score', 150, yPos)
    
    // Line under header
    yPos += 2
    doc.line(20, yPos, 190, yPos)
    yPos += 5
    doc.setFont('helvetica', 'normal')

    // Scores
    doc.setFontSize(9)
    scores.forEach((scoreDetail) => {
      if (yPos > 270) {
        doc.addPage()
        yPos = 20
      }

      doc.text(scoreDetail.subject.name.substring(0, 40), 25, yPos)
      doc.text(Math.round(scoreDetail.subject.coefficient).toString(), 110, yPos)
      doc.text(
        scoreDetail.score !== null ? scoreDetail.score.toFixed(2) : '-',
        155,
        yPos
      )

      yPos += 7
    })

    // Line at bottom of table
    doc.line(20, yPos, 190, yPos)
    yPos += 10

    // Summary
    const totalCoefficient = scores.reduce((sum, s) => sum + (s.subject.coefficient || 1), 0)
    const totalWeighted = scores.reduce((sum, s) => {
      if (s.score !== null) {
        return sum + s.score * (s.subject.coefficient || 1)
      }
      return sum
    }, 0)

    doc.setFontSize(10)
    doc.text(`Total Coefficients: ${totalCoefficient.toFixed(2)}`, 25, yPos)
    yPos += 7
    doc.text(`Total Weighted: ${totalWeighted.toFixed(2)}`, 25, yPos)
    yPos += 7
    doc.setFont('helvetica', 'bold')
    doc.text(`GPA: ${gpa.toFixed(2)} / 20.00`, 25, yPos)
    doc.setFont('helvetica', 'normal')

    // Footer
    yPos += 15
    doc.setFontSize(8)
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, 105, yPos, { align: 'center' })

    // Signature lines
    yPos += 20
    doc.line(30, yPos, 70, yPos)
    doc.line(90, yPos, 130, yPos)
    doc.line(150, yPos, 190, yPos)
    
    yPos += 5
    doc.text('Student', 50, yPos, { align: 'center' })
    doc.text('Teacher', 110, yPos, { align: 'center' })
    doc.text('Principal', 170, yPos, { align: 'center' })

    const pdfBuffer = Buffer.from(doc.output('arraybuffer'))
    return pdfBuffer
  }
}
