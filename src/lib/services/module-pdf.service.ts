import puppeteer from 'puppeteer'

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

export interface PDFGenerationOptions {
  format?: 'A4' | 'Letter'
  margin?: {
    top?: string
    right?: string
    bottom?: string
    left?: string
  }
}

export class ModulePDFGenerationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ModulePDFGenerationError'
  }
}

export class ModulePDFService {
  private static browser: any = null

  /**
   * Initialize Puppeteer browser instance
   */
  private static async initBrowser() {
    if (!this.browser) {
      try {
        this.browser = await puppeteer.launch({
          headless: 'new',
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-accelerated-2d-canvas',
            '--disable-gpu'
          ]
        })
      } catch (error) {
        console.error('Puppeteer initialization error:', error)
        throw new ModulePDFGenerationError('Failed to initialize PDF generator: ' + (error instanceof Error ? error.message : 'Unknown error'))
      }
    }
    return this.browser
  }

  /**
   * Generate PDF buffer from HTML content
   */
  private static async generatePDFFromHTML(
    htmlContent: string,
    options: PDFGenerationOptions = {}
  ): Promise<Buffer> {
    let page = null
    try {
      const browser = await this.initBrowser()
      page = await browser.newPage()

      // Set viewport for consistent rendering
      await page.setViewport({ width: 1200, height: 1600 })

      // Set content
      await page.setContent(htmlContent, { waitUntil: 'networkidle0' })

      // Generate PDF
      const pdfBuffer = await page.pdf({
        format: options.format || 'A4',
        margin: options.margin || {
          top: '15mm',
          right: '10mm',
          bottom: '15mm',
          left: '10mm'
        },
        printBackground: true
      })

      return pdfBuffer
    } catch (error) {
      throw new ModulePDFGenerationError(
        error instanceof Error ? error.message : 'Failed to generate PDF'
      )
    } finally {
      if (page) {
        await page.close()
      }
    }
  }

  /**
   * Generate module report PDF for a student
   */
  static async generateModuleReportPDF(
    reportData: ModuleReportData,
    options?: PDFGenerationOptions
  ): Promise<Buffer> {
    const htmlContent = this.generateModuleReportHTML(reportData)
    return this.generatePDFFromHTML(htmlContent, options)
  }

  /**
   * Generate HTML template for module report
   */
  private static generateModuleReportHTML(reportData: ModuleReportData): string {
    const formatPersianNumber = (num: number): string => {
      const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
      return String(num).replace(/\d/g, (digit) => persianDigits[parseInt(digit)])
    }

    const getStatusText = (status: string): string => {
      switch (status) {
        case 'IN_PROGRESS': return 'در حال انجام'
        case 'COMPLETED': return 'تکمیل شده'
        case 'NEEDS_REVIEW': return 'نیاز به بازنگری'
        default: return 'شروع نشده'
      }
    }

    const getResultClass = (resultClass: string): string => {
      switch (resultClass) {
        case 'excellent': return 'result-excellent'
        case 'good': return 'result-good'
        case 'acceptable': return 'result-acceptable'
        case 'needs-work': return 'result-needs-work'
        default: return ''
      }
    }

    const subjectsHTML = reportData.subjects
      .map((subject) => {
        const modulesHTML = subject.modules
          .map((module) => 
            `پودمان ${formatPersianNumber(module.module_number)}: ${module.module_name} (${getStatusText(module.status)})`
          )
          .join('<br>')

        return `
          <tr>
            <td class="text-center">${formatPersianNumber(subject.row_number)}</td>
            <td class="text-center">${subject.subject_code}</td>
            <td class="text-right">${subject.subject_name}</td>
            <td class="text-center">${formatPersianNumber(subject.units || 1)}</td>
            <td class="modules-cell">${modulesHTML}</td>
            <td class="text-center ${getResultClass(subject.resultClass)}">${subject.result}</td>
            <td class="text-center"></td>
          </tr>
        `
      })
      .join('')

    return `
      <!DOCTYPE html>
      <html dir="rtl" lang="fa">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>گزارش پیشرفت تحصیلی دانش‌آموز</title>
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: 'Vazir', 'IRANSans', 'Tahoma', Arial, sans-serif;
            direction: rtl;
            color: #333;
            line-height: 1.4;
            font-size: 12px;
          }
          
          .container {
            max-width: 100%;
            margin: 0 auto;
            padding: 15px;
          }
          
          .header {
            text-align: center;
            margin-bottom: 20px;
            border-bottom: 2px solid #10b981;
            padding-bottom: 15px;
          }
          
          .school-name {
            font-size: 20px;
            font-weight: bold;
            color: #10b981;
            margin-bottom: 5px;
          }
          
          .report-title {
            font-size: 16px;
            font-weight: bold;
            color: #333;
            margin-bottom: 8px;
          }
          
          .student-info {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr;
            gap: 15px;
            margin-bottom: 20px;
            background: #f9fafb;
            padding: 15px;
            border-radius: 6px;
            font-size: 11px;
          }
          
          .info-item {
            display: flex;
            flex-direction: column;
          }
          
          .info-label {
            font-size: 10px;
            color: #6b7280;
            font-weight: 600;
            margin-bottom: 3px;
          }
          
          .info-value {
            font-size: 11px;
            color: #1f2937;
            font-weight: 500;
          }
          
          .scores-section {
            margin-bottom: 20px;
          }
          
          .section-title {
            font-size: 14px;
            font-weight: bold;
            color: #10b981;
            margin-bottom: 10px;
            padding-bottom: 8px;
            border-bottom: 1px solid #10b981;
          }
          
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 15px;
            font-size: 10px;
          }
          
          th {
            background-color: #10b981;
            color: white;
            padding: 8px 4px;
            text-align: center;
            font-weight: 600;
            font-size: 10px;
            border: 1px solid #059669;
          }
          
          td {
            padding: 6px 4px;
            border: 1px solid #ddd;
            font-size: 9px;
            vertical-align: top;
          }
          
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          
          .modules-cell {
            text-align: right;
            font-size: 8px;
            line-height: 1.3;
            max-width: 200px;
            word-wrap: break-word;
          }
          
          tr:nth-child(even) {
            background-color: #f9fafb;
          }
          
          .result-excellent { background-color: #d4edda !important; }
          .result-good { background-color: #fff3cd !important; }
          .result-acceptable { background-color: #f8d7da !important; }
          .result-needs-work { background-color: #f5c6cb !important; }
          
          .signature-section {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr;
            gap: 20px;
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #ddd;
          }
          
          .signature-item {
            text-align: center;
            font-size: 10px;
          }
          
          .signature-line {
            border-top: 1px solid #333;
            margin-top: 30px;
            padding-top: 8px;
            color: #666;
          }
          
          .footer {
            text-align: center;
            margin-top: 20px;
            font-size: 9px;
            color: #999;
            border-top: 1px solid #ddd;
            padding-top: 10px;
          }
          
          @media print {
            body { font-size: 11px; }
            .container { padding: 10px; }
            table { font-size: 9px; }
            th, td { padding: 4px 2px; }
            .modules-cell { font-size: 7px; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <!-- Header -->
          <div class="header">
            <div class="school-name">مدرسه نفت</div>
            <div class="report-title">گزارش پیشرفت تحصیلی دانش‌آموز</div>
          </div>
          
          <!-- Student Information -->
          <div class="student-info">
            <div class="info-item">
              <span class="info-label">نام و نام خانوادگی</span>
              <span class="info-value">${reportData.student.full_name || 'ثبت نشده'}</span>
            </div>
            <div class="info-item">
              <span class="info-label">کد ملی</span>
              <span class="info-value">${reportData.student.national_id || 'ثبت نشده'}</span>
            </div>
            <div class="info-item">
              <span class="info-label">کلاس</span>
              <span class="info-value">${reportData.student.class_name}</span>
            </div>
          </div>
          
          <!-- Scores Section -->
          <div class="scores-section">
            <div class="section-title">گزارش پودمانی دروس</div>
            <table>
              <thead>
                <tr>
                  <th style="width: 5%;">ردیف</th>
                  <th style="width: 10%;">کد درس</th>
                  <th style="width: 20%;">نام درس پودمانی</th>
                  <th style="width: 8%;">واحد</th>
                  <th style="width: 35%;">پودمان‌ها</th>
                  <th style="width: 12%;">نتیجه</th>
                  <th style="width: 10%;">ملاحظه</th>
                </tr>
              </thead>
              <tbody>
                ${subjectsHTML}
              </tbody>
            </table>
          </div>
          
          <!-- Signature Section -->
          <div class="signature-section">
            <div class="signature-item">
              <div class="signature-line">امضای دانش‌آموز</div>
            </div>
            <div class="signature-item">
              <div class="signature-line">امضای معلم</div>
            </div>
            <div class="signature-item">
              <div class="signature-line">امضای مدیر</div>
            </div>
          </div>
          
          <!-- Footer -->
          <div class="footer">
            <p>تاریخ صدور: ${new Date().toLocaleDateString('fa-IR')}</p>
          </div>
        </div>
      </body>
      </html>
    `
  }

  /**
   * Close browser instance (cleanup)
   */
  static async closeBrowser() {
    if (this.browser) {
      await this.browser.close()
      this.browser = null
    }
  }
}