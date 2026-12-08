// Utilities for keyboard navigation support

export function useKeyboardNavigation(
  items: HTMLElement[],
  onSelect?: (index: number) => void
) {
  let currentIndex = 0

  const handleKeyDown = (e: KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        e.preventDefault()
        currentIndex = (currentIndex + 1) % items.length
        items[currentIndex]?.focus()
        onSelect?.(currentIndex)
        break

      case 'ArrowUp':
      case 'ArrowLeft':
        e.preventDefault()
        currentIndex = (currentIndex - 1 + items.length) % items.length
        items[currentIndex]?.focus()
        onSelect?.(currentIndex)
        break

      case 'Home':
        e.preventDefault()
        currentIndex = 0
        items[currentIndex]?.focus()
        onSelect?.(currentIndex)
        break

      case 'End':
        e.preventDefault()
        currentIndex = items.length - 1
        items[currentIndex]?.focus()
        onSelect?.(currentIndex)
        break
    }
  }

  return { handleKeyDown, currentIndex }
}

export function focusFirstElement(container: HTMLElement): void {
  const focusableElements = container.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )
  ;(focusableElements[0] as HTMLElement)?.focus()
}

export function focusLastElement(container: HTMLElement): void {
  const focusableElements = container.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )
  ;(focusableElements[focusableElements.length - 1] as HTMLElement)?.focus()
}

export function trapFocus(
  container: HTMLElement,
  e: KeyboardEvent
): void {
  if (e.key !== 'Tab') return

  const focusableElements = container.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  )

  const firstElement = focusableElements[0] as HTMLElement
  const lastElement = focusableElements[focusableElements.length - 1] as HTMLElement

  if (e.shiftKey) {
    if (document.activeElement === firstElement) {
      e.preventDefault()
      lastElement?.focus()
    }
  } else {
    if (document.activeElement === lastElement) {
      e.preventDefault()
      firstElement?.focus()
    }
  }
}
