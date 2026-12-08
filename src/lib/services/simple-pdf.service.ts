import PDFDocument from 'pdfkit'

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

export class SimplePDFService {
  /**
   * Generate module report PDF for a student
   */
  static async generateModuleReportPDF(reportData: ModuleReportData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margin: 50,
          bufferPages: true
        })

        const chunks: Buffer[] = []
        
        doc.on('data', (chunk) => chunks.push(chunk))
        doc.on('end', () => resolve(Buffer.concat(chunks)))
        doc.on('error', reject)

        // Header
        doc.fontSize(16)
        doc.text('Module Progress Report', { align: 'center' })
        doc.moveDown()

        // Student Info
        doc.fontSize(10)
        doc.text(`Student: ${reportData.student.full_name || 'N/A'}`)
        doc.text(`National ID: ${reportData.student.national_id || 'N/A'}`)
        doc.text(`Class: ${reportData.student.class_name}`)
        doc.moveDown()

        // Table Header
        const tableTop = doc.y
        const rowHeight = 20
        const colWidths = [30, 60, 120, 40, 180, 80, 60]
        let currentY = tableTop

        // Draw header row
        doc.fontSize(8)
        doc.text('Row', 50, currentY, { width: colWidths[0] })
        doc.text('Code', 80, currentY, { width: colWidths[1] })
        doc.text('Subject', 140, currentY, { width: colWidths[2] })
        doc.text('Units', 260, currentY, { width: colWidths[3] })
        doc.text('Modules', 300, currentY, { width: colWidths[4] })
        doc.text('Result', 480, currentY, { width: colWidths[5] })
        
        currentY += rowHeight

        // Draw line under header
        doc.moveTo(50, currentY).lineTo(550, currentY).stroke()
        currentY += 5

        // Table Rows
        reportData.subjects.forEach((subject) => {
          // Check if we need a new page
          if (currentY > 700) {
            doc.addPage()
            currentY = 50
          }

          const startY = currentY

          // Row number
          doc.text(subject.row_number.toString(), 50, currentY, { width: colWidths[0] })
          
          // Subject code
          doc.text(subject.subject_code, 80, currentY, { width: colWidths[1] })
          
          // Subject name
          doc.text(subject.subject_name, 140, currentY, { width: colWidths[2] })
          
          // Units
          doc.text((subject.units || 1).toString(), 260, currentY, { width: colWidths[3] })
          
          // Modules
          let moduleText = ''
          subject.modules.forEach((module) => {
            const statusText = this.getStatusText(module.status)
            moduleText += `M${module.module_number}: ${module.module_name} (${statusText})\n`
          })
          doc.text(moduleText.trim(), 300, currentY, { width: colWidths[4] })
          
          // Result
          doc.text(subject.result, 480, currentY, { width: colWidths[5] })

          currentY += Math.max(rowHeight * 3, 60)

          // Draw line under row
          doc.moveTo(50, currentY).lineTo(550, currentY).stroke()
          currentY += 5
        })

        // Footer
        doc.moveDown(2)
        doc.fontSize(8)
        doc.text(`Generated: ${new Date().toLocaleDateString()}`, { align: 'center' })

        doc.end()
      } catch (error) {
        reject(error)
      }
    })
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
   * Generate simple report card PDF
   */
  static async generateReportCardPDF(
    student: any,
    scores: any[],
    gpa: number
  ): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({
          size: 'A4',
          margin: 50,
          bufferPages: true
        })

        const chunks: Buffer[] = []
        
        doc.on('data', (chunk) => chunks.push(chunk))
        doc.on('end', () => resolve(Buffer.concat(chunks)))
        doc.on('error', reject)

        // Header
        doc.fontSize(18)
        doc.text('Student Report Card', { align: 'center' })
        doc.moveDown(2)

        // Student Info
        doc.fontSize(11)
        doc.text(`Name: ${student.full_name || 'N/A'}`)
        doc.text(`National ID: ${student.national_id || 'N/A'}`)
        doc.text(`Class: ${student.class.name}`)
        doc.text(`Major: ${student.class.major.name}`)
        doc.text(`Grade: ${student.class.grade.name}`)
        doc.moveDown()

        // GPA
        doc.fontSize(14)
        doc.text(`GPA: ${gpa.toFixed(2)} / 20.00`, { align: 'center' })
        doc.moveDown(2)

        // Scores Table Header
        const tableTop = doc.y
        doc.fontSize(10)
        doc.text('Subject', 50, tableTop, { width: 250 })
        doc.text('Coefficient', 310, tableTop, { width: 80 })
        doc.text('Score', 400, tableTop, { width: 80 })
        
        let currentY = tableTop + 20
        doc.moveTo(50, currentY).lineTo(500, currentY).stroke()
        currentY += 10

        // Scores
        doc.fontSize(9)
        scores.forEach((scoreDetail) => {
          if (currentY > 700) {
            doc.addPage()
            currentY = 50
          }

          doc.text(scoreDetail.subject.name, 50, currentY, { width: 250 })
          doc.text(Math.round(scoreDetail.subject.coefficient).toString(), 310, currentY, { width: 80 })
          doc.text(
            scoreDetail.score !== null ? scoreDetail.score.toFixed(2) : '-',
            400,
            currentY,
            { width: 80 }
          )

          currentY += 25
        })

        // Draw bottom line
        doc.moveTo(50, currentY).lineTo(500, currentY).stroke()

        // Summary
        currentY += 20
        doc.fontSize(10)
        const totalCoefficient = scores.reduce((sum, s) => sum + (s.subject.coefficient || 1), 0)
        const totalWeighted = scores.reduce((sum, s) => {
          if (s.score !== null) {
            return sum + s.score * (s.subject.coefficient || 1)
          }
          return sum
        }, 0)

        doc.text(`Total Coefficients: ${totalCoefficient.toFixed(2)}`, 50, currentY)
        currentY += 20
        doc.text(`Total Weighted: ${totalWeighted.toFixed(2)}`, 50, currentY)
        currentY += 20
        doc.text(`GPA: ${gpa.toFixed(2)}`, 50, currentY)

        // Footer
        doc.moveDown(3)
        doc.fontSize(8)
        doc.text(`Generated: ${new Date().toLocaleDateString()}`, { align: 'center' })

        // Signature lines
        doc.moveDown(3)
        doc.fontSize(9)
        const signatureY = doc.y
        doc.text('_________________', 80, signatureY)
        doc.text('_________________', 250, signatureY)
        doc.text('_________________', 420, signatureY)
        
        doc.text('Student', 100, signatureY + 20, { width: 100, align: 'center' })
        doc.text('Teacher', 270, signatureY + 20, { width: 100, align: 'center' })
        doc.text('Principal', 440, signatureY + 20, { width: 100, align: 'center' })

        doc.end()
      } catch (error) {
        reject(error)
      }
    })
  }
}
