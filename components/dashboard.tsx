"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import TestSetup from "@/components/test-setup"
import AdminPanel from "@/components/admin-panel"
import LanguageSwitcher from "@/components/language-switcher"
import { useAuth } from "@/contexts/auth-context"
import { useLanguage } from "../contexts/language-context"
import UserProfile from "@/components/user-profile"

import en from "../locales/en.json"
import uz from "../locales/uz.json"
import ko from "../locales/ko.json"
import ru from "../locales/ru.json"

const translations = { en, uz, ko, ru } as const
const DEFAULT_LOCALE = "uz"
function translate(key: string, locale = DEFAULT_LOCALE) {
  const parts = key.split(".")
  let cur: any = translations[locale] ?? translations[DEFAULT_LOCALE]
  for (const p of parts) {
    cur = cur?.[p]
    if (cur == null) return key
  }
  return typeof cur === "string" ? cur : key
}

export default function Dashboard() {
  const [currentView, setCurrentView] = useState<"main" | "test" | "admin" | "profile">("main")
  const { user, logout } = useAuth()
  const { locale } = useLanguage()

  if (!user) return null

  if (currentView === "test") {
    return <TestSetup onBack={() => setCurrentView("main")} user={user.username} />
  }

  if (currentView === "admin") {
    return <AdminPanel onBack={() => setCurrentView("main")} />
  }

  if (currentView === "profile") {
    return <UserProfile onBack={() => setCurrentView("main")} />
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            {translate("dashboard.welcome", locale).replace("{username}", user.username)}
          </h1>
          <div className="flex gap-2">
            <LanguageSwitcher />
            <Button variant="outline" onClick={() => setCurrentView("profile")}>
              {translate("dashboard.profile", locale)}
            </Button>
            <Button variant="outline" onClick={logout}>
              {translate("auth.logout", locale)}
            </Button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">🎯 {translate("dashboard.startTest", locale)}</CardTitle>
              <CardDescription>{translate("dashboard.startTestDesc", locale)}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => setCurrentView("test")} className="w-full" size="lg">
                {translate("dashboard.startTest", locale)}
              </Button>
            </CardContent>
          </Card>

          <Card className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">📊 {translate("dashboard.statistics", locale)}</CardTitle>
              <CardDescription>{translate("dashboard.statisticsDesc", locale)}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span>{translate("dashboard.totalQuizzes", locale)}</span>
                <span className="font-semibold">{user.quizStats.totalQuizzes}</span>
              </div>
              <div className="flex justify-between">
                <span>{translate("dashboard.correctAnswers", locale)}</span>
                <span className="font-semibold">{user.quizStats.correctAnswers}</span>
              </div>
              <div className="flex justify-between">
                <span>{translate("dashboard.totalAnswers", locale)}</span>
                <span className="font-semibold">{user.quizStats.totalAnswers}</span>
              </div>
              <div className="flex justify-between">
                <span>{translate("dashboard.accuracy", locale)}</span>
                <span className="font-semibold">
                  {user.quizStats.totalAnswers > 0
                    ? Math.round((user.quizStats.correctAnswers / user.quizStats.totalAnswers) * 100)
                    : 0}
                  %
                </span>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle>{translate("dashboard.howItWorks", locale)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-gray-600">
            <p>• {translate("dashboard.instruction1", locale)}</p>
            <p>• {translate("dashboard.instruction2", locale)}</p>
            <p>• {translate("dashboard.instruction3", locale)}</p>
            <p>• {translate("dashboard.instruction4", locale)}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
