"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Trophy, Medal, Award } from "lucide-react"
import { useState, useEffect } from "react"
import { useToast } from "@/hooks/use-toast"
import api from "../lib/api"

interface PerformanceMetrics {
  mcq_percent: number
  typing_percent: number
}

interface LeaderboardUser {
  id: string
  username: string
  total_points: number
  rank: string
  position: number
  best_performances?: { [key: string]: PerformanceMetrics } // Yangi maydon
}

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([])
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()

  useEffect(() => {
    fetchLeaderboard()
  }, [])

  const fetchLeaderboard = async () => {
    try {
      setLoading(true)
      const response = await api.get("/leaderboard")
      setLeaderboard(response.data)
    } catch (error) {
      toast({
        title: "Xatolik",
        description: "Reyting jadvalini yuklashda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="container mx-auto p-4 max-w-4xl">
        <Card>
          <CardContent className="text-center p-8">
            <p>Reyting jadvali yuklanmoqda...</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const getIcon = (position: number) => {
    switch (position) {
      case 1:
        return <Trophy className="w-6 h-6 text-yellow-500" />
      case 2:
        return <Medal className="w-6 h-6 text-gray-400" />
      case 3:
        return <Award className="w-6 h-6 text-amber-600" />
      default:
        return <span className="w-6 h-6 flex items-center justify-center text-gray-500 font-bold">{position}</span>
    }
  }

  const getRankColor = (rank: string) => {
    switch (rank) {
      case "Grandmaster":
        return "bg-indigo-100 text-indigo-800" // Yangi rank uchun rang
      case "Legend":
        return "bg-purple-100 text-purple-800"
      case "Dominus":
        return "bg-red-100 text-red-800"
      case "Ascended":
        return "bg-blue-100 text-blue-800"
      case "Master":
        return "bg-green-100 text-green-800"
      case "Learner":
        return "bg-yellow-100 text-yellow-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  const PERFORMANCE_THRESHOLDS = [
    50, 200, 500, 1000, 2000, 3000, 4000, 5000, 6000, 7000, 8000, 9000, 10000, 11000, 12000, 13000, 14000, 15000,
  ]

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Reyting jadvali</CardTitle>
          <CardDescription>Eng yaxshi o'quvchilar</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {leaderboard.map((user, index) => (
              <div
                key={user.id}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 rounded-lg border bg-white hover:shadow-md transition-shadow"
              >
                <div className="flex items-center space-x-4 mb-2 sm:mb-0">
                  {getIcon(user.position)}
                  <div>
                    <p className="font-medium">{user.username}</p>
                    <Badge className={getRankColor(user.rank)}>{user.rank}</Badge>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-4 w-full sm:w-auto">
                  <div className="text-right sm:text-left mb-2 sm:mb-0">
                    <p className="text-lg font-bold">{user.total_points.toLocaleString()}</p>
                    <p className="text-sm text-gray-600">ball</p>
                  </div>
                  {user.best_performances && Object.keys(user.best_performances).length > 0 && (
                    <div className="flex flex-wrap gap-2 text-xs text-gray-700">
                      {PERFORMANCE_THRESHOLDS.map((threshold) => {
                        const key = String(threshold)
                        const performance = user.best_performances?.[key]
                        return performance ? (
                          <Badge key={key} variant="outline" className="flex-shrink-0">
                            &lt;{threshold}: MCQ {performance.mcq_percent}% / Typing {performance.typing_percent}%
                          </Badge>
                        ) : null
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
