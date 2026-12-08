import ModuleReportViewer from '@/components/ui/ModuleReportViewer'
import Breadcrumbs from '@/components/layout/Breadcrumbs'

interface PageProps {
  params: {
    studentId: string
  }
}

export default function ModuleReportPage({ params }: PageProps) {
  const studentId = parseInt(params.studentId)

  const breadcrumbItems = [
    { label: 'خانه', href: '/' },
    { label: 'دانش‌آموزان', href: '/students' },
    { label: 'گزارش پودمانی', href: `/students/${studentId}/module-report` }
  ]

  return (
    <div className="container mx-auto px-4 py-6">
      <Breadcrumbs items={breadcrumbItems} />
      <ModuleReportViewer studentId={studentId} />
    </div>
  )
}

export async function generateMetadata({ params }: PageProps) {
  return {
    title: `گزارش پودمانی دانش‌آموز ${params.studentId}`,
    description: 'گزارش پیشرفت تحصیلی پودمانی دانش‌آموز'
  }
}