import puppeteer from 'puppeteer'
import { StudentDetail, ScoreDetail } from '@/lib/types'

export interface PDFGenerationOptions {
  format?: 'A4' | 'Letter'
  margin?: {
    top?: string
    right?: string
    bottom?: string
    left?: string
  }
}

export class PDFGenerationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PDFGenerationError'
  }
}

export class PDFService {
  private static browser: any = null

  /**
   * Initialize Puppeteer browser instance
   */
  private static async initBrowser() {
    if (!this.browser) {
      try {
        // Try to use system Chrome first
        const executablePath = process.platform === 'win32' 
          ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
          : process.platform === 'darwin'
          ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
          : '/usr/bin/google-chrome'

        this.browser = await puppeteer.launch({
          headless: 'new',
          executablePath,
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
        throw new PDFGenerationError('Failed to initialize PDF generator. Please install Google Chrome: ' + (error instanceof Error ? error.message : 'Unknown error'))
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
          top: '20mm',
          right: '15mm',
          bottom: '20mm',
          left: '15mm'
        },
        printBackground: true
      })

      return pdfBuffer
    } catch (error) {
      throw new PDFGenerationError(
        error instanceof Error ? error.message : 'Failed to generate PDF'
      )
    } finally {
      if (page) {
        await page.close()
      }
    }
  }

  /**
   * Generate report card PDF for a student
   */
  static async generateReportCardPDF(
    student: StudentDetail,
    scores: ScoreDetail[],
    gpa: number,
    classRank?: number,
    options?: PDFGenerationOptions
  ): Promise<Buffer> {
    const htmlContent = this.generateReportCardHTML(student, scores, gpa, classRank)
    return this.generatePDFFromHTML(htmlContent, options)
  }

  /**
   * Generate class report cards PDF (2 per page)
   */
  static async generateClassReportCardsPDF(
    studentsData: Array<{
      student: StudentDetail
      scores: ScoreDetail[]
      gpa: number
      classRank?: number
    }>,
    options?: PDFGenerationOptions
  ): Promise<Buffer> {
    const htmlContent = this.generateClassReportCardsHTML(studentsData)
    return this.generatePDFFromHTML(htmlContent, options)
  }

  /**
   * Generate HTML template for report card
   */
  private static generateReportCardHTML(
    student: StudentDetail,
    scores: ScoreDetail[],
    gpa: number,
    classRank?: number
  ): string {
    const formatPersianNumber = (num: number | string): string => {
      const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
      return String(num).replace(/\d/g, (digit) => persianDigits[parseInt(digit)])
    }

    const formatGPA = (value: number): string => {
      return formatPersianNumber(value.toFixed(2))
    }

    const scoresHTML = scores
      .map(
        (s) => `
      <tr class="score-row">
        <td>${s.subject.name}</td>
        <td style="text-align: center;">${formatPersianNumber(Math.round(s.subject.coefficient || 1))}</td>
        <td style="text-align: center;">${s.score !== null ? formatPersianNumber(s.score.toFixed(2)) : '<span style="color: #dc2626; font-weight: bold;">غایب</span>'}</td>
      </tr>
    `
      )
      .join('')

    return `
      <!DOCTYPE html>
      <html dir="rtl" lang="fa">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>کارنامه دانش‌آموز</title>
        <link href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css" rel="stylesheet" type="text/css" />
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: 'Vazirmatn', Tahoma, Arial, sans-serif;
            direction: rtl;
            color: #000;
            line-height: 1.6;
          }
          
          .container {
            max-width: 700px;
            margin: 0 auto;
            padding: 15px;
          }
          
          .header {
            text-align: center;
            margin-bottom: 8px;
            border-bottom: 1px solid #000;
            padding-bottom: 6px;
          }
          
          .school-name {
            font-size: 14px;
            font-weight: bold;
            color: #000;
            margin-bottom: 3px;
          }
          
          .student-info {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr 1fr;
            gap: 6px;
            margin-bottom: 8px;
            border: 1px solid #000;
            padding: 6px;
          }
          
          .info-item {
            display: flex;
            flex-direction: column;
          }
          
          .info-label {
            font-size: 9px;
            color: #6b7280;
            font-weight: 600;
            margin-bottom: 2px;
          }
          
          .info-value {
            font-size: 10px;
            color: #1f2937;
            font-weight: 500;
          }
          
          .scores-section {
            margin-bottom: 20px;
          }
          
          .section-title {
            font-size: 12px;
            font-weight: bold;
            color: #000;
            margin-bottom: 6px;
            padding-bottom: 4px;
            border-bottom: 1px solid #000;
          }
          
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 15px;
          }
          
          th {
            border: 1px solid #000;
            color: #000;
            padding: 3px;
            text-align: right;
            font-weight: 600;
            font-size: 9px;
            background-color: #f5f5f5;
          }
          
          td {
            padding: 3px;
            border: 1px solid #000;
            text-align: right;
            font-size: 9px;
          }
          
          .score-row:nth-child(even) {
            background-color: #f9f9f9;
          }
          
          .score-row:nth-child(odd) {
            background-color: #ffffff;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <!-- Header -->
          <div class="header">
            <div class="school-name">هنرستان جوار شرکت پالایش نفت بندرعباس</div>
          </div>
          
          <!-- Student Information -->
          <div class="student-info">
            <div class="info-item">
              <span class="info-label">نام و نام خانوادگی</span>
              <span class="info-value">${student.full_name}</span>
            </div>
            <div class="info-item">
              <span class="info-label">کد ملی</span>
              <span class="info-value">${student.national_id || 'ثبت نشده'}</span>
            </div>
            <div class="info-item">
              <span class="info-label">کلاس</span>
              <span class="info-value">${student.class.name}</span>
            </div>
            <div class="info-item">
              <span class="info-label">رتبه در کلاس</span>
              <span class="info-value">${classRank ? formatPersianNumber(classRank) : 'محاسبه نشده'}</span>
            </div>
          </div>
          
          <!-- Scores Section -->
          <div class="scores-section">
            <div class="section-title">نمرات دروس</div>
            <table>
              <thead>
                <tr>
                  <th style="width: 60%;">درس</th>
                  <th style="width: 15%; text-align: center;">ضریب</th>
                  <th style="width: 30%; text-align: center;">نمره</th>
                </tr>
              </thead>
              <tbody>
                ${scoresHTML}
              </tbody>
            </table>
            
            <!-- GPA Section -->
            <div style="margin-top: 15px; text-align: center; border: 1px solid #000; padding: 10px; background-color: #f5f5f5;">
              <span style="font-size: 14px; font-weight: bold;">معدل کلی: ${formatGPA(gpa)}</span>
            </div>
          </div>
          
          <!-- Manager Signature Section -->
          <div style="margin-top: 30px; text-align: center;">
            <div style="font-size: 14px; font-weight: bold; margin-bottom: 25px;">مهر و امضای مدیر</div>
            <div style="height: 40px; border-bottom: 1px solid #333; width: 150px; margin: 0 auto;"></div>
          </div>
        </div>
      </body>
      </html>
    `
  }

  /**
   * Generate HTML template for class report cards (2 per page)
   */
  private static generateClassReportCardsHTML(
    studentsData: Array<{
      student: StudentDetail
      scores: ScoreDetail[]
      gpa: number
      classRank?: number
    }>
  ): string {
    const formatPersianNumber = (num: number | string): string => {
      const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
      return String(num).replace(/\d/g, (digit) => persianDigits[parseInt(digit)])
    }

    const formatGPA = (value: number): string => {
      return formatPersianNumber(value.toFixed(2))
    }

    // Generate single report card HTML (same format as individual report card)
    const generateSingleReportCard = (studentData: any) => {
      const { student, scores, gpa, classRank } = studentData
      
      const scoresHTML = scores
        .map(
          (s: any) => `
        <tr class="score-row">
          <td>${s.subject.name}</td>
          <td style="text-align: center;">${formatPersianNumber(Math.round(s.subject.coefficient || 1))}</td>
          <td style="text-align: center;">${s.score !== null ? formatPersianNumber(s.score.toFixed(2)) : '<span style="color: #dc2626; font-weight: bold;">غایب</span>'}</td>
        </tr>
      `
        )
        .join('')

      return `
        <div class="container">
          <!-- Header -->
          <div class="header">
            <div class="school-name">هنرستان جوار شرکت پالایش نفت بندرعباس</div>
          </div>
          
          <!-- Student Information -->
          <div class="student-info">
            <div class="info-item">
              <span class="info-label">نام و نام خانوادگی</span>
              <span class="info-value">${student.full_name}</span>
            </div>
            <div class="info-item">
              <span class="info-label">کد ملی</span>
              <span class="info-value">${student.national_id || 'ثبت نشده'}</span>
            </div>
            <div class="info-item">
              <span class="info-label">کلاس</span>
              <span class="info-value">${student.class.name}</span>
            </div>
            <div class="info-item">
              <span class="info-label">رتبه در کلاس</span>
              <span class="info-value">${classRank ? formatPersianNumber(classRank) : 'محاسبه نشده'}</span>
            </div>
          </div>
          
          <!-- Scores Section -->
          <div class="scores-section">
            <div class="section-title">نمرات دروس</div>
            <table>
              <thead>
                <tr>
                  <th style="width: 60%;">درس</th>
                  <th style="width: 15%; text-align: center;">ضریب</th>
                  <th style="width: 30%; text-align: center;">نمره</th>
                </tr>
              </thead>
              <tbody>
                ${scoresHTML}
              </tbody>
            </table>
            
            <!-- GPA Section -->
            <div style="margin-top: 8px; text-align: center; border: 1px solid #000; padding: 5px; background-color: #f5f5f5;">
              <span style="font-size: 10px; font-weight: bold;">معدل کلی: ${formatGPA(gpa)}</span>
            </div>
          </div>
          
          <!-- Manager Signature Section -->
          <div style="margin-top: 15px; text-align: center;">
            <div style="font-size: 10px; font-weight: bold; margin-bottom: 15px;">مهر و امضای مدیر</div>
            <div style="height: 25px; border-bottom: 1px solid #333; width: 100px; margin: 0 auto;"></div>
          </div>
        </div>
      `
    }

    // Group students in pairs (2 per page)
    const pages = []
    for (let i = 0; i < studentsData.length; i += 2) {
      const student1 = studentsData[i]
      const student2 = studentsData[i + 1]
      
      let pageContent = generateSingleReportCard(student1)
      
      if (student2) {
        pageContent += `
          <div style="margin-top: 20px; border-top: 2px dashed #ccc; padding-top: 15px;">
            ${generateSingleReportCard(student2)}
          </div>
        `
      }
      
      pages.push(pageContent)
    }

    // Join pages with page breaks
    const pagesHTML = pages.map((page, index) => {
      return `${index > 0 ? '<div class="page-break"></div>' : ''}${page}`
    }).join('')

    return `
      <!DOCTYPE html>
      <html dir="rtl" lang="fa">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>کارنامه کلاس</title>
        <link href="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/Vazirmatn-font-face.css" rel="stylesheet" type="text/css" />
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          
          body {
            font-family: 'Vazirmatn', Tahoma, Arial, sans-serif;
            direction: rtl;
            color: #000;
            line-height: 1.6;
          }
          
          .page-break {
            page-break-before: always;
          }
          
          .container {
            max-width: 550px;
            margin: 0 auto;
            padding: 8px;
          }
          
          .header {
            text-align: center;
            margin-bottom: 8px;
            border-bottom: 1px solid #000;
            padding-bottom: 6px;
          }
          
          .school-name {
            font-size: 14px;
            font-weight: bold;
            color: #000;
            margin-bottom: 3px;
          }
          
          .student-info {
            display: grid;
            grid-template-columns: 1fr 1fr 1fr 1fr;
            gap: 6px;
            margin-bottom: 8px;
            border: 1px solid #000;
            padding: 6px;
          }
          
          .info-item {
            display: flex;
            flex-direction: column;
          }
          
          .info-label {
            font-size: 9px;
            color: #6b7280;
            font-weight: 600;
            margin-bottom: 2px;
          }
          
          .info-value {
            font-size: 10px;
            color: #1f2937;
            font-weight: 500;
          }
          
          .scores-section {
            margin-bottom: 12px;
          }
          
          .section-title {
            font-size: 12px;
            font-weight: bold;
            color: #000;
            margin-bottom: 6px;
            padding-bottom: 4px;
            border-bottom: 1px solid #000;
          }
          
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 8px;
          }
          
          th {
            border: 1px solid #000;
            color: #000;
            padding: 3px;
            text-align: right;
            font-weight: 600;
            font-size: 9px;
            background-color: #f5f5f5;
          }
          
          td {
            padding: 3px;
            border: 1px solid #000;
            text-align: right;
            font-size: 9px;
          }
          
          .score-row:nth-child(even) {
            background-color: #f9f9f9;
          }
          
          .score-row:nth-child(odd) {
            background-color: #ffffff;
          }
        </style>
      </head>
      <body>
        ${pagesHTML}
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