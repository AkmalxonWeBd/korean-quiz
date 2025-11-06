"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/contexts/auth-context"
import { useLanguage } from "@/contexts/language-context"
import { useToast } from "@/hooks/use-toast"

interface UserProfileProps {
  onBack: () => void
}

export default function UserProfile({ onBack }: UserProfileProps) {
  const { user, updateUser } = useAuth()
  const { t } = useLanguage()
  const { toast } = useToast()
  const [isEditing, setIsEditing] = useState(false)
  const [formData, setFormData] = useState({
    telegramPhone: user?.telegramPhone || "",
    email: user?.email || "",
  })

  if (!user) return null

  const handleSave = () => {
    updateUser({
      telegramPhone: formData.telegramPhone,
      email: formData.email,
    })
    setIsEditing(false)
    toast({
      title: t("common.success"),
      description: t("profile.profileUpdated"),
    })
  }

  const handleCancel = () => {
    setFormData({
      telegramPhone: user.telegramPhone,
      email: user.email || "",
    })
    setIsEditing(false)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Button variant="outline" onClick={onBack}>
            ← {t("common.back")}
          </Button>
          <h1 className="text-3xl font-bold text-gray-900">{t("profile.userProfile")}</h1>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t("profile.personalInfo")}</CardTitle>
              <CardDescription>Sizning hisob ma'lumotlaringiz</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>{t("auth.username")}</Label>
                <Input value={user.username} disabled className="mt-1" />
              </div>

              <div>
                <Label>{t("auth.telegramPhone")}</Label>
                <Input
                  value={isEditing ? formData.telegramPhone : user.telegramPhone}
                  onChange={(e) => setFormData({ ...formData, telegramPhone: e.target.value })}
                  disabled={!isEditing}
                  className="mt-1"
                />
              </div>

              <div>
                <Label>{t("auth.email")}</Label>
                <Input
                  value={isEditing ? formData.email : user.email || ""}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  disabled={!isEditing}
                  placeholder="Email manzili"
                  className="mt-1"
                />
              </div>

              <div className="flex gap-2">
                {isEditing ? (
                  <>
                    <Button onClick={handleSave}>{t("common.save")}</Button>
                    <Button variant="outline" onClick={handleCancel}>
                      {t("common.cancel")}
                    </Button>
                  </>
                ) : (
                  <Button onClick={() => setIsEditing(true)}>{t("common.edit")}</Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("profile.quizStatistics")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span>Ro'yxatdan o'tgan sana:</span>
                <span>{new Date(user.createdAt).toLocaleDateString("uz-UZ")}</span>
              </div>
              <div className="flex justify-between">
                <span>Oxirgi kirish:</span>
                <span>{new Date(user.lastLogin).toLocaleDateString("uz-UZ")}</span>
              </div>
              <div className="flex justify-between">
                <span>{t("dashboard.totalQuizzes")}</span>
                <span className="font-semibold">{user.quizStats.totalQuizzes}</span>
              </div>
              <div className="flex justify-between">
                <span>{t("dashboard.correctAnswers")}</span>
                <span className="font-semibold">{user.quizStats.correctAnswers}</span>
              </div>
              <div className="flex justify-between">
                <span>{t("dashboard.totalAnswers")}</span>
                <span className="font-semibold">{user.quizStats.totalAnswers}</span>
              </div>
              <div className="flex justify-between">
                <span>{t("dashboard.accuracy")}</span>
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
      </div>
    </div>
  )
}
