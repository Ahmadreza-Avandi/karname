"""
تولید کارنامه‌های PDF با ReportLab - راه‌حل مناسب برای ویندوز
"""
import os
from pathlib import Path
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from grade_calculator import get_all_students_with_averages, get_student_detailed_report, COURSE_COEFFICIENTS

# ثبت فونت‌های فارسی
def register_fonts():
    """ثبت فونت‌های مختلف برای فارسی"""
    font_paths = [
        # ویندوز
        ('C:/Windows/Fonts/tahoma.ttf', 'C:/Windows/Fonts/tahomabd.ttf'),
        ('C:/Windows/Fonts/arial.ttf', 'C:/Windows/Fonts/arialbd.ttf'),
        ('C:/Windows/Fonts/calibri.ttf', 'C:/Windows/Fonts/calibrib.ttf'),
        # لینوکس
        ('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'),
        # مک
        ('/System/Library/Fonts/Arial.ttf', '/System/Library/Fonts/Arial Bold.ttf'),
    ]
    
    for normal_path, bold_path in font_paths:
        try:
            pdfmetrics.registerFont(TTFont('Persian', normal_path))
            pdfmetrics.registerFont(TTFont('Persian-Bold', bold_path))
            print(f"✅ فونت بارگذاری شد: {normal_path}")
            return 'Persian', 'Persian-Bold'
        except:
            continue
    
    print("⚠️ هیچ فونت فارسی پیدا نشد، از Helvetica استفاده می‌شود")
    return 'Helvetica', 'Helvetica-Bold'

FONT_NAME, FONT_BOLD = register_fonts()

# ایجاد پوشه برای PDF
OUTPUT_DIR = 'pdf_reports'
Path(OUTPUT_DIR).mkdir(exist_ok=True)

def create_report_card(student_report, courses_list):
    """ایجاد کارنامه برای یک دانش‌آموز"""
    student = student_report['student']
    
    # استایل‌ها
    styles = getSampleStyleSheet()
    
    # استایل عنوان
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontName=FONT_BOLD,
        fontSize=14,
        alignment=1,  # center
        spaceAfter=10,
    )
    
    # استایل اطلاعات دانش‌آموز
    student_style = ParagraphStyle(
        'StudentInfo',
        parent=styles['Normal'],
        fontName=FONT_NAME,
        fontSize=10,
        alignment=1,  # center
        spaceAfter=10,
    )
    
    # المان‌های سند
    elements = []
    
    # عنوان
    title = Paragraph("هنرستان جوار شرکت پالایش نفت بندرعباس", title_style)
    elements.append(title)
    elements.append(Spacer(1, 5*mm))
    
    # اطلاعات دانش‌آموز
    student_info = f"""
    هنرجو: {student['first_name']} {student['last_name']} | 
    کد ملی: {student['national_code']} | 
    پایه: {student['grade']} {student['major']} | 
    رتبه: {student_report['rank']} از {student_report['total_students']}
    """
    student_para = Paragraph(student_info, student_style)
    elements.append(student_para)
    elements.append(Spacer(1, 10*mm))
    
    # ساخت جدول نمرات
    table_data = []
    
    # هدر جدول
    headers = ['نام درس', 'پودمان‌ها', 'نمره', 'وضعیت']
    table_data.append(headers)
    
    # داده‌های نمرات
    for course in courses_list:
        grade_data = student_report['grades'].get(
            course, 
            {'p1': None, 'p2': None, 'p3': None, 'p4': None, 'p5': None}
        )
        
        def process_grade(val):
            if val is None:
                score = 9.0
                status = "مردود"
            else:
                score = float(val)
                status = "قبول" if score >= 12 else "مردود"
            return score, status
        
        # 5 ردیف برای هر درس
        for i, period in enumerate(['پودمان ۱', 'پودمان ۲', 'پودمان ۳', 'پودمان ۴', 'پودمان ۵']):
            grade_key = f'p{i+1}'
            score, status = process_grade(grade_data[grade_key])
            
            if i == 0:  # اولین ردیف درس
                table_data.append([course, period, str(score), status])
            else:
                table_data.append(['', period, str(score), status])
    
    # معدل کل
    total_avg = student_report['weighted_average'] or 9.0
    total_status = "قبول کل" if total_avg >= 12 else "مردود کل"
    table_data.append(['معدل کل', '', f"{total_avg:.2f}", total_status])
    
    # ایجاد جدول
    table = Table(table_data, colWidths=[60*mm, 40*mm, 25*mm, 25*mm])
    
    # استایل جدول
    table_style = [
        ('BACKGROUND', (0, 0), (-1, 0), colors.lightgrey),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.black),
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('FONTNAME', (0, 0), (-1, 0), FONT_BOLD),
        ('FONTNAME', (0, 1), (-1, -1), FONT_NAME),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
        ('BACKGROUND', (0, 1), (-1, -2), colors.beige),
        ('BACKGROUND', (0, -1), (-1, -1), colors.lightgrey),
        ('GRID', (0, 0), (-1, -1), 1, colors.black),
    ]
    
    # رنگ‌بندی وضعیت
    for i, row in enumerate(table_data[1:], 1):
        if len(row) > 3:
            if 'قبول' in row[3]:
                table_style.append(('TEXTCOLOR', (3, i), (3, i), colors.green))
            else:
                table_style.append(('TEXTCOLOR', (3, i), (3, i), colors.red))
    
    table.setStyle(TableStyle(table_style))
    elements.append(table)
    
    # امضا
    elements.append(Spacer(1, 20*mm))
    signature_style = ParagraphStyle(
        'Signature',
        parent=styles['Normal'],
        fontName=FONT_NAME,
        fontSize=10,
        alignment=1,
    )
    signature = Paragraph("امضای مدیر هنرستان", signature_style)
    elements.append(signature)
    
    return elements

# دریافت لیست دانش‌آموزان
students_list = get_all_students_with_averages()
courses_list = list(COURSE_COEFFICIENTS.keys())

print(f"در حال تولید {len(students_list)} کارنامه PDF با ReportLab...")
print("="*60)

success_count = 0
error_count = 0

for idx, student_info in enumerate(students_list, 1):
    national_code = student_info['national_code']
    
    try:
        # دریافت گزارش تفصیلی
        student_report = get_student_detailed_report(national_code)
        if not student_report:
            print(f"❌ {idx:2d}. دانش‌آموز {national_code} پیدا نشد!")
            error_count += 1
            continue
        
        # نام فایل
        student = student_report['student']
        filename = f"{idx:02d}_رتبه{student_report['rank']:02d}_{student['first_name']}_{student['last_name']}.pdf"
        filepath = Path(OUTPUT_DIR) / filename
        
        # ایجاد سند PDF
        doc = SimpleDocTemplate(
            str(filepath),
            pagesize=A4,
            rightMargin=20*mm,
            leftMargin=20*mm,
            topMargin=20*mm,
            bottomMargin=20*mm
        )
        
        # ایجاد محتوا
        elements = create_report_card(student_report, courses_list)
        
        # ساخت PDF
        doc.build(elements)
        
        total_avg = student_report['weighted_average'] or 9.0
        print(f"✅ {idx:2d}. {student['first_name']:15s} {student['last_name']:15s} | معدل: {total_avg:5.2f} | رتبه: {student_report['rank']:2d}")
        success_count += 1
        
    except Exception as e:
        print(f"❌ {idx:2d}. خطا: {str(e)[:80]}")
        error_count += 1

print("="*60)
print(f"✨ {success_count} کارنامه با موفقیت تولید شد!")
if error_count > 0:
    print(f"⚠️  {error_count} کارنامه با خطا مواجه شد!")
print(f"📁 فایل‌ها در پوشه '{OUTPUT_DIR}' ذخیره شدند")