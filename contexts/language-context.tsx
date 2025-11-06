"use client"

import React, { createContext, useContext, useEffect, useMemo, useState } from "react"

import en from "../locales/en.json"
import ko from "../locales/ko.json"
import ru from "../locales/ru.json"
import uz from "../locales/uz.json"

type Language = "en" | "ko" | "ru" | "uz"

interface LanguageContextValue {
  locale: Language
  setLocale: (l: Language) => void
  languages: Language[]
  t: (key: string) => string
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined)

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Language>("uz")
  const languages: Language[] = ["uz", "en", "ko", "ru"]

  useEffect(() => {
    try {
      const stored = typeof window !== "undefined" ? localStorage.getItem("locale") : null
      if (stored && ["uz", "en", "ko", "ru"].includes(stored)) {
        setLocaleState(stored as Language)
        return
      }

      if (typeof navigator !== "undefined") {
        const nav = navigator.language.slice(0, 2)
        if (["uz", "en", "ko", "ru"].includes(nav)) setLocaleState(nav as Language)
      }
    } catch (e) {
      // ignore
    }
  }, [])

  useEffect(() => {
    try {
      if (typeof window !== "undefined") localStorage.setItem("locale", locale)
    } catch (e) {
      // ignore
    }
  }, [locale])

  const setLocale = (l: Language) => setLocaleState(l)

  const translations = useMemo(() => ({ en, uz, ko, ru }), [] as const)

  const t = (key: string) => {
    const parts = key.split(".")
    let cur: any = (translations as any)[locale] ?? (translations as any)["uz"]
    for (const p of parts) {
      cur = cur?.[p]
      if (cur == null) return key
    }
    return typeof cur === "string" ? cur : key
  }

  return (
    <LanguageContext.Provider value={{ locale, setLocale, languages, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider")
  return ctx
}
