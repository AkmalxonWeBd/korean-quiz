"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input" // Input komponentini import qilamiz
import { Label } from "@/components/ui/label" // Label komponentini import qilamiz
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "../store/useAuth"
import api from "../lib/api"

interface Word {
  id: number
  ko: string
  uz: string
  level: number
}

export default function Dashboard() {
  const [userWords, setUserWords] = useState<Word[]>([]) // Faqat foydalanuvchi so'zlari qoladi
  const [loading, setLoading] = useState(false) // Bu loading endi faqat so'z qo'shish/olib tashlash uchun emas, balki kelajakda boshqa amallar uchun
  const { user, setAuth, token } = useAuthStore() // setAuth va token ni olamiz
  const { toast } = useToast()
  const router = useRouter()

  // Vaqt chegaralari uchun holatlar
  const [mcqTimeLimit, setMcqTimeLimit] = useState(user?.mcq_time_limit || 5)
  const [typingTimeLimit, setTypingTimeLimit] = useState(user?.typing_time_limit || 20)

  useEffect(() => {
    fetchUserWords()
    fetchUserProfile() // Foydalanuvchi ma'lumotlarini yangilash
  }, [])

  // Foydalanuvchi ma'lumotlari o'zgarganda vaqt chegaralarini yangilash
  useEffect(() => {
    if (user) {
      setMcqTimeLimit(user.mcq_time_limit || 5)
      setTypingTimeLimit(user.typing_time_limit || 20)
    }
  }, [user])

  const fetchUserProfile = async () => {
    try {
      const response = await api.get("/me")
      // Zustand store ni yangilash
      if (token) {
        setAuth(token, response.data)
      }
    } catch (error) {
      console.error("Error fetching user profile:", error)
    }
  }

  const fetchUserWords = async () => {
    try {
      const response = await api.get("/user-words")
      setUserWords(response.data)
    } catch (error) {
      console.error("Error fetching user words:", error)
    }
  }

  const handleStartTest = () => {
    if (userWords.length < 5) {
      toast({
        title: "Ogohlantirish",
        description: "Test boshlash uchun kamida 5 ta so'z kerak",
        variant: "destructive",
      })
      return
    }
    router.push("/test")
  }

  const handleEditWords = () => {
    router.push("/words") // Yangi so'zlarni boshqarish sahifasiga yo'naltiramiz
  }

  const handleSaveSettings = async () => {
    setLoading(true)
    try {
      const response = await api.post("/user/settings", {
        mcq_time_limit: mcqTimeLimit,
        typing_time_limit: typingTimeLimit,
      })
      // Sozlamalar muvaffaqiyatli saqlangandan so'ng, foydalanuvchi ma'lumotlarini yangilash
      if (token && user) {
        setAuth(token, {
          ...user,
          mcq_time_limit: response.data.mcq_time_limit,
          typing_time_limit: response.data.typing_time_limit,
        })
      }
      toast({
        title: "Muvaffaqiyat",
        description: "Sozlamalar saqlandi.",
      })
    } catch (error: any) {
      toast({
        title: "Xatolik",
        description: error.response?.data?.error || "Sozlamalarni saqlashda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const PERFORMANCE_THRESHOLDS = [
    50, 200, 500, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 14000, 15000,
  ]

  return (
    <div className="container mx-auto p-4 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Profil</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <p>
                <strong>Ism:</strong> {user?.username}
              </p>
              <p>
                <strong>Balllar:</strong> {user?.total_points}
              </p>
              <p>
                <strong>Daraja:</strong> <Badge variant="secondary">{user?.rank}</Badge>
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mening so'zlarim</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <p className="text-2xl font-bold">{userWords.length}</p>
              <p className="text-sm text-gray-600">ta so'z tanlangan</p>
              <Button onClick={handleStartTest} className="w-full" disabled={userWords.length < 5}>
                Test boshlash
              </Button>
              <Button onClick={handleEditWords} variant="outline" className="w-full mt-2 bg-transparent">
                So'zlarni tahrirlash
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Eng yaxshi natijalar</CardTitle>
            <CardDescription>Har bir so'z soni bo'yicha eng yuqori test natijalaringiz</CardDescription>
          </CardHeader>
          <CardContent>
            {user?.best_performances && Object.keys(user.best_performances).length > 0 ? (
              <div className="grid grid-cols-1 gap-2">
                {PERFORMANCE_THRESHOLDS.map((threshold) => {
                  const key = String(threshold)
                  const performance = user.best_performances?.[key]
                  return performance ? (
                    <div key={key} className="flex justify-between items-center text-sm">
                      <span className="font-medium">
                        {"<"}
                        {threshold} so'z:
                      </span>
                      <span>
                        MCQ {performance.mcq_percent}% / Yozish {performance.typing_percent}%
                      </span>
                    </div>
                  ) : null
                })}
              </div>
            ) : (
              <p className="text-center text-gray-600 text-sm">Hali test natijalari mavjud emas.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Yangi: Test vaqt sozlamalari kartasi */}
      <Card>
        <CardHeader>
          <CardTitle>Test vaqt sozlamalari</CardTitle>
          <CardDescription>Har bir test bosqichi uchun vaqt chegarasini belgilang (soniyalarda).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="mcq-time-limit">MCQ bosqichi vaqti</Label>
            <Input
              id="mcq-time-limit"
              type="number"
              value={mcqTimeLimit}
              onChange={(e) => setMcqTimeLimit(Number(e.target.value))}
              min="1"
              max="60"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="typing-time-limit">Yozish bosqichi vaqti</Label>
            <Input
              id="typing-time-limit"
              type="number"
              value={typingTimeLimit}
              onChange={(e) => setTypingTimeLimit(Number(e.target.value))}
              min="1"
              max="120"
            />
          </div>
          <Button onClick={handleSaveSettings} className="w-full" disabled={loading}>
            {loading ? "Saqlanmoqda..." : "Sozlamalarni saqlash"}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
