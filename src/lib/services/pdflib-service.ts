import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'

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

export class PDFLibService {
  /**
   * Generate module report PDF for a student with Persian support
   */
  static async generateModuleReportPDF(reportData: ModuleReportData): Promise<Buffer> {
    const pdfDoc = await PDFDocument.create()
    const page = pdfDoc.addPage([595, 842]) // A4 size
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

    const { width, height } = page.getSize()
    let yPos = height - 50

    // Header
    page.drawText('گزارش پیشرفت تحصیلی', {
      x: width / 2 - 80,
      y: yPos,
      size: 16,
      font: boldFont,
      color: rgb(0, 0, 0)
    })
    yPos -= 30

    // Student Info
    page.drawText(`نام: ${reportData.student.full_name || 'ثبت نشده'}`, {
      x: 50,
      y: yPos,
      size: 10,
      font
    })
    yPos -= 20

    page.drawText(`کد ملی: ${reportData.student.national_id || 'ثبت نشده'}`, {
      x: 50,
      y: yPos,
      size: 10,
      font
    })
    yPos -= 20

    page.drawText(`کلاس: ${reportData.student.class_name}`, {
      x: 50,
      y: yPos,
      size: 10,
      font
    })
    yPos -= 30

    // Table Header
    page.drawRectangle({
      x: 40,
      y: yPos - 15,
      width: width - 80,
      height: 20,
      borderColor: rgb(0, 0, 0),
      borderWidth: 1
    })

    page.drawText('ردیف', { x: 50, y: yPos, size: 9, font: boldFont })
    page.drawText('کد درس', { x: 100, y: yPos, size: 9, font: boldFont })
    page.drawText('نام درس', { x: 180, y: yPos, size: 9, font: boldFont })
    page.drawText('واحد', { x: 320, y: yPos, size: 9, font: boldFont })
    page.drawText('نتیجه', { x: 450, y: yPos, size: 9, font: boldFont })

    yPos -= 25

    // Table Rows
    for (const subject of reportData.subjects) {
      if (yPos < 100) {
        // Add new page if needed
        const newPage = pdfDoc.addPage([595, 842])
        yPos = height - 50
      }

      // Draw row border
      page.drawRectangle({
        x: 40,
        y: yPos - 40,
        width: width - 80,
        height: 50,
        borderColor: rgb(0, 0, 0),
        borderWidth: 0.5
      })

      page.drawText(subject.row_number.toString(), { x: 50, y: yPos, size: 8, font })
      page.drawText(subject.subject_code, { x: 100, y: yPos, size: 8, font })
      page.drawText(subject.subject_name.substring(0, 30), { x: 180, y: yPos, size: 8, font })
      page.drawText((subject.units || 1).toString(), { x: 330, y: yPos, size: 8, font })
      page.drawText(subject.result, { x: 450, y: yPos, size: 8, font })

      // Modules
      let moduleY = yPos - 15
      for (const module of subject.modules.slice(0, 3)) {
        const statusText = this.getStatusText(module.status)
        page.drawText(
          `پودمان ${module.module_number}: ${module.module_name.substring(0, 20)} (${statusText})`,
          { x: 180, y: moduleY, size: 7, font }
        )
        moduleY -= 10
      }

      yPos -= 60
    }

    // Footer
    page.drawText(`تاریخ: ${new Date().toLocaleDateString('fa-IR')}`, {
      x: width / 2 - 50,
      y: 30,
      size: 8,
      font
    })

    const pdfBytes = await pdfDoc.save()
    return Buffer.from(pdfBytes)
  }

  private static getStatusText(status: string): string {
    switch (status) {
      case 'IN_PROGRESS': return 'در حال انجام'
      case 'COMPLETED': return 'تکمیل شده'
      case 'NEEDS_REVIEW': return 'نیاز به بازنگری'
      default: return 'شروع نشده'
    }
  }

  /**
   * Generate simple report card PDF with Persian support
   */
  static async generateReportCardPDF(
    student: any,
    scores: any[],
    gpa: number
  ): Promise<Buffer> {
    const pdfDoc = await PDFDocument.create()
    const page = pdfDoc.addPage([595, 842]) // A4 size
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica)
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

    const { width, height } = page.getSize()
    let yPos = height - 50

    // Header
    page.drawText('کارنامه دانش‌آموز', {
      x: width / 2 - 60,
      y: yPos,
      size: 18,
      font: boldFont,
      color: rgb(0, 0, 0)
    })
    yPos -= 40

    // Student Info
    page.drawText(`نام: ${student.full_name || 'ثبت نشده'}`, {
      x: 50,
      y: yPos,
      size: 11,
      font
    })
    yPos -= 20

    page.drawText(`کد ملی: ${student.national_id || 'ثبت نشده'}`, {
      x: 50,
      y: yPos,
      size: 11,
      font
    })
    yPos -= 20

    page.drawText(`کلاس: ${student.class.name}`, {
      x: 50,
      y: yPos,
      size: 11,
      font
    })
    yPos -= 20

    page.drawText(`رشته: ${student.class.major.name}`, {
      x: 50,
      y: yPos,
      size: 11,
      font
    })
    yPos -= 20

    page.drawText(`پایه: ${student.class.grade.name}`, {
      x: 50,
      y: yPos,
      size: 11,
      font
    })
    yPos -= 40

    // GPA Box
    page.drawRectangle({
      x: 400,
      y: height - 150,
      width: 120,
      height: 60,
      borderColor: rgb(0, 0, 0),
      borderWidth: 1
    })

    page.drawText('معدل کل', {
      x: 440,
      y: height - 120,
      size: 12,
      font: boldFont
    })

    page.drawText(gpa.toFixed(2), {
      x: 440,
      y: height - 140,
      size: 20,
      font: boldFont
    })

    // Scores Table Header
    page.drawRectangle({
      x: 40,
      y: yPos - 15,
      width: width - 80,
      height: 20,
      borderColor: rgb(0, 0, 0),
      borderWidth: 1
    })

    page.drawText('درس', { x: 50, y: yPos, size: 10, font: boldFont })
    page.drawText('ضریب', { x: 300, y: yPos, size: 10, font: boldFont })
    page.drawText('نمره', { x: 420, y: yPos, size: 10, font: boldFont })

    yPos -= 25

    // Scores
    for (const scoreDetail of scores) {
      if (yPos < 100) {
        break // Stop if we run out of space
      }

      page.drawRectangle({
        x: 40,
        y: yPos - 15,
        width: width - 80,
        height: 20,
        borderColor: rgb(0, 0, 0),
        borderWidth: 0.5
      })

      page.drawText(scoreDetail.subject.name.substring(0, 40), {
        x: 50,
        y: yPos,
        size: 9,
        font
      })

      page.drawText(Math.round(scoreDetail.subject.coefficient).toString(), {
        x: 310,
        y: yPos,
        size: 9,
        font
      })

      page.drawText(
        scoreDetail.score !== null ? scoreDetail.score.toFixed(2) : '-',
        {
          x: 430,
          y: yPos,
          size: 9,
          font
        }
      )

      yPos -= 25
    }

    // Summary
    yPos -= 20
    const totalCoefficient = scores.reduce((sum, s) => sum + (s.subject.coefficient || 1), 0)
    const totalWeighted = scores.reduce((sum, s) => {
      if (s.score !== null) {
        return sum + s.score * (s.subject.coefficient || 1)
      }
      return sum
    }, 0)

    page.drawText(`مجموع ضرایب: ${totalCoefficient.toFixed(2)}`, {
      x: 50,
      y: yPos,
      size: 10,
      font
    })
    yPos -= 20

    page.drawText(`مجموع وزن‌دار: ${totalWeighted.toFixed(2)}`, {
      x: 50,
      y: yPos,
      size: 10,
      font
    })
    yPos -= 20

    page.drawText(`معدل: ${gpa.toFixed(2)} / 20.00`, {
      x: 50,
      y: yPos,
      size: 12,
      font: boldFont
    })

    // Footer
    page.drawText(`تاریخ: ${new Date().toLocaleDateString('fa-IR')}`, {
      x: width / 2 - 50,
      y: 50,
      size: 8,
      font
    })

    // Signature lines
    page.drawLine({
      start: { x: 80, y: 100 },
      end: { x: 150, y: 100 },
      thickness: 1,
      color: rgb(0, 0, 0)
    })

    page.drawLine({
      start: { x: 250, y: 100 },
      end: { x: 320, y: 100 },
      thickness: 1,
      color: rgb(0, 0, 0)
    })

    page.drawLine({
      start: { x: 420, y: 100 },
      end: { x: 490, y: 100 },
      thickness: 1,
      color: rgb(0, 0, 0)
    })

    page.drawText('دانش‌آموز', { x: 100, y: 85, size: 9, font })
    page.drawText('معلم', { x: 275, y: 85, size: 9, font })
    page.drawText('مدیر', { x: 450, y: 85, size: 9, font })

    const pdfBytes = await pdfDoc.save()
    return Buffer.from(pdfBytes)
  }
}
