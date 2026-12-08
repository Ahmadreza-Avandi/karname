"""
تولید کارنامه‌های PDF برای همه دانش‌آموزان
"""
import os
import base64
from jinja2 import Template
from grade_calculator import get_all_students_with_averages, get_student_detailed_report, COURSE_COEFFICIENTS
from xhtml2pdf import pisa

# بارگذاری فونت به صورت base64 با حفاظت از خطا
def load_font_b64(path):
    try:
        with open(path, 'rb') as f:
            return base64.b64encode(f.read()).decode('utf-8')
    except FileNotFoundError:
        print(f"⚠️ فونت {path} پیدا نشد!")
        return None

# تلاش برای بارگذاری فونت‌ها
FONT_NORMAL_B64 = load_font_b64('C:/Windows/Fonts/tahoma.ttf')
FONT_BOLD_B64   = load_font_b64('C:/Windows/Fonts/tahomabd.ttf')

# ایجاد CSS فونت
if FONT_NORMAL_B64 and FONT_BOLD_B64:
    FONT_CSS = f"""
    @font-face {{
        font-family: 'Tahoma';
        src: url('data:font/ttf;base64,{FONT_NORMAL_B64}');
        font-weight: normal;
    }}
    @font-face {{
        font-family: 'Tahoma';
        src: url('data:font/ttf;base64,{FONT_BOLD_B64}');
        font-weight: bold;
    }}
    """
else:
    FONT_CSS = """
    body {
        font-family: Arial, sans-serif;
    }
    """
    print("⚠️ از فونت پیش‌فرض استفاده می‌شود")

# ایجاد پوشه برای PDF
OUTPUT_DIR = 'pdf_reports'
if not os.path.exists(OUTPUT_DIR):
    os.makedirs(OUTPUT_DIR)

# خواندن تمپلیت
with open('template.html', 'r', encoding='utf-8') as f:
    template = Template(f.read())

# دریافت لیست دانش‌آموزان
students_list = get_all_students_with_averages()
courses_list = list(COURSE_COEFFICIENTS.keys())

print(f"در حال تولید {len(students_list)} کارنامه PDF...")
print("="*60)

success_count = 0
error_count = 0

for idx, student_info in enumerate(students_list, 1):
    national_code = student_info['national_code']
    
    # دریافت گزارش تفصیلی
    student_report = get_student_detailed_report(national_code)
    if not student_report:
        print(f"❌ خطا: دانش‌آموز {national_code} پیدا نشد!")
        error_count += 1
        continue
    
    # آماده‌سازی داده‌ها
    grades_dict = {}
    
    for course in courses_list:
        grade_data = student_report['grades'].get(
            course, 
            {'p1': None, 'p2': None, 'p3': None, 'p4': None, 'p5': None}
        )
        course_avg = student_report['course_averages'].get(course)
        coefficient = COURSE_COEFFICIENTS[course]
        
        # پردازش هر پودمان
        def process_grade(val):
            if val is None:
                score = 9.0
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
    
    # تزریق فونت به داخل HTML اگر موجود باشد
    if FONT_NORMAL_B64 and FONT_BOLD_B64:
        rendered_html = rendered_html.replace('<style>', f'<style>\n{FONT_CSS}', 1)
    
    # ذخیره PDF
    student = student_report['student']
    filename = f"{idx:02d}_رتبه{student_report['rank']:02d}_{student['first_name']}_{student['last_name']}.pdf"
    filepath = os.path.join(OUTPUT_DIR, filename)
    
    try:
        with open(filepath, 'wb') as pdf_file:
            pisa_status = pisa.CreatePDF(
                rendered_html.encode('utf-8'),
                dest=pdf_file,
                encoding='utf-8'
            )
        
        if pisa_status.err:
            print(f"❌ {idx:2d}. خطا در تولید PDF برای {student['first_name']} {student['last_name']}")
            error_count += 1
        else:
            print(f"✅ {idx:2d}. {student['first_name']:15s} {student['last_name']:15s} | معدل: {total_weighted_average:5.2f} | رتبه: {student_report['rank']:2d}")
            success_count += 1
    except Exception as e:
        print(f"❌ {idx:2d}. خطا: {student['first_name']} {student['last_name']} - {str(e)}")
        error_count += 1

print("="*60)
print(f"✨ {success_count} کارنامه با موفقیت تولید شد!")
if error_count > 0:
    print(f"⚠️  {error_count} کارنامه با خطا مواجه شد!")
print(f"📁 فایل‌ها در پوشه '{OUTPUT_DIR}' ذخیره شدند")
print(f"📂 برای مشاهده: explorer {OUTPUT_DIR}")
