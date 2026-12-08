'use client'

import React from 'react'

export default function SkipLink() {
  const handleSkip = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    const mainContent = document.getElementById('main-content')
    mainContent?.focus()
    mainContent?.scrollIntoView()
  }

  return (
    <a
      href="#main-content"
      onClick={handleSkip}
      className="sr-only focus:not-sr-only focus:fixed focus:top-0 focus:right-0 focus:z-50 focus:bg-primary-600 focus:text-white focus:px-4 focus:py-2 focus:rounded-b-lg"
    >
      رفتن به محتوای اصلی
    </a>
  )
}
