'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { useNavigation } from '@/lib/context/NavigationContext'

export default function NavigationGuard() {
  const pathname = usePathname()
  const { setCurrentPath, setLoading } = useNavigation()

  useEffect(() => {
    setCurrentPath(pathname)
    setLoading(false)
  }, [pathname, setCurrentPath, setLoading])

  return null
}
