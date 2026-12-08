import type { Metadata } from 'next'
import './globals.css'
import ErrorBoundary from '@/components/layout/ErrorBoundary'
import ToastContainer from '@/components/ui/ToastContainer'
import NavigationGuard from '@/components/layout/NavigationGuard'
import SkipLink from '@/components/layout/SkipLink'
import { NavigationProvider } from '@/lib/context/NavigationContext'

export const metadata: Metadata = {
  title: 'سیستم مدیریت نمرات دانش‌آموزان',
  description: 'سیستم جامع مدیریت دانش‌آموزان، کلاس‌ها، دروس و نمرات',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="fa" dir="rtl">
      <body className="font-vazir antialiased">
        <ErrorBoundary>
          <NavigationProvider>
            <ToastContainer>
              <SkipLink />
              <NavigationGuard />
              <main id="main-content" tabIndex={-1}>
                {children}
              </main>
            </ToastContainer>
          </NavigationProvider>
        </ErrorBoundary>
      </body>
    </html>
  )
}