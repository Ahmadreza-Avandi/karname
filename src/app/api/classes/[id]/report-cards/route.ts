import { NextRequest, NextResponse } from 'next/server'
import { PDFService } from '@/lib/services/pdf.service'
import { PrismaClient } from '@prisma/client'

const db = new PrismaClient()

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const classId = parseInt(params.id)

    if (isNaN(classId)) {
      return NextResponse.json(
        { error: 'Invalid class ID' },
        { status: 400 }
      )
    }

    // Get all students in the class with their scores
    const students = await db.student.findMany({
      where: { class_id: classId },
      include: {
        class: {
          include: {
            major: true,
            grade: true
          }
        }
      }
    })

    if (students.length === 0) {
      return NextResponse.json(
        { error: 'No students found in this class' },
        { status: 404 }
      )
    }

    // Get class info to determine major and grade
    const classInfo = await db.class.findUnique({
      where: { id: classId },
      include: {
        major: true,
        grade: true
      }
    })

    if (!classInfo) {
      return NextResponse.json(
        { error: 'Class not found' },
        { status: 404 }
      )
    }

    // Get all subjects for this class's grade and major (same logic as individual student)
    const majorCode = classInfo.major.id === 1 ? 'NET' : 'MEC' // 1=شبکه, 2=مکاترونیک
    const gradeNumber = classInfo.grade.id
    
    const allSubjects = await db.subject.findMany({
      where: {
        grade_id: classInfo.grade.id,
        OR: [
          // Include subjects specific to the major
          {
            subject_code: {
              startsWith: `${majorCode}${gradeNumber}_`
            }
          },
          // Include common subjects (COM prefix)
          {
            subject_code: {
              startsWith: `COM${gradeNumber}_`
            }
          }
        ]
      },
      orderBy: {
        name: 'asc'
      }
    })

    // Prepare students data with scores and GPA
    const studentsData = await Promise.all(
      students.map(async (student) => {
        // Get existing scores for this student
        const existingScores = await db.score.findMany({
          where: {
            student_id: student.id,
            subject_id: { in: allSubjects.map(s => s.id) }
          },
          include: {
            subject: true
          }
        })

        // Create score details array (include all subjects, even those without scores)
        const scoreDetails = allSubjects.map(subject => {
          const existingScore = existingScores.find(score => score.subject_id === subject.id)
          return {
            subject: subject,
            score: existingScore ? existingScore.score : null,
            student_id: student.id
          }
        })

        // Calculate GPA
        const validScores = scoreDetails.filter(s => s.score !== null)
        let gpa = 0
        if (validScores.length > 0) {
          const totalWeighted = validScores.reduce((sum, s) => {
            return sum + (s.score! * (s.subject.coefficient || 1))
          }, 0)
          const totalCoefficient = validScores.reduce((sum, s) => {
            return sum + (s.subject.coefficient || 1)
          }, 0)
          gpa = totalWeighted / totalCoefficient
        }

        return {
          student,
          scores: scoreDetails,
          gpa
        }
      })
    )

    // Sort by GPA for ranking
    const sortedStudents = studentsData.sort((a, b) => b.gpa - a.gpa)
    
    // Add class rank
    const studentsWithRank = sortedStudents.map((studentData, index) => ({
      ...studentData,
      classRank: index + 1
    }))

    // Generate PDF
    const pdfBuffer = await PDFService.generateClassReportCardsPDF(studentsWithRank as any)

    // Return PDF
    return new NextResponse(new Uint8Array(pdfBuffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="class-${classId}-report-cards.pdf"`
      }
    })

  } catch (error) {
    console.error('Error generating class report cards PDF:', error)
    return NextResponse.json(
      { error: 'Failed to generate PDF' },
      { status: 500 }
    )
  }
}