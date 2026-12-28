'use client'

import * as React from 'react'

type Theme = 'light' | 'dark' | 'system'

interface ThemeProviderProps {
  children: React.ReactNode
  attribute?: string
  defaultTheme?: Theme
  enableSystem?: boolean
  disableTransitionOnChange?: boolean
  storageKey?: string
}

interface ThemeContextValue {
  theme: Theme
  resolvedTheme: Theme
  setTheme: (theme: Theme) => void
}

const ThemeContext = React.createContext<ThemeContextValue>({
  theme: 'light',
  resolvedTheme: 'light',
  setTheme: () => {},
})

function applyTheme(theme: Theme, isSystemDark: boolean) {
  const isDark = theme === 'dark' || (theme === 'system' && isSystemDark)
  document.documentElement.classList.toggle('dark', isDark)
}

/**
 * Flash-free replacement for `next-themes`' ThemeProvider.
 *
 * next-themes injects an inline <script> tag into the React tree for theme
 * bootstrapping; React 19 rejects script elements inside components. Nothing
 * else in the app reads the theme from localStorage, so the inline script
 * added no value — the theme is applied directly on mount instead.
 */
export function ThemeProvider({
  children,
  defaultTheme = 'light',
  storageKey = 'theme',
}: ThemeProviderProps) {
  const [theme, setThemeState] = React.useState<Theme>(defaultTheme)
  const [systemDark, setSystemDark] = React.useState(false)

  React.useEffect(() => {
    try {
      const stored = window.localStorage.getItem(storageKey) as Theme | null
      if (stored === 'light' || stored === 'dark' || stored === 'system') {
        setThemeState(stored)
      }
    } catch {
      // localStorage unavailable — keep the default
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    setSystemDark(media.matches)
    const listener = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [storageKey])

  React.useEffect(() => {
    applyTheme(theme, systemDark)
  }, [theme, systemDark])

  const setTheme = React.useCallback(
    (next: Theme) => {
      setThemeState(next)
      try {
        window.localStorage.setItem(storageKey, next)
      } catch {
        // non-fatal
      }
    },
    [storageKey],
  )

  const resolvedTheme: Theme = theme === 'system' ? (systemDark ? 'dark' : 'light') : theme

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

/**
 * Drop-in replacement for `next-themes`' useTheme so existing consumers keep
 * their import shape.
 */
export function useTheme() {
  return React.useContext(ThemeContext)
}
