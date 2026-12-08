import pandas as pd
import sqlite3
import re

# تابعی برای یکسان‌سازی حروف فارسی (ی و ک) و فاصله‌ها جهت مچ کردن دقیق‌تر اسم‌ها
def normalize_text(text):
    if pd.isna(text): 
        return ""
    text = str(text).strip()
    text = text.replace('ي', 'ی').replace('ك', 'ک').replace('\u200c', ' ')
    text = re.sub(r'\s+', ' ', text)
    return text

def normalize_key(text):
    return normalize_text(text).replace(" ", "")

def clean_nat_code(value):
    if pd.isna(value):
        return ""
    text = str(value).strip()
    if text.endswith(".0"):
        text = text[:-2]
    text = re.sub(r"\D", "", text)
    return text.zfill(10) if text else ""

def clean_grade(value):
    if pd.isna(value):
        return None
    text = str(value).strip()
    if text in ["", "غ", "غایب", "nan", "None"]:
        return None
    try:
        return float(text)
    except ValueError:
        return None

def add_name_mapping(mapping, first_name, last_name, nat_code):
    fname = normalize_text(first_name)
    lname = normalize_text(last_name)
    full_name = normalize_text(f"{fname} {lname}")
    reverse_name = normalize_text(f"{lname} {fname}")
    for key in [full_name, reverse_name, normalize_key(full_name), normalize_key(reverse_name)]:
        if key:
            mapping[key] = nat_code

def find_score_column(columns, preferred_col):
    normalized_preferred = normalize_key(preferred_col)
    for col in columns:
        if normalized_preferred and normalized_preferred in normalize_key(col):
            return col

    # بعضی شیت‌ها عنوان ستون نمره را اشتباه زده‌اند، اما ستون آخر همان نمره نهایی است.
    usable_columns = [col for col in columns if not str(col).startswith("Unnamed")]
    return usable_columns[-1] if usable_columns else None

def migrate_national_codes(cursor):
    cursor.execute("SELECT national_code FROM students")
    for (old_code,) in cursor.fetchall():
        new_code = clean_nat_code(old_code)
        if not new_code or new_code == old_code:
            continue

        cursor.execute("""
            SELECT id, course_name, poudman_1, poudman_2, poudman_3, poudman_4, poudman_5
            FROM grades
            WHERE national_code = ?
        """, (old_code,))
        old_grade_rows = cursor.fetchall()
        for old_id, course_name, old_p1, old_p2, old_p3, old_p4, old_p5 in old_grade_rows:
            cursor.execute("""
                SELECT id, poudman_1, poudman_2, poudman_3, poudman_4, poudman_5
                FROM grades
                WHERE national_code = ? AND course_name = ?
            """, (new_code, course_name))
            target = cursor.fetchone()
            if target:
                target_id, new_p1, new_p2, new_p3, new_p4, new_p5 = target
                merged_values = (
                    old_p1 if old_p1 is not None else new_p1,
                    old_p2 if old_p2 is not None else new_p2,
                    old_p3 if old_p3 is not None else new_p3,
                    old_p4 if old_p4 is not None else new_p4,
                    old_p5 if old_p5 is not None else new_p5,
                    target_id,
                )
                cursor.execute("""
                    UPDATE grades
                    SET poudman_1 = ?, poudman_2 = ?, poudman_3 = ?, poudman_4 = ?, poudman_5 = ?
                    WHERE id = ?
                """, merged_values)
                cursor.execute("DELETE FROM grades WHERE id = ?", (old_id,))
            else:
                cursor.execute("UPDATE grades SET national_code = ? WHERE id = ?", (new_code, old_id))

        cursor.execute("SELECT 1 FROM students WHERE national_code = ?", (new_code,))
        if cursor.fetchone():
            cursor.execute("DELETE FROM students WHERE national_code = ?", (old_code,))
        else:
            cursor.execute("UPDATE students SET national_code = ? WHERE national_code = ?", (new_code, old_code))

# ۱. اتصال به دیتابیس
conn = sqlite3.connect('school.db')
cursor = conn.cursor()

# ۲. ساخت جداول با اضافه کردن قید UNIQUE برای آپدیت کردن نمرات
cursor.executescript('''
CREATE TABLE IF NOT EXISTS students (
    national_code TEXT PRIMARY KEY,
    first_name TEXT,
    last_name TEXT,
    grade TEXT,
    major TEXT
);

CREATE TABLE IF NOT EXISTS grades (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    national_code TEXT,
    course_name TEXT,
    poudman_1 REAL,
    poudman_2 REAL,
    poudman_3 REAL,
    poudman_4 REAL,
    poudman_5 REAL,
    FOREIGN KEY (national_code) REFERENCES students (national_code),
    UNIQUE(national_code, course_name) -- این قید برای جلوگیری از رکوردهای تکراری یک درس الزامی است
);
''')
conn.commit()
migrate_national_codes(cursor)
conn.commit()

# دیکشنری برای پیدا کردن کد ملی از روی نام و نام خانوادگی
name_to_natcode = {}

print("در حال پردازش فایل پایه (نمرات پودمان 1.xlsx)...")
# ۳. خواندن فایل اصلی به عنوان فایل پایه (همه چیز به صورت String خوانده می‌شود تا صفرهای کد ملی نپرد)
df_base = pd.read_excel("نمرات پودمان 1.xlsx", sheet_name='دهم شبکه', dtype=str)

courses_base = [
    'نصب وراه اندازی سیستم های رایانه ای', 'اراِئه دهنده خدمات رایانه ای',
    'دانش فنی پایه', 'نقشه کشی فنی رایانه ای', 'الزامات محیط کار',
    'ریاضی 1', 'فیزیک'
]

# ۴. ثبت دانش‌آموزان و نمرات پودمان ۱
for index, row in df_base.iterrows():
    nat_code = clean_nat_code(row['کد ملی'])
    if not nat_code:
        continue
    
    # ساخت کلید جستجوی نام
    fname = normalize_text(row['نام'])
    lname = normalize_text(row['نام خانوادگی'])
    add_name_mapping(name_to_natcode, fname, lname, nat_code)
    
    # ثبت مشخصات دانش‌آموز
    cursor.execute('''
        INSERT OR IGNORE INTO students (national_code, first_name, last_name, grade, major)
        VALUES (?, ?, ?, ?, ?)
    ''', (nat_code, row['نام'], row['نام خانوادگی'], row['پایه'], row['رشته']))
    
    # ثبت نمرات اولیه
    for course in courses_base:
        grade_val = clean_grade(row.get(course))
                
        if grade_val is not None:
            # استفاده از UPSERT برای آپدیت یا اینسرت
            cursor.execute('''
                INSERT INTO grades (national_code, course_name, poudman_1)
                VALUES (?, ?, ?)
                ON CONFLICT(national_code, course_name)
                DO UPDATE SET poudman_1 = excluded.poudman_1
            ''', (nat_code, course, grade_val))

# ۵. پردازش فایل‌های تکمیلی سایر پودمان‌ها
# ساختار: { 'آدرس فایل': ('نام درس در دیتابیس', 'نام ستون نمره در اکسل') }
detailed_files = {
    'نمرات_کلی_ارائه_دهنده_خدمات_رایانه_ای.xlsx': ('اراِئه دهنده خدمات رایانه ای', 'درس ارائه دهنده خدمات رایانه ای'),
    'نمرات_کلی_نگهداری_سیستم_های_رایانه_ای.xlsx': ('نصب وراه اندازی سیستم های رایانه ای', 'درس نگهداری سیستم های رایانه ای')
}

poudman_sheets = {
    'پودمان اول': 'poudman_1',
    'پودمان دوم': 'poudman_2',
    'پودمان سوم': 'poudman_3',
    'پودمان چهارم': 'poudman_4',
    'پودمان پنجم': 'poudman_5'
}

for file_path, (course_name, score_col) in detailed_files.items():
    print(f"در حال پردازش فایل تکمیلی: {file_path}")
    try:
        xl = pd.ExcelFile(file_path)
        for sheet in xl.sheet_names:
            sheet_name = normalize_text(sheet)
            if sheet_name not in poudman_sheets:
                continue
            
            p_col_name = poudman_sheets[sheet_name]
            imported_count = 0
            skipped_count = 0
            
            # استفاده از skiprows=1 چون سطر اول فایل‌های شما عنوان است
            df_detail = pd.read_excel(file_path, sheet_name=sheet, skiprows=1, dtype=str)
            actual_col = find_score_column(df_detail.columns, score_col)
            if not actual_col:
                print(f"  اخطار: ستون نمره در شیت {sheet} پیدا نشد.")
                continue
            
            for _, row in df_detail.iterrows():
                nat_code = None
                
                # تلاش برای پیدا کردن کد ملی (گاهی اسم ستون کد دانش آموزی است)
                if 'کد دانش آموزی' in row and not pd.isna(row['کد دانش آموزی']):
                    nat_code = clean_nat_code(row['کد دانش آموزی'])
                else:
                    # پیدا کردن کد ملی از طریق مپینگ اسم
                    full_name_in_excel = normalize_text(row.get('نام و نام خانوادگی', ''))
                    nat_code = name_to_natcode.get(full_name_in_excel) or name_to_natcode.get(normalize_key(full_name_in_excel))
                
                if not nat_code:
                    skipped_count += 1
                    continue # اگر دانش‌آموز پیدا نشد، رد شو
                
                grade_val = clean_grade(row[actual_col])

                # ثبت یا آپدیت نمره پودمان مربوطه
                if grade_val is not None:
                    cursor.execute(f'''
                        INSERT INTO grades (national_code, course_name, {p_col_name})
                        VALUES (?, ?, ?)
                        ON CONFLICT(national_code, course_name)
                        DO UPDATE SET {p_col_name} = excluded.{p_col_name}
                    ''', (nat_code, course_name, grade_val))
                    imported_count += 1
                else:
                    skipped_count += 1
            print(f"  شیت {sheet}: {imported_count} نمره ثبت شد، {skipped_count} ردیف رد شد.")
                    
    except FileNotFoundError:
        print(f"اخطار: فایل {file_path} پیدا نشد.")

conn.commit()
conn.close()

print("دیتابیس آپدیت شد و نمرات تمام پودمان‌ها با موفقیت ادغام شدند!")
