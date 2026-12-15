import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import i18n, { isLanguage } from '../i18n.js'
import { api } from '../lib/api.js'

const STORAGE_KEY = 'glowfix.prefs'
const PrefsContext = createContext(null)

function loadPrefs() {
  const fallback = { theme: 'light', language: i18n.language || 'en' }
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    if (!stored) return fallback
    return {
      theme: stored.theme === 'dark' ? 'dark' : 'light',
      language: isLanguage(stored.language) ? stored.language : 'en',
    }
  } catch {
    return fallback
  }
}

export function PrefsProvider({ children }) {
  const [prefs, setPrefs] = useState(loadPrefs)
  const { t } = useTranslation()
  const isFirstRun = useRef(true)

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
    document.documentElement.dataset.theme = prefs.theme
    document.documentElement.lang = prefs.language
    if (i18n.language !== prefs.language) i18n.changeLanguage(prefs.language)
  }, [prefs])

  // Keep the signed-in account in sync with the chosen theme and language.
  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false
      return
    }
    if (!localStorage.getItem('glowfix.token')) return
    const timer = setTimeout(() => {
      api('/profile/settings', {
        method: 'PATCH',
        body: { theme: prefs.theme, language: prefs.language },
      }).catch(() => {})
    }, 700)
    return () => clearTimeout(timer)
  }, [prefs.theme, prefs.language])

  const setTheme = useCallback((theme) => {
    setPrefs((current) => ({ ...current, theme: theme === 'dark' ? 'dark' : 'light' }))
  }, [])

  const setLanguage = useCallback((language) => {
    const next = isLanguage(language) ? language : 'en'
    i18n.changeLanguage(next)
    setPrefs((current) => ({ ...current, language: next }))
  }, [])

  const toggleTheme = useCallback(() => {
    setPrefs((current) => ({ ...current, theme: current.theme === 'dark' ? 'light' : 'dark' }))
  }, [])

  const value = useMemo(
    () => ({ ...prefs, setTheme, setLanguage, toggleTheme, t }),
    [prefs, setTheme, setLanguage, toggleTheme, t],
  )

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>
}

export function usePrefs() {
  const context = useContext(PrefsContext)
  if (!context) throw new Error('usePrefs must be used inside PrefsProvider')
  return context
}

export function useT() {
  return usePrefs().t
}
