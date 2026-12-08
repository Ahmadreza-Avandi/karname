// pages/api/student-report/[studentId].js
import mysql from 'mysql2/promise';

const dbConfig = {
  host: 'localhost',
  user: 'root', // تغییر دهید
  password: '', // تغییر دهید
  database: 'naft',
  charset: 'utf8mb4'
};

export default async function handler(req, res) {
  const { studentId } = req.query;

  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const connection = await mysql.createConnection(dbConfig);

    // اطلاعات دانش‌آموز
    const [studentRows] = await connection.execute(`
      SELECT s.full_name, s.national_id, c.name as class_name, g.name as grade_name, m.name as major_name
      FROM students s
      JOIN classes c ON s.class_id = c.id
      JOIN grades g ON c.grade_id = g.id
      JOIN majors m ON c.major_id = m.id
      WHERE s.id = ?
    `, [studentId]);

    if (studentRows.length === 0) {
      await connection.end();
      return res.status(404).json({ message: 'دانش‌آموز یافت نشد' });
    }

    const student = studentRows[0];

    // اطلاعات درس‌ها و پودمان‌ها
    const [subjectsRows] = await connection.execute(`
      SELECT 
        s.id as subject_id,
        s.subject_code,
        s.name as subject_name,
        s.units,
        AVG(ms.score) as average_score
      FROM subjects s
      LEFT JOIN modules m ON s.id = m.subject_id
      LEFT JOIN module_scores ms ON m.id = ms.module_id AND ms.student_id = ?
      WHERE s.grade_id = (
        SELECT c.grade_id FROM students st 
        JOIN classes c ON st.class_id = c.id 
        WHERE st.id = ?
      )
      GROUP BY s.id, s.subject_code, s.name, s.units
      ORDER BY s.subject_code
    `, [studentId, studentId]);

    // دریافت پودمان‌ها برای هر درس
    const subjectsWithModules = await Promise.all(
      subjectsRows.map(async (subject) => {
        const [modulesRows] = await connection.execute(`
          SELECT 
            m.module_number,
            m.module_name,
            COALESCE(ms.status, 'شروع نشده') as status,
            ms.score,
            ms.notes
          FROM modules m
          LEFT JOIN module_scores ms ON m.id = ms.module_id AND ms.student_id = ?
          WHERE m.subject_id = ?
          ORDER BY m.module_number
        `, [studentId, subject.subject_id]);

        // تکمیل پودمان‌ها تا 5 عدد
        const modules = [];
        for (let i = 1; i <= 5; i++) {
          const module = modulesRows.find(m => m.module_number === i);
          modules.push({
            module_number: i,
            module_name: module ? module.module_name : 'تعریف نشده',
            status: module ? module.status : 'شروع نشده',
            score: module ? module.score : null,
            notes: module ? module.notes : null
          });
        }

        // محاسبه نتیجه
        let result = 'ارزیابی نشده';
        let resultClass = '';
        if (subject.average_score !== null) {
          const avg = Math.round(subject.average_score * 10) / 10;
          if (avg >= 17) {
            result = `عالی (${avg})`;
            resultClass = 'excellent';
          } else if (avg >= 14) {
            result = `خوب (${avg})`;
            resultClass = 'good';
          } else if (avg >= 12) {
            result = `قابل قبول (${avg})`;
            resultClass = 'acceptable';
          } else {
            result = `نیاز به تلاش بیشتر (${avg})`;
            resultClass = 'needs-work';
          }
        }

        return {
          ...subject,
          modules,
          result,
          resultClass
        };
      })
    );

    await connection.end();

    res.status(200).json({
      student,
      subjects: subjectsWithModules
    });

  } catch (error) {
    console.error('Database error:', error);
    res.status(500).json({ message: 'خطا در دریافت اطلاعات' });
  }
}