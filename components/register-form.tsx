"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/contexts/auth-context"
import { useLanguage } from "../contexts/language-context"
import { useToast } from "@/hooks/use-toast"

export default function RegisterForm() {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [telegramPhone, setTelegramPhone] = useState("")
  const [email, setEmail] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  const { register } = useAuth()
  const { t } = useLanguage()
  const { toast } = useToast()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (password !== confirmPassword) {
      toast({
        title: t("common.error"),
        description: "Parollar mos kelmaydi", // This specific error message not in translations yet
        variant: "destructive",
      })
      return
    }

    if (!telegramPhone.trim()) {
      toast({
        title: t("common.error"),
        description: "Telegram telefon raqami kiritilishi shart", // This specific error message not in translations yet
        variant: "destructive",
      })
      return
    }

    setIsLoading(true)

    try {
      const success = await register(username, password, telegramPhone, email)
      if (!success) {
        toast({
          title: t("common.error"),
          description: t("auth.userExists"),
          variant: "destructive",
        })
      } else {
        toast({
          title: t("common.success"),
          description: "Hisob yaratildi va tizimga kirildi", // This success message not in translations yet
        })
      }
    } catch (error) {
      toast({
        title: t("common.error"),
        description: t("auth.systemError"),
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label htmlFor="reg-username">{t("auth.username")}</Label>
        <Input
          id="reg-username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          className="mt-1"
          disabled={isLoading}
        />
      </div>

      <div>
        <Label htmlFor="telegram-phone">{t("auth.telegramPhone")}</Label>
        <Input
          id="telegram-phone"
          type="tel"
          value={telegramPhone}
          onChange={(e) => setTelegramPhone(e.target.value)}
          placeholder="+998901234567"
          required
          className="mt-1"
          disabled={isLoading}
        />
        <p className="text-xs text-gray-500 mt-1">Parolni tiklash uchun ishlatiladi</p>
      </div>

      <div>
        <Label htmlFor="email">{t("auth.email")}</Label>
        <Input
          id="email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="example@email.com"
          className="mt-1"
          disabled={isLoading}
        />
      </div>

      <div>
        <Label htmlFor="reg-password">{t("auth.password")}</Label>
        <Input
          id="reg-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="mt-1"
          disabled={isLoading}
        />
      </div>

      <div>
        <Label htmlFor="confirm-password">{t("auth.confirmPassword")}</Label>
        <Input
          id="confirm-password"
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          className="mt-1"
          disabled={isLoading}
        />
      </div>

      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading ? `${t("auth.registerButton")}...` : t("auth.registerButton")}
      </Button>
    </form>
  )
}
