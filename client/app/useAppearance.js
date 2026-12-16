import { useLayoutEffect, useState } from 'react'

function stored(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function remember(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* The preference still applies to this page. */
  }
}

export function useAppearance() {
  const [theme, setTheme] = useState(() => {
    const value = stored('appearance.theme')
    return value === 'light' || value === 'dark' ? value : 'system'
  })
  const [panelCollapsed, setPanelCollapsed] = useState(() => stored('appearance.headerCollapsed') === 'true')

  useLayoutEffect(() => {
    const root = document.documentElement
    if (theme === 'system') root.removeAttribute('data-theme')
    else root.dataset.theme = theme === 'dark' ? 'workspace-dark' : 'workspace'
    for (const meta of document.querySelectorAll('meta[name="theme-color"][data-scheme]')) {
      const scheme = meta.dataset.scheme
      meta.media =
        theme === 'system' ? `(prefers-color-scheme: ${scheme})` : scheme === theme ? 'all' : 'not all'
    }
  }, [theme])

  function chooseTheme(value) {
    setTheme(value)
    remember('appearance.theme', value)
  }
  function togglePanel() {
    setPanelCollapsed(!panelCollapsed)
    remember('appearance.headerCollapsed', String(!panelCollapsed))
  }
  return { theme, chooseTheme, panelCollapsed, togglePanel }
}
