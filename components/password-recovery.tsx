"use client"

import type React from "react"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ArrowLeft, AlertCircle, CheckCircle, Mail, MessageSquare } from "lucide-react"
import { useAuth } from "@/contexts/auth-context"
import { useLanguage } from "../contexts/language-context"

export default function PasswordRecovery({ onBack, onSuccess }: PasswordRecoveryProps) {
  const [step, setStep] = useState<"method" | "contact" | "code" | "password">("method")
  const [recoveryMethod, setRecoveryMethod] = useState<"email" | "telegram">("email")
  const [contactInfo, setContactInfo] = useState("")
  const [recoveryCode, setRecoveryCode] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [generatedCode, setGeneratedCode] = useState("")
  const [error, setError] = useState("")
  const [codeSentSuccessfully, setCodeSentSuccessfully] = useState(false)

  const { requestPasswordReset, resetPassword } = useAuth()
  const { t } = useLanguage()

  const handleMethodSelect = (method: "email" | "telegram") => {
    setRecoveryMethod(method)
    setStep("contact")
    setContactInfo("")
    setError("")
  }

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    try {
      const result = await requestPasswordReset(contactInfo)
      if (result.success) {
        try {
          const apiEndpoint =
            recoveryMethod === "email" ? "/api/email/send-recovery-code" : "/api/telegram/send-recovery-code"

          const requestBody =
            recoveryMethod === "email"
              ? { email: contactInfo, recoveryCode: result.code }
              : { phoneNumber: contactInfo, recoveryCode: result.code }

          const response = await fetch(apiEndpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(requestBody),
          })

          const apiResult = await response.json()

          if (apiResult.success) {
            setCodeSentSuccessfully(true)
            setGeneratedCode("")
            setStep("code")
            toast({
              title: t("recovery.sendCode"),
              description: `Tiklash kodi ${recoveryMethod === "email" ? "email" : "Telegram"} orqali muvaffaqiyatli yuborildi`,
            })
          } else if (apiResult.fallback) {
            setGeneratedCode(apiResult.code || result.code || "")
            setCodeSentSuccessfully(false)
            setStep("code")
            toast({
              title: `${recoveryMethod === "email" ? "Email" : "Telegram"} xatolik`,
              description:
                apiResult.message ||
                `${recoveryMethod === "email" ? "Email" : "Telegram"} yuborishda xatolik, kod ekranda ko'rsatildi`,
              variant: "destructive",
            })
          } else {
            throw new Error(apiResult.error || "Unknown error")
          }
        } catch (apiError) {
          console.error(`[v0] ${recoveryMethod} API error:`, apiError)
          setGeneratedCode(result.code || "")
          setCodeSentSuccessfully(false)
          setStep("code")
          toast({
            title: `${recoveryMethod === "email" ? "Email" : "Telegram"} xizmati ishlamaydi`,
            description: `${recoveryMethod === "email" ? "Email" : "Telegram"} bilan bog'lanishda xatolik, kod ekranda ko'rsatildi`,
            variant: "destructive",
          })
        }
      } else {
        setError(result.message)
      }
    } catch (error) {
      setError(t("auth.systemError"))
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (recoveryCode.length !== 5) {
      setError("Kod 5 ta raqamdan iborat bo'lishi kerak")
      return
    }

    setStep("password")
  }

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError("")

    if (newPassword !== confirmPassword) {
      setError("Parollar mos kelmaydi")
      setIsLoading(false)
      return
    }

    if (newPassword.length < 4) {
      setError("Parol kamida 4 ta belgidan iborat bo'lishi kerak")
      setIsLoading(false)
      return
    }

    try {
      const result = await resetPassword(contactInfo, recoveryCode, newPassword)
      if (result.success) {
        toast({
          title: t("common.success"),
          description: t("recovery.passwordResetSuccess"),
        })
        onSuccess()
      } else {
        setError(result.message)
      }
    } catch (error) {
      setError(t("auth.systemError"))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-2 mb-2">
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <CardTitle className="text-xl">{t("recovery.passwordRecovery")}</CardTitle>
          </div>
          <CardDescription>
            {step === "method" && "Tiklash usulini tanlang"}
            {step === "contact" && t("recovery.enterContact")}
            {step === "code" && t("recovery.enterCode")}
            {step === "password" && "Yangi parol o'rnating"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert className="mb-4 border-red-200 bg-red-50">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <AlertDescription className="text-red-800">{error}</AlertDescription>
            </Alert>
          )}

          {step === "method" && (
            <div className="space-y-3">
              <Button
                variant="outline"
                className="w-full h-16 flex items-center justify-start gap-4 text-left bg-transparent"
                onClick={() => handleMethodSelect("email")}
              >
                <Mail className="w-6 h-6 text-blue-600" />
                <div>
                  <div className="font-medium">Email orqali</div>
                  <div className="text-sm text-gray-500">Email manzilingizga kod yuboriladi</div>
                </div>
              </Button>

              <Button
                variant="outline"
                className="w-full h-16 flex items-center justify-start gap-4 text-left bg-transparent"
                onClick={() => handleMethodSelect("telegram")}
              >
                <MessageSquare className="w-6 h-6 text-blue-600" />
                <div>
                  <div className="font-medium">Telegram orqali</div>
                  <div className="text-sm text-gray-500">Telegram raqamingizga kod yuboriladi</div>
                </div>
              </Button>
            </div>
          )}

          {step === "contact" && (
            <form onSubmit={handleRequestCode} className="space-y-4">
              <div>
                <Label htmlFor="contact-info">
                  {recoveryMethod === "email" ? t("auth.email") : t("auth.telegramPhone")}
                </Label>
                <Input
                  id="contact-info"
                  type={recoveryMethod === "email" ? "email" : "tel"}
                  value={contactInfo}
                  onChange={(e) => setContactInfo(e.target.value)}
                  placeholder={recoveryMethod === "email" ? "example@email.com" : "+998901234567"}
                  required
                  className="mt-1"
                  disabled={isLoading}
                />
                <p className="text-xs text-gray-500 mt-1">
                  Ro'yxatdan o'tishda ishlatgan {recoveryMethod === "email" ? "email manzilini" : "telefon raqamini"}{" "}
                  kiriting
                </p>
              </div>

              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setStep("method")} className="flex-1">
                  {t("common.back")}
                </Button>
                <Button type="submit" className="flex-1" disabled={isLoading}>
                  {isLoading ? "Kod yuborilmoqda..." : t("recovery.sendCode")}
                </Button>
              </div>
            </form>
          )}

          {step === "code" && (
            <>
              {codeSentSuccessfully ? (
                <Alert className="mb-4 border-green-200 bg-green-50">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-green-800">
                    <strong>{t("recovery.emailSent")}</strong> {recoveryMethod === "email" ? "Email" : "Telegram"}{" "}
                    orqali 5 xonali tiklash kodi yuborildi.
                    <br />
                    <small>Agar kod kelmasa, bir necha daqiqa kuting yoki qaytadan urinib ko'ring.</small>
                  </AlertDescription>
                </Alert>
              ) : (
                generatedCode && (
                  <Alert className="mb-4 border-amber-200 bg-amber-50">
                    <AlertCircle className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-amber-800">
                      <strong>{t("recovery.emailNotSent")}</strong> {t("recovery.yourCode")}{" "}
                      <strong>{generatedCode}</strong>
                      <br />
                      <small>{t("recovery.codeShownDueToError")}</small>
                    </AlertDescription>
                  </Alert>
                )
              )}

              <form onSubmit={handleVerifyCode} className="space-y-4">
                <div>
                  <Label htmlFor="recovery-code">{t("recovery.enterCode")}</Label>
                  <Input
                    id="recovery-code"
                    type="text"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value.replace(/\D/g, "").slice(0, 5))}
                    placeholder="12345"
                    maxLength={5}
                    required
                    className="mt-1 text-center text-lg tracking-widest"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    {codeSentSuccessfully
                      ? `${recoveryMethod === "email" ? "Email" : "Telegram"} orqali yuborilgan 5 xonali kodni kiriting`
                      : t("recovery.enterFiveDigitCode")}
                  </p>
                </div>

                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setStep("contact")} className="flex-1">
                    {t("common.back")}
                  </Button>
                  <Button type="submit" className="flex-1">
                    {t("common.confirm")}
                  </Button>
                </div>
              </form>
            </>
          )}

          {step === "password" && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <Label htmlFor="new-password">{t("recovery.newPassword")}</Label>
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="mt-1"
                  disabled={isLoading}
                />
              </div>

              <div>
                <Label htmlFor="confirm-new-password">{t("recovery.confirmNewPassword")}</Label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="mt-1"
                  disabled={isLoading}
                />
              </div>

              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep("code")}
                  className="flex-1"
                  disabled={isLoading}
                >
                  {t("common.back")}
                </Button>
                <Button type="submit" className="flex-1" disabled={isLoading}>
                  {isLoading ? "Parol o'rnatilmoqda..." : t("recovery.resetPassword")}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
