import os
from pathlib import Path
from weasyprint import HTML

def convert_html_to_pdf_in_place():
    # پیدا کردن مسیر پوشه‌ای که فایل پایتون در آن در حال اجراست
    current_folder = Path(__file__).parent.absolute()
    
    # پیدا کردن تمام فایل‌های HTML درون این پوشه
    html_files = list(current_folder.glob("*.html"))
    
    if not html_files:
        print(f"هیچ فایل HTMLای در پوشه '{current_folder.name}' پیدا نشد.")
        return

    # ساخت پوشه PDF در صورتی که از قبل وجود نداشته باشد
    pdf_output_folder = current_folder / "PDF"
    pdf_output_folder.mkdir(exist_ok=True)

    print(f"تعداد {len(html_files)} فایل HTML پیدا شد. خروجی‌ها در پوشه 'PDF' ذخیره می‌شوند...")

    for html_file in html_files:
        # مشخص کردن مسیر خروجی دقیقاً داخل پوشه PDF
        pdf_file = pdf_output_folder / f"{html_file.stem}.pdf"
        
        print(f"در حال تبدیل: {html_file.name} ➔ PDF/{pdf_file.name}")
        
        try:
            # تبدیل HTML به PDF
            HTML(str(html_file)).write_pdf(str(pdf_file))
        except Exception as e:
            print(f"❌ خطا در تبدیل فایل {html_file.name}: {e}")

    print("\nعملیات تبدیل با موفقیت به پایان رسید! 🎉")

if __name__ == "__main__":
    convert_html_to_pdf_in_place()