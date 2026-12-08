// Focus management utilities for accessibility

export function manageFocus(element: HTMLElement | null) {
  if (!element) return

  // Ensure element is focusable
  if (!element.hasAttribute('tabindex')) {
    element.setAttribute('tabindex', '-1')
  }

  element.focus()
}

export function restoreFocus(previousElement: HTMLElement | null) {
  if (previousElement && document.body.contains(previousElement)) {
    previousElement.focus()
  }
}

export function getFocusableElements(
  container: HTMLElement
): HTMLElement[] {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(',')

  return Array.from(container.querySelectorAll(selector))
}

export function announceToScreenReader(message: string) {
  const announcement = document.createElement('div')
  announcement.setAttribute('role', 'status')
  announcement.setAttribute('aria-live', 'polite')
  announcement.setAttribute('aria-atomic', 'true')
  announcement.className = 'sr-only'
  announcement.textContent = message

  document.body.appendChild(announcement)

  // Remove after announcement
  setTimeout(() => {
    announcement.remove()
  }, 1000)
}

export function createLiveRegion(
  id: string,
  politeness: 'polite' | 'assertive' = 'polite'
): HTMLElement {
  const region = document.createElement('div')
  region.id = id
  region.setAttribute('role', 'status')
  region.setAttribute('aria-live', politeness)
  region.setAttribute('aria-atomic', 'true')
  region.className = 'sr-only'
  document.body.appendChild(region)
  return region
}

export function updateLiveRegion(id: string, message: string) {
  const region = document.getElementById(id)
  if (region) {
    region.textContent = message
  }
}
