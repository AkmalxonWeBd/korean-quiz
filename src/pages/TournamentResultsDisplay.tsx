"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useToast } from "../../hooks/use-toast" // Relative path
import api from "../lib/api" // Relative path
import { useAuthStore } from "../store/useAuth" // Relative path
import { Loader2 } from "lucide-react"

interface TournamentResultsDisplayProps {
  tournamentId: string
}

interface TournamentResult {
  user_id: string
  username: string
  mcq_correct: number
  typing_correct: number
  total_time_ms: number
  incorrect_words: {
    id: number
    ko: string
    uz: string
    stage: "MCQ" | "TYPING"
    given_answer: string
  }[]
}

interface TournamentDetails {
  id: string
  name: string
  status: "pending" | "started" | "finished"
  words_list: number[] // Turnir so'zlari ID'lari
}

export default function TournamentResultsDisplay({ tournamentId }: TournamentResultsDisplayProps) {
  const [tournamentName, setTournamentName] = useState("")
  const [tournamentResults, setTournamentResults] = useState<TournamentResult[] | null>(null)
  const [tournamentWordsCount, setTournamentWordsCount] = useState(0) // Turnirdagi umumiy so'zlar soni
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()
  const router = useRouter()
  const { user } = useAuthStore()

  const fetchResults = useCallback(async () => {
    setLoading(true)
    try {
      // Turnir ma'lumotlarini olish
      const tournamentsResponse = await api.get("/tournaments")
      const allTournaments = tournamentsResponse.data as TournamentDetails[]
      const currentTournament = allTournaments.find((t) => t.id === tournamentId)

      if (!currentTournament) {
        toast({
          title: "Xatolik",
          description: "Turnir topilmadi.",
          variant: "destructive",
        })
        router.push("/tournaments")
        return
      }

      setTournamentName(currentTournament.name)
      // `words_list` endi backenddan keladi, shuning uchun uni to'g'ridan-to'g'ri ishlatamiz
      setTournamentWordsCount(currentTournament.words_list.length)

      // Natijalarni olish
      const resultsResponse = await api.get(`/tournaments/${tournamentId}/results`)
      setTournamentResults(resultsResponse.data)
    } catch (error: any) {
      toast({
        title: "Xatolik",
        description: error.response?.data?.error || "Natijalarni yuklashda xatolik yuz berdi",
        variant: "destructive",
      })
      router.push("/tournaments")
    } finally {
      setLoading(false)
    }
  }, [tournamentId, toast, router])

  useEffect(() => {
    fetchResults()
  }, [fetchResults])

  const handleBackToTournaments = () => {
    router.push("/tournaments")
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="animate-spin h-12 w-12 text-blue-600 mx-auto" />
          <p className="mt-4 text-gray-600">Natijalar yuklanmoqda...</p>
        </div>
      </div>
    )
  }

  if (!tournamentResults || tournamentResults.length === 0) {
    return (
      <div className="container mx-auto p-4 max-w-4xl">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">{tournamentName} - Natijalar</CardTitle>
            <CardDescription>Turnir yakunlandi!</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <p className="text-center text-gray-600">Natijalar hali mavjud emas yoki topilmadi.</p>
            <Button onClick={handleBackToTournaments} className="w-full mt-6">
              Turnirlar sahifasiga qaytish
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const currentUserResult = tournamentResults.find((res) => res.user_id === user?.id)

  return (
    <div className="container mx-auto p-4 max-w-4xl">
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">{tournamentName} - Natijalar</CardTitle>
          <CardDescription>Turnir yakunlandi!</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {currentUserResult && (
            <div className="text-center mb-6">
              <h3 className="text-xl font-semibold mb-2">Sizning natijangiz:</h3>
              <p className="text-lg">
                MCQ:{" "}
                <span className="font-bold text-blue-600">
                  {currentUserResult.mcq_correct}/{tournamentWordsCount}
                </span>
              </p>
              <p className="text-lg">
                Yozish:{" "}
                <span className="font-bold text-green-600">
                  {currentUserResult.typing_correct}/{tournamentWordsCount}
                </span>
              </p>
              <p className="text-lg">
                Umumiy vaqt:{" "}
                <span className="font-bold text-purple-600">
                  {(currentUserResult.total_time_ms / 1000).toFixed(2)}s
                </span>
              </p>
            </div>
          )}

          <h3 className="text-xl font-semibold mb-4">Barcha ishtirokchilar natijalari:</h3>
          {tournamentResults.length > 0 ? (
            <div className="space-y-4">
              {tournamentResults.map((result, index) => (
                <Card key={result.user_id} className="p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-bold text-lg">
                      {index + 1}. {result.username}
                    </span>
                    <span className="text-xl font-bold text-purple-600">
                      {(result.total_time_ms / 1000).toFixed(2)}s
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-sm text-gray-700">
                    <div>
                      MCQ to'g'ri: {result.mcq_correct}/{tournamentWordsCount}
                    </div>
                    <div>
                      Yozish to'g'ri: {result.typing_correct}/{tournamentWordsCount}
                    </div>
                  </div>
                  {result.incorrect_words && result.incorrect_words.length > 0 && (
                    <div className="mt-4">
                      <h4 className="font-semibold text-red-600">Noto'g'ri javob berilgan so'zlar:</h4>
                      <ul className="list-disc list-inside text-sm text-gray-700">
                        {result.incorrect_words.map((word: any, i: number) => (
                          <li key={i}>
                            ID {word.id}: {word.ko} ({word.uz}) - Bosqich: {word.stage} - Javob: "{word.given_answer}"
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          ) : (
            <p className="text-center text-gray-600">Natijalar hali mavjud emas.</p>
          )}
          <Button onClick={handleBackToTournaments} className="w-full mt-6">
            Turnirlar sahifasiga qaytish
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
