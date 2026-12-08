from fastapi import FastAPI, Request, Form
from fastapi.responses import HTMLResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
import sqlite3
from typing import Optional
from grade_calculator import get_all_students_with_averages, get_student_detailed_report, COURSE_COEFFICIENTS
from jinja2 import Template
from xhtml2pdf import pisa
import io

app = FastAPI()

DB_PATH = "school.db"

def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

@app.get("/", response_class=HTMLResponse)
def home():
    students_with_avg = get_all_students_with_averages()
    
    html = """
    <!DOCTYPE html>
    <html dir="rtl" lang="fa">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>سیستم مدیریت نمرات</title>
        <style>
            body { font-family: Tahoma, Arial; margin: 20px; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { border: 1px solid #ddd; padding: 10px; text-align: right; }
            th { background-color: #f2f2f2; }
            tr:nth-child(even) { background-color: #f9f9f9; }
            .btn { background-color: #007bff; color: white; padding: 8px 16px; 
                   border: none; border-radius: 4px; text-decoration: none; }
            .rank-1 { background-color: #ffd700; font-weight: bold; }
            .rank-2 { background-color: #c0c0c0; font-weight: bold; }  
            .rank-3 { background-color: #cd7f32; font-weight: bold; }
        </style>
    </head>
    <body>
        <h1>سیستم مدیریت نمرات - هنرستان جوار</h1>
        <p><strong>رتبه‌بندی بر اساس معدل وزنی (با ضرایب درس‌ها)</strong></p>
        <table>
            <tr>
                <th>رتبه</th>
                <th>نام</th>
                <th>نام خانوادگی</th>
                <th>کد ملی</th>
                <th>معدل وزنی</th>
                <th>پایه</th>
                <th>رشته</th>
                <th>عملیات</th>
            </tr>
    """
    
    for student in students_with_avg:
        avg_str = f"{student['weighted_average']:.2f}" if student['weighted_average'] else "ندارد"
        row_class = ""
        if student['rank'] == 1:
            row_class = "rank-1"
        elif student['rank'] == 2:
            row_class = "rank-2"
        elif student['rank'] == 3:
            row_class = "rank-3"
            
        html += f"""
            <tr class="{row_class}">
                <td>{student['rank']}</td>
                <td>{student['first_name']}</td>
                <td>{student['last_name']}</td>
                <td>{student['national_code']}</td>
                <td>{avg_str}</td>
                <td>{student['grade']}</td>
                <td>{student['major']}</td>
                <td><a href="/student/{student['national_code']}" class="btn">ویرایش نمرات</a></td>
            </tr>
        """
    
    html += """
        </table>
    </body>
    </html>
    """
    return html

@app.get("/student/{national_code}", response_class=HTMLResponse)
def student_grades(national_code: str):
    student_report = get_student_detailed_report(national_code)
    
    if not student_report:
        return "<h1>دانش‌آموز پیدا نشد</h1>"
    
    student = student_report['student']
    grades = student_report['grades']
    courses = list(COURSE_COEFFICIENTS.keys())
    
    html = f"""
    <!DOCTYPE html>
    <html dir="rtl" lang="fa">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>ویرایش نمرات - {student['first_name']} {student['last_name']}</title>
        <style>
            body {{ font-family: Tahoma, Arial; margin: 20px; }}
            table {{ width: 100%; border-collapse: collapse; margin: 20px 0; }}
            th, td {{ border: 1px solid #ddd; padding: 8px; text-align: center; }}
            th {{ background-color: #f2f2f2; }}
            .course-name {{ text-align: right; font-weight: bold; background-color: #e8f4fd; }}
            .coefficient {{ background-color: #fff3cd; font-weight: bold; }}
            input[type="number"] {{ width: 80px; text-align: center; }}
            .btn {{ background-color: #007bff; color: white; padding: 10px 20px; 
                   border: none; border-radius: 4px; margin: 5px; }}
            .info-box {{ background-color: #d4edda; padding: 15px; border-radius: 5px; margin: 20px 0; }}
        </style>
    </head>
    <body>
        <h1>ویرایش نمرات</h1>
        <p><a href="/">← بازگشت به لیست</a></p>
        
        <div class="info-box">
            <h3>{student['first_name']} {student['last_name']}</h3>
            <p><strong>کد ملی:</strong> {student['national_code']} | 
               <strong>پایه:</strong> {student['grade']} | 
               <strong>رشته:</strong> {student['major']}</p>
            <p><strong>رتبه در کلاس:</strong> {student_report['rank']} از {student_report['total_students']} | 
               <strong>معدل وزنی:</strong> {f"{student_report['weighted_average']:.2f}" if student_report['weighted_average'] else 'ندارد'}</p>
        </div>
        
        <form method="POST" action="/update/{national_code}">
            <table>
                <tr>
                    <th>درس</th>
                    <th>ضریب</th>
                    <th>پودمان ۱</th>
                    <th>پودمان ۲</th>
                    <th>پودمان ۳</th>
                    <th>پودمان ۴</th>
                    <th>پودمان ۵</th>
                    <th>معدل درس</th>
                </tr>
    """
    
    for course in courses:
        grade_data = grades.get(course, {'p1': None, 'p2': None, 'p3': None, 'p4': None, 'p5': None})
        coefficient = COURSE_COEFFICIENTS[course]
        course_avg = student_report['course_averages'].get(course, 0)
        
        def val(x):
            return '' if x is None else str(x)
        
        html += f"""
                <tr>
                    <td class="course-name">{course}</td>
                    <td class="coefficient">{coefficient}</td>
                    <td><input type="number" step="0.01" name="{course}|p1" value="{val(grade_data['p1'])}"></td>
                    <td><input type="number" step="0.01" name="{course}|p2" value="{val(grade_data['p2'])}"></td>
                    <td><input type="number" step="0.01" name="{course}|p3" value="{val(grade_data['p3'])}"></td>
                    <td><input type="number" step="0.01" name="{course}|p4" value="{val(grade_data['p4'])}"></td>
                    <td><input type="number" step="0.01" name="{course}|p5" value="{val(grade_data['p5'])}"></td>
                    <td><strong>{f"{course_avg:.2f}" if course_avg else '-'}</strong></td>
                </tr>
        """
    
    html += f"""
            </table>
            <div style="text-align: center; margin-top: 20px;">
                <button type="submit" class="btn">💾 ذخیره تغییرات</button>
                <a href="/download-pdf/{national_code}" class="btn" style="background-color: #dc3545; text-decoration: none;">📄 دانلود کارنامه PDF</a>
            </div>
        </form>
    </body>
    </html>
    """
    return html

@app.post("/update/{national_code}")
async def update_grades(national_code: str, request: Request):
    form_data = await request.form()
    
    conn = get_db_connection()
    cursor = conn.cursor()
    
    courses = list(COURSE_COEFFICIENTS.keys())
    
    for course in courses:
        p1 = form_data.get(f"{course}|p1", "").strip()
        p2 = form_data.get(f"{course}|p2", "").strip()
        p3 = form_data.get(f"{course}|p3", "").strip()
        p4 = form_data.get(f"{course}|p4", "").strip()
        p5 = form_data.get(f"{course}|p5", "").strip()
        
        def parse_val(v):
            return float(v) if v else None
        
        p1_val = parse_val(p1)
        p2_val = parse_val(p2)
        p3_val = parse_val(p3)
        p4_val = parse_val(p4)
        p5_val = parse_val(p5)
        
        cursor.execute("""
            INSERT INTO grades (national_code, course_name, poudman_1, poudman_2, poudman_3, poudman_4, poudman_5)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(national_code, course_name)
            DO UPDATE SET
                poudman_1 = excluded.poudman_1,
                poudman_2 = excluded.poudman_2,
                poudman_3 = excluded.poudman_3,
                poudman_4 = excluded.poudman_4,
                poudman_5 = excluded.poudman_5
        """, (national_code, course, p1_val, p2_val, p3_val, p4_val, p5_val))
    
    conn.commit()
    conn.close()
    
    return RedirectResponse(f"/student/{national_code}", status_code=303)

@app.get("/download-pdf/{national_code}")
def download_pdf(national_code: str):
    """تولید و دانلود کارنامه PDF"""
    
    # خواندن تمپلیت HTML
    try:
        with open('template.html', 'r', encoding='utf-8') as f:
            template = Template(f.read())
    except FileNotFoundError:
        return HTMLResponse("<h1>فایل template.html پیدا نشد!</h1>", status_code=404)
    
    # دریافت گزارش تفصیلی دانش‌آموز
    student_report = get_student_detailed_report(national_code)
    if not student_report:
        return HTMLResponse("<h1>دانش‌آموز پیدا نشد!</h1>", status_code=404)
    
    # آماده‌سازی داده‌ها برای تمپلیت
    courses_list = list(COURSE_COEFFICIENTS.keys())
    grades_dict = {}
    
    for course in courses_list:
        grade_data = student_report['grades'].get(course, {'p1': None, 'p2': None, 'p3': None, 'p4': None, 'p5': None})
        course_avg = student_report['course_averages'].get(course)
        coefficient = COURSE_COEFFICIENTS[course]
        
        # پردازش هر پودمان
        def process_grade(val):
            if val is None:
                score = 9.0  # نمره پیش‌فرض
                status = "مردود"
            else:
                score = float(val)
                status = "قبول" if score >= 12 else "مردود"
            return {'score': score, 'status': status}
        
        grades_dict[course] = {
            'p1': process_grade(grade_data['p1']),
            'p2': process_grade(grade_data['p2']),
            'p3': process_grade(grade_data['p3']),
            'p4': process_grade(grade_data['p4']),
            'p5': process_grade(grade_data['p5']),
            'course_average': round(course_avg, 2) if course_avg else 9.0,
            'coefficient': coefficient,
            'weighted_score': round((course_avg or 9.0) * coefficient, 2)
        }
    
    # معدل وزنی نهایی
    total_weighted_average = student_report['weighted_average'] or 9.0
    
    # رندر کردن HTML
    rendered_html = template.render(
        student=student_report['student'],
        courses_list=courses_list,
        grades_dict=grades_dict,
        total_weighted_average=round(total_weighted_average, 2),
        student_rank=student_report['rank'],
        total_students=student_report['total_students'],
        coefficients=COURSE_COEFFICIENTS
    )
    
    # تولید PDF
    pdf_buffer = io.BytesIO()
    pisa_status = pisa.CreatePDF(
        rendered_html.encode('utf-8'),
        dest=pdf_buffer,
        encoding='utf-8'
    )
    
    if pisa_status.err:
        return HTMLResponse("<h1>خطا در تولید PDF!</h1>", status_code=500)
    
    pdf_buffer.seek(0)
    
    # نام فایل
    student = student_report['student']
    filename = f"{student['first_name']}_{student['last_name']}_کارنامه.pdf"
    
    # ارسال PDF
    return Response(
        content=pdf_buffer.getvalue(),
        media_type='application/pdf',
        headers={'Content-Disposition': f'attachment; filename="{filename}"'}
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
