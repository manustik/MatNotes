import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { en } from './translations/en'
import { es } from './translations/es'

type TranslationKey = keyof typeof en
type Language = 'en' | 'es'

const translations: Record<Language, Record<string, string>> = { en, es }

interface I18nContext {
  t: (key: TranslationKey, params?: Record<string, string | number>) => string
  language: Language
  setLanguage: (lang: Language) => void
  languages: { code: Language; label: string }[]
}

const I18nCtx = createContext<I18nContext>(null!)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    return (localStorage.getItem('matnotes_lang') as Language) || 'en'
  })

  useEffect(() => {
    localStorage.setItem('matnotes_lang', language)
  }, [language])

  const t = (key: string, params?: Record<string, string | number>): string => {
    let text = translations[language]?.[key] || translations.en[key] || key
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(`{${k}}`, String(v))
      }
    }
    return text
  }

  const languages: { code: Language; label: string }[] = [
    { code: 'en', label: 'English' },
    { code: 'es', label: 'Espanol' },
  ]

  return (
    <I18nCtx.Provider value={{ t, language, setLanguage, languages }}>
      {children}
    </I18nCtx.Provider>
  )
}

export const useTranslation = () => useContext(I18nCtx)
export type { Language, TranslationKey }
