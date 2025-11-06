"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { useToast } from "../../hooks/use-toast" // Relative path
import api from "../lib/api" // Relative path
import { useAuthStore } from "../store/useAuth" // Relative path
import { cn } from "@/lib/utils"
import { Loader2, CheckCircle, XCircle } from "lucide-react"

interface Word {
  id: number
  ko: string
  uz: string
  level: number
}

interface Answer {
  word_id: number
  stage: "MCQ" | "TYPING"
  answer: string
  is_correct: boolean
  time_taken_ms: number // Javob berish uchun ketgan vaqt
}

interface TournamentPlayProps {
  tournamentId: string
}

interface Tournament {
  id: string
  name: string
  host_id: string
  status: "pending" | "started" | "finished"
  participants?: { user_id: string; status: string }[]
}

export default function TournamentPlay({ tournamentId }: TournamentPlayProps) {
  const [tournamentWords, setTournamentWords] = useState<Word[]>([])
  const [currentWordIndex, setCurrentWordIndex] = useState(0)
  const [currentPhase, setCurrentPhase] = useState<"MCQ" | "TYPING" | "WAITING" | "COUNTDOWN" | "FINISHED">("WAITING")
  const [mcqOptions, setMcqOptions] = useState<string[]>([])
  const [selectedMcqAnswer, setSelectedMcqAnswer] = useState<string>("")
  const [typingInput, setTypingInput] = useState<string>("")
  const [typingMcqOptions, setTypingMcqOptions] = useState<string[]>([])
  const [selectedTypingMcqAnswer, setSelectedTypingMcqAnswer] = useState<string>("")

  const [mcqResults, setMcqResults] = useState<Answer[]>([])
  const [typingResults, setTypingResults] = useState<Answer[]>([])
  const [totalTestStartTime, setTotalTestStartTime] = useState<number | null>(null)
  const [wordStartTime, setWordStartTime] = useState<number | null>(null)

  const [showFeedback, setShowFeedback] = useState(false)
  const [isAnswerCorrect, setIsAnswerCorrect] = useState<boolean | null>(null)
  const [correctAnswerText, setCorrectAnswerText] = useState<string | null>(null)
  const feedbackTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const countdownIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const [loading, setLoading] = useState(true) // Faqat dastlabki yuklanish va natija yuborish uchun
  const [tournamentName, setTournamentName] = useState("")
  const [tournamentStatus, setTournamentStatus] = useState<string | null>(null)
  const [tournamentResults, setTournamentResults] = useState<any[] | null>(null)

  const [countdownValue, setCountdownValue] = useState(5)
  const gameStartedInternallyRef = useRef(false) // O'yinning ushbu sahifada boshlanganligini bildiradi
  const wordsFetchedRef = useRef(false) // So'zlarning bir marta yuklanganligini bildiradi

  const { toast } = useToast()
  const router = useRouter()
  const { user } = useAuthStore()

  const fetchTournamentDetails = useCallback(
    async (showLoadingIndicator = false) => {
      if (showLoadingIndicator) {
        setLoading(true)
      }
      try {
        const response = await api.get("/tournaments")
        const allTournaments = response.data as Tournament[]
        const tournament = allTournaments.find((t: any) => t.id === tournamentId)

        if (!tournament) {
          toast({
            title: "Xatolik",
            description: "Turnir topilmadi yoki siz ishtirokchi emassiz.",
            variant: "destructive",
          })
          router.push("/tournaments")
          return
        }

        setTournamentName(tournament.name)
        setTournamentStatus(tournament.status) // Update status for the new useEffect to react to

        // Fetch words if tournament is 'started' OR 'finished' and words haven't been fetched yet
        if ((tournament.status === "started" || tournament.status === "finished") && !wordsFetchedRef.current) {
          const wordsRes = await api.get(`/tournaments/${tournamentId}/words`)
          setTournamentWords(wordsRes.data)
          wordsFetchedRef.current = true // Mark words as fetched
        }
      } catch (error: any) {
        toast({
          title: "Xatolik",
          description: error.response?.data?.error || "Turnir ma'lumotlarini yuklashda xatolik yuz berdi",
          variant: "destructive",
        })
        router.push("/tournaments")
      } finally {
        if (showLoadingIndicator) {
          setLoading(false)
        }
      }
    },
    [tournamentId, toast, router, user],
  )

  const submitTournamentResults = useCallback(
    async (finalMcqResults: Answer[], finalTypingResults: Answer[]) => {
      setLoading(true) // Natijalarni yuborishda loading
      const totalTimeMs = Date.now() - (totalTestStartTime || Date.now())

      const allAnswers = [...finalMcqResults, ...finalTypingResults] // Uzatilgan argumentlardan foydalanamiz
      const mcqCorrect = finalMcqResults.filter((res) => res.is_correct).length
      const typingCorrect = finalTypingResults.filter((res) => res.is_correct).length

      try {
        await api.post(`/tournaments/${tournamentId}/submit-result`, {
          mcq_correct: mcqCorrect,
          typing_correct: typingCorrect,
          total_time_ms: totalTimeMs,
          answers: allAnswers,
        })
        toast({
          title: "Muvaffaqiyat",
          description: "Natijalaringiz yuborildi!",
        })
        // Natijalar yuborilgandan so'ng, qisqa kechikish bilan turnir ma'lumotlarini qayta yuklaymiz
        setTimeout(() => {
          fetchTournamentDetails(true) // Majburiy qayta yuklash
        }, 500) // 500ms kechikish
      } catch (error: any) {
        toast({
          title: "Xatolik",
          description: error.response?.data?.error || "Natijalarni yuborishda xatolik yuz berdi",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    },
    [tournamentId, totalTestStartTime, toast, fetchTournamentDetails], // fetchTournamentDetails ni dependencyga qo'shamiz
  )

  useEffect(() => {
    fetchTournamentDetails(true) // Initial fetch with loading indicator

    const pollingInterval = setInterval(() => fetchTournamentDetails(false), 1000) // Polling without loading indicator

    return () => {
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current)
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current)
      }
      clearInterval(pollingInterval)
    }
  }, [fetchTournamentDetails])

  // New useEffect to manage game state transitions based on tournamentStatus
  useEffect(() => {
    if (tournamentStatus === "finished") {
      // If tournament finished, and results are not yet loaded, fetch them
      if (!tournamentResults || tournamentResults.length === 0) {
        const fetchResults = async () => {
          try {
            const resultsRes = await api.get(`/tournaments/${tournamentId}/results`)
            setTournamentResults(resultsRes.data)
            setCurrentPhase("FINISHED") // Ensure this is set here
          } catch (error) {
            console.error("Error fetching tournament results:", error)
            toast({
              title: "Xatolik",
              description: "Natijalarni yuklashda xatolik yuz berdi.",
              variant: "destructive",
            })
          }
        }
        fetchResults()
      } else {
        // If tournament is finished and results are already loaded, just set phase
        setCurrentPhase("FINISHED")
      }
    } else if (tournamentStatus === "pending") {
      setCurrentPhase("WAITING")
    } else if (tournamentStatus === "started") {
      if (!gameStartedInternallyRef.current) {
        // Only start countdown once per session
        setCurrentPhase("COUNTDOWN")
        setCountdownValue(5)
        gameStartedInternallyRef.current = true
      } else if (currentPhase === "COUNTDOWN" && countdownValue === 0 && tournamentWords.length > 0) {
        // If countdown finished and words are loaded, transition to MCQ
        setCurrentPhase("MCQ")
        setTotalTestStartTime(Date.now())
        setWordStartTime(Date.now())
      }
    }
  }, [tournamentStatus, tournamentId, toast, tournamentWords.length, currentPhase, countdownValue, tournamentResults])

  // Teskari sanash logikasi
  useEffect(() => {
    if (currentPhase === "COUNTDOWN") {
      // Clear any existing interval to prevent multiple timers
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current)
      }
      countdownIntervalRef.current = setInterval(() => {
        setCountdownValue((prev) => {
          if (prev <= 1) {
            if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current)
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } else {
      // If not in COUNTDOWN phase, ensure interval is cleared
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current)
        countdownIntervalRef.current = null
      }
    }
  }, [currentPhase])

  // Har bir so'z yoki bosqich o'zgarganda variantlarni generatsiya qilish
  useEffect(() => {
    if (tournamentWords.length > 0 && (currentPhase === "MCQ" || currentPhase === "TYPING")) {
      const currentWord = tournamentWords[currentWordIndex]
      if (currentPhase === "MCQ") {
        generateMcqOptions(currentWord)
      } else {
        generateTypingOptions(currentWord)
      }
      setWordStartTime(Date.now()) // Yangi so'z/bosqich uchun vaqtni boshlash
    }
  }, [currentWordIndex, currentPhase, tournamentWords])

  const generateMcqOptions = useCallback(async (currentWord: Word) => {
    try {
      const allWordsResponse = await api.get("/words")
      const allWordsData = allWordsResponse.data
      const allWords: Word[] = Array.isArray(allWordsData?.words) ? allWordsData.words : []

      const correctAnswer = currentWord.uz
      const wrongAnswers = allWords
        .filter((w) => w.id !== currentWord.id && w.uz !== correctAnswer)
        .map((w) => w.uz)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)

      const options = [correctAnswer, ...wrongAnswers].sort(() => Math.random() - 0.5)
      setMcqOptions(options)
    } catch (error) {
      console.error("MCQ variantlarini yaratishda xatolik yuz berdi:", error)
      setMcqOptions([currentWord.uz])
    }
  }, [])

  const generateTypingOptions = useCallback(async (currentWord: Word) => {
    try {
      const allWordsResponse = await api.get("/words")
      const allWordsData = allWordsResponse.data
      const allWords: Word[] = Array.isArray(allWordsData?.words) ? allWordsData.words : []

      const correctAnswer = currentWord.ko
      const wrongAnswers = allWords
        .filter((w) => w.id !== currentWord.id && w.ko !== correctAnswer)
        .map((w) => w.ko)
        .sort(() => Math.random() - 0.5)
        .slice(0, 3)

      const options = [correctAnswer, ...wrongAnswers].sort(() => Math.random() - 0.5)
      setTypingMcqOptions(options)
    } catch (error) {
      console.error("Yozish variantlarini yaratishda xatolik yuz berdi:", error)
      setTypingMcqOptions([currentWord.ko])
    }
  }, [])

  const handleAnswerSubmission = useCallback(
    async (answerData: Omit<Answer, "time_taken_ms">) => {
      const timeTakenMs = Date.now() - (wordStartTime || Date.now())
      const fullAnswerData: Answer = { ...answerData, time_taken_ms: timeTakenMs }

      // Keyingi holatni hisoblaymiz
      let nextMcqResults = mcqResults
      let nextTypingResults = typingResults

      if (answerData.stage === "MCQ") {
        nextMcqResults = [...mcqResults, fullAnswerData]
      } else {
        nextTypingResults = [...typingResults, fullAnswerData]
      }

      setIsAnswerCorrect(fullAnswerData.is_correct)
      setShowFeedback(true)
      if (!fullAnswerData.is_correct) {
        const currentWord = tournamentWords[currentWordIndex]
        setCorrectAnswerText(fullAnswerData.stage === "MCQ" ? currentWord.uz : currentWord.ko)
      }

      feedbackTimeoutRef.current = setTimeout(() => {
        setShowFeedback(false)
        setIsAnswerCorrect(null)
        setCorrectAnswerText(null)
        setSelectedMcqAnswer("")
        setSelectedTypingMcqAnswer("")
        setTypingInput("")

        if (currentPhase === "MCQ") {
          if (currentWordIndex < tournamentWords.length - 1) {
            setCurrentWordIndex((prev) => prev + 1)
            setMcqResults(nextMcqResults) // Holatni yangilaymiz
          } else {
            setCurrentPhase("TYPING")
            setCurrentWordIndex(0)
            setMcqResults(nextMcqResults) // Holatni yangilaymiz
          }
        } else {
          // TYPING bosqichi
          if (currentWordIndex < tournamentWords.length - 1) {
            setCurrentWordIndex((prev) => prev + 1)
            setTypingResults(nextTypingResults) // Holatni yangilaymiz
          } else {
            // Oxirgi so'z bo'lsa, darhol FINISHED holatiga o'tamiz
            setCurrentPhase("FINISHED")
            submitTournamentResults(nextMcqResults, nextTypingResults) // Yangilangan natijalarni uzatamiz
          }
        }
        setWordStartTime(Date.now())
      }, 1000)
    },
    [
      currentPhase,
      currentWordIndex,
      tournamentWords,
      wordStartTime,
      mcqResults,
      typingResults,
      submitTournamentResults,
    ],
  )

  const handleMcqSubmit = async () => {
    if (!selectedMcqAnswer || showFeedback) {
      toast({
        title: "Ogohlantirish",
        description: "Javobni tanlang",
        variant: "destructive",
      })
      return
    }

    const currentWord = tournamentWords[currentWordIndex]
    const isCorrect = selectedMcqAnswer === currentWord.uz

    await handleAnswerSubmission({
      word_id: currentWord.id,
      stage: "MCQ",
      answer: selectedMcqAnswer,
      is_correct: isCorrect,
    })
  }

  const handleTypingSubmit = async () => {
    const currentWord = tournamentWords[currentWordIndex]
    const answerGiven = typingInput.trim()
    let isCorrect = false

    if (showFeedback) return

    if (!selectedTypingMcqAnswer) {
      toast({
        title: "Ogohlantirish",
        description: "Iltimos, avval variantlardan to'g'ri javobni tanlang.",
        variant: "destructive",
      })
      return
    }

    if (!typingInput.trim()) {
      toast({
        title: "Ogohlantirish",
        description: "Iltimos, tanlangan javobni yozing.",
        variant: "destructive",
      })
      return
    }

    const cleanedTypingInput = typingInput.trim().replace(/\./g, "").toLowerCase()
    const cleanedSelectedAnswer = selectedTypingMcqAnswer.trim().replace(/\./g, "").toLowerCase()

    isCorrect = cleanedTypingInput === cleanedSelectedAnswer

    await handleAnswerSubmission({
      word_id: currentWord.id,
      stage: "TYPING",
      answer: answerGiven,
      is_correct: isCorrect,
    })
  }

  const handleBackToTournaments = () => {
    router.push("/tournaments")
  }

  // tournamentId o'zgarganda holatni tozalash
  useEffect(() => {
    setTournamentWords([])
    setCurrentWordIndex(0)
    setCurrentPhase("WAITING")
    setMcqOptions([])
    setSelectedMcqAnswer("")
    setTypingInput("")
    setTypingMcqOptions([])
    setSelectedTypingMcqAnswer("")
    setMcqResults([])
    setTypingResults([])
    setTotalTestStartTime(null)
    setWordStartTime(null)
    setShowFeedback(false)
    setIsAnswerCorrect(null)
    setCorrectAnswerText(null)
    setLoading(true)
    setTournamentName("")
    setTournamentStatus(null)
    setTournamentResults(null) // Natijalarni tozalash
    setCountdownValue(5)
    gameStartedInternallyRef.current = false
    wordsFetchedRef.current = false
  }, [tournamentId])

  if (loading && currentPhase === "WAITING" && tournamentWords.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="animate-spin h-12 w-12 text-blue-600 mx-auto" />
          <p className="mt-4 text-gray-600">Turnir ma'lumotlari yuklanmoqda...</p>
        </div>
      </div>
    )
  }

  if (currentPhase === "WAITING") {
    return (
      <div className="container mx-auto p-4 max-w-2xl">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">{tournamentName || "Turnir"}</CardTitle>
            <CardDescription>Turnir hali boshlanmagan. Boshlanishini kuting.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-center text-gray-600">
              Turnir boshlanishini kutmoqdamiz. Yoki Turnirlar sahifasiga qayting.
            </p>
            <Loader2 className="animate-spin h-12 w-12 text-blue-600 mx-auto" />
            <Button onClick={handleBackToTournaments} className="w-full">
              Turnirlar sahifasiga qaytish
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (currentPhase === "COUNTDOWN") {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-8xl font-bold text-blue-600 animate-pulse">{countdownValue}</div>
          <p className="mt-4 text-xl text-gray-600">Turnir boshlanishiga...</p>
        </div>
      </div>
    )
  }

  if (currentPhase === "FINISHED") {
    const currentUserResult = tournamentResults?.find((res) => res.user_id === user?.id)
    const totalWordsCount = tournamentWords.length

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
                    {currentUserResult.mcq_correct}/{totalWordsCount}
                  </span>
                </p>
                <p className="text-lg">
                  Yozish:{" "}
                  <span className="font-bold text-green-600">
                    {currentUserResult.typing_correct}/{totalWordsCount}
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
            {tournamentResults && tournamentResults.length > 0 ? (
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
                        MCQ to'g'ri: {result.mcq_correct}/{totalWordsCount}
                      </div>
                      <div>
                        Yozish to'g'ri: {result.typing_correct}/{totalWordsCount}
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

  const currentWord = tournamentWords[currentWordIndex]
  // currentWord undefined bo'lmasligini ta'minlash uchun qo'shimcha tekshiruv
  if (!currentWord) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="animate-spin h-12 w-12 text-blue-600 mx-auto" />
          <p className="mt-4 text-gray-600">So'zlar yuklanmoqda...</p>
        </div>
      </div>
    )
  }

  const progress =
    currentPhase === "MCQ"
      ? (currentWordIndex / tournamentWords.length) * 50
      : 50 + (currentWordIndex / tournamentWords.length) * 50

  return (
    <div className="container mx-auto p-4 max-w-2xl">
      <div className="mb-4">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm text-gray-600">
            So'z {currentWordIndex + 1} / {tournamentWords.length}
          </span>
          <span className="text-sm text-gray-600">
            {currentPhase === "MCQ" ? "Tanlov bosqichi" : "Yozish bosqichi"}
          </span>
        </div>
        <Progress value={progress} className="w-full" />
      </div>

      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold">
            {currentWord ? (currentPhase === "MCQ" ? currentWord.ko : currentWord.uz) : ""}
          </CardTitle>
          <CardDescription>
            {currentPhase === "MCQ"
              ? "To'g'ri tarjimani tanlang"
              : selectedTypingMcqAnswer
                ? "Tanlangan javobni yozing"
                : "Koreys tilidagi tarjimani tanlang"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {showFeedback && (
            <div
              className={cn(
                "text-center text-lg font-semibold py-2 rounded-md",
                isAnswerCorrect ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800",
              )}
            >
              {isAnswerCorrect ? (
                <span className="flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 mr-2" /> To'g'ri!
                </span>
              ) : (
                <span className="flex items-center justify-center">
                  <XCircle className="w-5 h-5 mr-2" /> Noto'g'ri!
                </span>
              )}
              {!isAnswerCorrect && correctAnswerText && (
                <p className="text-sm mt-1">To'g'ri javob: {correctAnswerText}</p>
              )}
            </div>
          )}

          {currentPhase === "MCQ" ? (
            <div className="space-y-2">
              {mcqOptions.map((option, index) => (
                <Button
                  key={index}
                  variant={selectedMcqAnswer === option ? "default" : "outline"}
                  className={cn(
                    "w-full text-left justify-start",
                    showFeedback &&
                      (option === tournamentWords[currentWordIndex].uz
                        ? "bg-yellow-200 text-yellow-800 border-yellow-400"
                        : selectedMcqAnswer === option
                          ? "bg-red-200 text-red-800 border-red-400"
                          : "opacity-50 cursor-not-allowed"),
                  )}
                  onClick={() => !showFeedback && setSelectedMcqAnswer(option)}
                  disabled={showFeedback}
                >
                  {option}
                </Button>
              ))}
              <Button onClick={handleMcqSubmit} className="w-full mt-4" disabled={!selectedMcqAnswer || showFeedback}>
                {showFeedback
                  ? isAnswerCorrect
                    ? "To'g'ri!"
                    : "Noto'g'ri!"
                  : currentWordIndex === tournamentWords.length - 1
                    ? "Yozish bosqichiga o'tish"
                    : "Keyingisi"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {!selectedTypingMcqAnswer && (
                <div className="space-y-2">
                  {typingMcqOptions.map((option, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      className="w-full text-left justify-start bg-transparent"
                      onClick={() => {
                        setSelectedTypingMcqAnswer(option)
                        setTypingInput("")
                      }}
                      disabled={showFeedback}
                    >
                      {option}
                    </Button>
                  ))}
                </div>
              )}

              {selectedTypingMcqAnswer && (
                <Input
                  value={typingInput}
                  onChange={(e) => {
                    if (!showFeedback) {
                      setTypingInput(e.target.value)
                    }
                  }}
                  placeholder={`"${selectedTypingMcqAnswer}" ni yozing...`}
                  className={cn(
                    "text-center text-lg",
                    showFeedback &&
                      (isAnswerCorrect
                        ? "bg-yellow-200 text-yellow-800 border-yellow-400"
                        : "bg-red-200 text-red-800 border-red-400"),
                  )}
                  onKeyPress={(e) => e.key === "Enter" && !showFeedback && handleTypingSubmit()}
                  disabled={showFeedback}
                />
              )}

              <Button
                onClick={handleTypingSubmit}
                className="w-full"
                disabled={!selectedTypingMcqAnswer || !typingInput.trim() || showFeedback}
              >
                {showFeedback
                  ? isAnswerCorrect
                    ? "To'g'ri!"
                    : "Noto'g'ri!"
                  : currentWordIndex === tournamentWords.length - 1
                    ? "Testni yakunlash"
                    : "Keyingisi"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
