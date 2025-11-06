"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { useToast } from "@/hooks/use-toast"
import { useAuthStore } from "../store/useAuth"
// import WordTable from "../components/WordTable" // WordTable endi bu yerda ishlatilmaydi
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
  const { user } = useAuthStore()
  const { toast } = useToast()
  const router = useRouter()

  useEffect(() => {
    fetchUserWords()
    fetchUserProfile() // Foydalanuvchi ma'lumotlarini yangilash
  }, [])

  const fetchUserProfile = async () => {
    try {
      const response = await api.get("/me")
      // Zustand store ni yangilash
      const { setAuth, token } = useAuthStore.getState()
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
              <div>
                <strong>Daraja:</strong> <Badge variant="secondary">{user?.rank}</Badge>
              </div>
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

      {/* "Barcha so'zlar" kartasi bu yerdan olib tashlandi */}
    </div>
  )
}
