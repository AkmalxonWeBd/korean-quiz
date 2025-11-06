"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import LoginForm from "@/components/login-form"
import RegisterForm from "@/components/register-form"
import Dashboard from "@/components/dashboard"
import PasswordRecovery from "@/components/password-recovery"
import LanguageSwitcher from "../components/language-switcher"
import { useAuth } from "@/contexts/auth-context"
import { useLanguage } from "../contexts/language-context"
import en from "../locales/en.json"
import uz from "../locales/uz.json"
import ko from "../locales/ko.json"
import ru from "../locales/ru.json"

const translations = { en, uz, ko, ru } as const
const DEFAULT_LOCALE = "uz"

function t(key: string, locale = DEFAULT_LOCALE) {
  const parts = key.split(".")
  let cur: any = translations[locale] ?? translations[DEFAULT_LOCALE]
  for (const p of parts) {
    cur = cur?.[p]
    if (cur == null) return key
  }
  return typeof cur === "string" ? cur : key
}

export default function HomePage() {
  const [currentView, setCurrentView] = useState<"login" | "register" | "recovery">("login")
  const { user, isLoading } = useAuth()
  const { locale } = useLanguage()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">{t("common.loading", locale)}</p>
        </div>
      </div>
    )
  }

  if (user) {
    return <Dashboard />
  }

  if (currentView === "recovery") {
    return <PasswordRecovery onBack={() => setCurrentView("login")} onSuccess={() => setCurrentView("login")} />
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="absolute top-4 right-4">
        <LanguageSwitcher />
      </div>

      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold text-gray-900">Korean-Uzbek Quiz</CardTitle>
          <CardDescription>Learn Korean vocabulary with voice recognition</CardDescription>
        </CardHeader>
        <CardContent>
          {currentView === "login" ? (
            <LoginForm onForgotPassword={() => setCurrentView("recovery")} />
          ) : (
            <RegisterForm />
          )}

          <div className="mt-4 text-center">
            <Button
              variant="link"
              onClick={() => setCurrentView(currentView === "login" ? "register" : "login")}
              className="text-sm text-gray-600"
            >
              {currentView === "login" ? t("auth.dontHaveAccount", locale) : t("auth.alreadyHaveAccount", locale)}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
