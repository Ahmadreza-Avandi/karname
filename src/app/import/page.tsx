import React from 'react'
import MainLayout from '@/components/layout/MainLayout'
import ExcelImportClient from './ExcelImportClient'

export default function ImportPage() {
  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            وارد کردن داده‌های دانش‌آموزان
          </h1>
          <p className="text-gray-600 mt-2">
            فایل اکسل خود را آپلود کنید تا داده‌های دانش‌آموزان وارد شوند
          </p>
        </div>

        <ExcelImportClient />
      </div>
    </MainLayout>
  )
}
