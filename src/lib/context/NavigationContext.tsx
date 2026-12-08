'use client'

import React, { createContext, useContext, useState, useCallback } from 'react'

interface NavigationState {
  isLoading: boolean
  currentPath: string
}

interface NavigationContextType {
  state: NavigationState
  setLoading: (loading: boolean) => void
  setCurrentPath: (path: string) => void
}

const NavigationContext = createContext<NavigationContextType | undefined>(
  undefined
)

export function NavigationProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<NavigationState>({
    isLoading: false,
    currentPath: '/',
  })

  const setLoading = useCallback((loading: boolean) => {
    setState((prev) => ({ ...prev, isLoading: loading }))
  }, [])

  const setCurrentPath = useCallback((path: string) => {
    setState((prev) => ({ ...prev, currentPath: path }))
  }, [])

  return (
    <NavigationContext.Provider value={{ state, setLoading, setCurrentPath }}>
      {children}
    </NavigationContext.Provider>
  )
}

export function useNavigation() {
  const context = useContext(NavigationContext)
  if (!context) {
    throw new Error('useNavigation must be used within NavigationProvider')
  }
  return context
}
