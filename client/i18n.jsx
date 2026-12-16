import { createContext, useContext, useEffect, useState } from 'react'
import { languages, resolveLanguage, translate } from '../shared/i18n.mjs'

const Language = createContext(null)
const storageKey = 'home-pc-language'

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem(storageKey)
      if (Object.hasOwn(languages, saved)) return saved
    } catch {}
    return resolveLanguage(navigator.languages || [navigator.language])
  })
  function chooseLanguage(value) {
    setLanguage(value)
    try {
      localStorage.setItem(storageKey, value)
    } catch {}
  }
  const t = (key, values) => translate(language, key, values)
  useEffect(() => {
    document.documentElement.lang = language
    document.title = `PocketLAN · ${translate(language, 'PC 会话')}`
  }, [language])
  return <Language.Provider value={{ language, chooseLanguage, t }}>{children}</Language.Provider>
}

export function useLanguage() {
  return useContext(Language)
}
