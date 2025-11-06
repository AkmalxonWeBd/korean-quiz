"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { useToast } from "@/hooks/use-toast"
import api from "../lib/api"
import { useAuthStore } from "../store/useAuth"
import { cn } from "@/lib/utils" // cn funksiyasini import qilamiz

interface Word {
  id: number
  ko: string
  uz: string
  level: number
}

interface Answer {
  wordId: number
  stage: "MCQ" | "TYPING"
  answer: string
  isCorrect: boolean
}

export default function Test() {
  const [testWords, setTestWords] = useState<Word[]>([])
  const [currentWordIndex, setCurrentWordIndex] = useState(0)
  const [currentPhase, setCurrentPhase] = useState<"MCQ" | "TYPING" | "FINISHED">("MCQ")
  const [mcqOptions, setMcqOptions] = useState<string[]>([])
  const [selectedMcqAnswer, setSelectedMcqAnswer] = useState<string>("")
  const [typingInput, setTypingInput] = useState<string>("")
  const [testId, setTestId] = useState<string | null>(null)
  const [mcqResults, setMcqResults] = useState<Answer[]>([])
  const [typingResults, setTypingResults] = useState<Answer[]>([])
  const [pointsEarnedThisTest, setPointsEarnedThisTest] = useState(0)
  const [mcqPercent, setMcqPercent] = useState(0)
  const [typingPercent, setTypingPercent] = useState(0)

  // Yangi holat o'zgaruvchilari
  const [showFeedback, setShowFeedback] = useState(false)
  const [isAnswerCorrect, setIsAnswerCorrect] = useState<boolean | null>(null)
  const [correctAnswerText, setCorrectAnswerText] = useState<string | null>(null)
  const feedbackTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  // Taymer holatlari
  const [timeLeft, setTimeLeft] = useState(5)
  const [totalTestStrikes, setTotalTestStrikes] = useState(0) // Umumiy vaqt tugashlari
  const [timerRunning, setTimerRunning] = useState(false)
  const timerIntervalRef = useRef<NodeJS.Timeout | null>(null)

  // Yozish bosqichi uchun MCQ variantlari va tanlangan variant
  const [typingMcqOptions, setTypingMcqOptions] = useState<string[]>([])
  const [selectedTypingMcqAnswer, setSelectedTypingMcqAnswer] = useState<string>("") // Tanlangan koreyscha so'z

  const { toast } = useToast()
  const router = useRouter()
  const { setAuth, user, token } = useAuthStore()

  // Foydalanuvchi sozlamalaridan vaqt chegaralarini olish
  const mcqTimeLimit = user?.mcq_time_limit || 5
  const typingTimeLimit = user?.typing_time_limit || 20

  const submitAnswerToBackend = useCallback(
    async (answerData: Answer) => {
      if (!testId) return

      try {
        await api.post(`/tests/${testId}/answer`, {
          test_id: testId,
          word_id: answerData.wordId,
          stage: answerData.stage,
          answer: answerData.answer,
          is_correct: answerData.isCorrect,
        })
      } catch (error) {
        console.error("Javobni yuborishda xatolik:", error)
        toast({
          title: "Xatolik",
          description: "Javobni yuborishda xatolik yuz berdi",
          variant: "destructive",
        })
      }
    },
    [testId],
  )

  const finishTestAPI = useCallback(async () => {
    if (!testId) return

    try {
      const response = await api.post(`/tests/${testId}/finish`)
      setPointsEarnedThisTest(response.data.points)
      setMcqPercent(response.data.mcq_percent)
      setTypingPercent(response.data.typing_percent)
      setCurrentPhase("FINISHED")

      if (token && user) {
        setAuth(token, {
          ...user,
          total_points: response.data.total_points,
          rank: response.data.new_rank,
          best_performances: response.data.best_performances,
        })
      }
    } catch (error) {
      toast({
        title: "Xatolik",
        description: "Testni yakunlashda xatolik yuz berdi",
        variant: "destructive",
      })
    }
  }, [testId, token, user, setAuth])

  // Komponent o'chirilganda timeout va intervalni tozalash
  useEffect(() => {
    return () => {
      if (feedbackTimeoutRef.current) {
        clearTimeout(feedbackTimeoutRef.current)
      }
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
      }
    }
  }, [])

  // Taymerni boshqarish useEffect
  useEffect(() => {
    if (timerRunning && timeLeft > 0) {
      timerIntervalRef.current = setInterval(() => {
        setTimeLeft((prev) => prev - 1)
      }, 1000)
    } else if (timeLeft === 0 && timerRunning) {
      // Vaqt tugadi, taymerni to'xtatish va handleTimeoutni chaqirish
      clearInterval(timerIntervalRef.current!)
      timerIntervalRef.current = null
      setTimerRunning(false) // Taymerni aniq to'xtatish
      handleTimeout()
    }

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
    }
  }, [timeLeft, timerRunning])

  // Test so'zlari yuklanganda yoki so'z/bosqich o'zgarganda taymerni boshlash
  useEffect(() => {
    if (testWords.length > 0 && currentPhase !== "FINISHED") {
      // Bosqichga qarab vaqtni belgilash
      if (currentPhase === "TYPING") {
        setTimeLeft(typingTimeLimit) // Yozish bosqichi uchun foydalanuvchi belgilagan vaqt
        generateTypingOptions(testWords[currentWordIndex]) // Yozish bosqichi uchun variantlarni generatsiya qilish
        setSelectedTypingMcqAnswer("") // Yangi so'zga o'tganda tanlangan variantni tozalash
        setTypingInput("") // Yangi so'zga o'tganda inputni tozalash
      } else {
        setTimeLeft(mcqTimeLimit) // MCQ bosqichi uchun foydalanuvchi belgilagan vaqt
        generateMcqOptions(testWords[currentWordIndex]) // MCQ bosqichi uchun variantlarni generatsiya qilish
      }
      setTimerRunning(true)
    } else {
      // Test tugagan bo'lsa yoki so'zlar bo'lmasa taymerni to'xtatish
      setTimerRunning(false)
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
    }
  }, [currentWordIndex, currentPhase, testWords, mcqTimeLimit, typingTimeLimit]) // mcqTimeLimit va typingTimeLimit ni dependencyga qo'shish

  const fetchUserWords = useCallback(async () => {
    try {
      const response = await api.get("/user-words")
      const wordsForTest = response.data.sort(() => Math.random() - 0.5)

      if (wordsForTest.length < 5) {
        toast({
          title: "Ogohlantirish",
          description: "Test boshlash uchun kamida 5 ta so'z kerak. Iltimos, so'zlar qo'shing.",
          variant: "destructive",
        })
        router.push("/dashboard")
        return
      }
      setTestWords(wordsForTest)
      await startNewTest()
    } catch (error) {
      toast({
        title: "Xatolik",
        description: "So'zlarni yuklashda xatolik yuz berdi",
        variant: "destructive",
      })
      router.push("/dashboard")
    }
  }, [toast, router])

  useEffect(() => {
    fetchUserWords()
  }, [fetchUserWords])

  const startNewTest = async () => {
    try {
      const response = await api.post("/tests")
      setTestId(response.data.test_id)
    } catch (error) {
      toast({
        title: "Xatolik",
        description: "Testni boshlashda xatolik yuz berdi",
        variant: "destructive",
      })
      router.push("/dashboard")
    }
  }

  const generateMcqOptions = async (currentWord: Word) => {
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
  }

  const generateTypingOptions = async (currentWord: Word) => {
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
  }

  const handleTimeout = useCallback(async () => {
    if (currentPhase === "FINISHED") return // Test tugagan bo'lsa, vaqt tugashini e'tiborsiz qoldirish

    const currentWord = testWords[currentWordIndex]
    if (!currentWord) return

    // To'g'ri javob matnini ko'rsatish uchun aniqlash
    let correctDisplayAnswer: string
    if (currentPhase === "MCQ") {
      correctDisplayAnswer = currentWord.uz
    } else {
      // TYPING bosqichi
      correctDisplayAnswer = currentWord.ko
    }

    // Vaqt tugashi sababli noto'g'ri deb belgilash
    const newAnswer: Answer = {
      wordId: currentWord.id,
      stage: currentPhase,
      answer: "TIMEOUT", // Vaqt tugashi uchun maxsus javob
      isCorrect: false,
    }

    if (currentPhase === "MCQ") {
      setMcqResults((prev) => [...prev, newAnswer])
    } else {
      setTypingResults((prev) => [...prev, newAnswer])
    }
    await submitAnswerToBackend(newAnswer)

    // Umumiy strike sonini oshirish va yangi qiymatni olish
    let newTotalStrikes = 0
    setTotalTestStrikes((prev) => {
      newTotalStrikes = prev + 1
      return newTotalStrikes
    })

    // Qayta aloqa ko'rsatish: noto'g'ri, va to'g'ri javobni ko'rsatish
    setIsAnswerCorrect(false)
    setShowFeedback(true)
    setCorrectAnswerText(correctDisplayAnswer) // To'g'ri javobni ko'rsatish

    feedbackTimeoutRef.current = setTimeout(async () => {
      setShowFeedback(false)
      setIsAnswerCorrect(null)
      setCorrectAnswerText(null)
      setSelectedMcqAnswer("") // MCQ javobini tozalash
      setSelectedTypingMcqAnswer("") // Typing MCQ javobini tozalash
      setTypingInput("") // Typing inputini tozalash

      // Agar umumiy strike soni 3 tadan oshsa (ya'ni 4-marta vaqt tugasa), testni yakunlash
      if (newTotalStrikes > 3) {
        await finishTestAPI()
      } else {
        // Aks holda, har doim keyingi so'z/bosqichga o'tish
        if (currentWordIndex < testWords.length - 1) {
          setCurrentWordIndex((prev) => prev + 1)
        } else {
          setCurrentPhase("TYPING")
          setCurrentWordIndex(0)
        }
        setTimeLeft(currentPhase === "TYPING" ? typingTimeLimit : mcqTimeLimit) // Keyingi so'z uchun taymerni qayta o'rnatish
        setTimerRunning(true) // Keyingi so'z uchun taymerni ishga tushirish
      }
    }, 1000) // 1 soniya qayta aloqa kechikishi
  }, [currentWordIndex, currentPhase, testWords, submitAnswerToBackend, finishTestAPI, mcqTimeLimit, typingTimeLimit])

  const handleMcqSubmit = async () => {
    if (!selectedMcqAnswer || showFeedback) {
      toast({
        title: "Ogohlantirish",
        description: "Javobni tanlang",
        variant: "destructive",
      })
      return
    }

    setTimerRunning(false) // Javob berilganda taymerni to'xtatish

    const currentWord = testWords[currentWordIndex]
    const isCorrect = selectedMcqAnswer === currentWord.uz

    setIsAnswerCorrect(isCorrect)
    setShowFeedback(true)
    if (!isCorrect) {
      setCorrectAnswerText(currentWord.uz) // Noto'g'ri javob berilganda to'g'ri javobni ko'rsatish
    }

    const newAnswer: Answer = {
      wordId: currentWord.id,
      stage: "MCQ",
      answer: selectedMcqAnswer,
      isCorrect: isCorrect,
    }
    setMcqResults((prev) => [...prev, newAnswer])
    await submitAnswerToBackend(newAnswer)

    feedbackTimeoutRef.current = setTimeout(() => {
      setShowFeedback(false)
      setIsAnswerCorrect(null)
      setSelectedMcqAnswer("")
      setCorrectAnswerText(null) // To'g'ri javob matnini tozalash

      if (currentWordIndex < testWords.length - 1) {
        setCurrentWordIndex((prev) => prev + 1)
      } else {
        setCurrentPhase("TYPING")
        setCurrentWordIndex(0)
      }
      setTimeLeft(currentPhase === "TYPING" ? typingTimeLimit : mcqTimeLimit) // Keyingi so'z/bosqich uchun taymerni qayta o'rnatish
      setTimerRunning(true) // Keyingi so'z/bosqich uchun taymerni ishga tushirish
    }, 1000)
  }

  const handleTypingSubmit = async () => {
    const currentWord = testWords[currentWordIndex]
    const answerGiven = typingInput.trim()
    let isCorrect = false

    if (showFeedback) return // Qayta aloqa ko'rsatilganda javob berishni bloklash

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

    setTimerRunning(false) // Javob berilganda taymerni to'xtatish

    // Foydalanuvchi kiritgan javobdan va tanlangan variantdan nuqta va bo'shliqlarni olib tashlash
    const cleanedTypingInput = typingInput.trim().replace(/\./g, "").toLowerCase()
    const cleanedSelectedAnswer = selectedTypingMcqAnswer.trim().replace(/\./g, "").toLowerCase()

    isCorrect = cleanedTypingInput === cleanedSelectedAnswer

    setIsAnswerCorrect(isCorrect)
    setShowFeedback(true)
    if (!isCorrect) {
      setCorrectAnswerText(currentWord.ko) // Noto'g'ri javob berilganda to'g'ri javobni ko'rsatish
    }

    const newAnswer: Answer = {
      wordId: currentWord.id,
      stage: "TYPING",
      answer: answerGiven, // Backendga asl javobni yuboramiz
      isCorrect: isCorrect,
    }
    setTypingResults((prev) => [...prev, newAnswer])
    await submitAnswerToBackend(newAnswer)

    feedbackTimeoutRef.current = setTimeout(async () => {
      setShowFeedback(false)
      setIsAnswerCorrect(null)
      setCorrectAnswerText(null)
      setTypingInput("")
      setSelectedTypingMcqAnswer("") // Typing MCQ javobini tozalash

      if (currentWordIndex < testWords.length - 1) {
        setCurrentWordIndex((prev) => prev + 1)
      } else {
        await finishTestAPI()
      }
      setTimeLeft(currentPhase === "TYPING" ? typingTimeLimit : mcqTimeLimit) // Keyingi so'z/bosqich uchun taymerni qayta o'rnatish
      setTimerRunning(true) // Keyingi so'z/bosqich uchun taymerni ishga tushirish
    }, 1000)
  }

  const handleBackToDashboard = () => {
    router.push("/dashboard")
  }

  if (testWords.length === 0 && currentPhase !== "FINISHED") {
    return (
      <div className="container mx-auto p-4 max-w-2xl">
        <Card>
          <CardContent className="text-center p-8">
            <p>So'zlar yuklanmoqda yoki test uchun so'zlar yetarli emas...</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (currentPhase === "FINISHED") {
    const totalMcqCorrect = mcqResults.filter((res) => res.isCorrect).length
    const totalTypingCorrect = typingResults.filter((res) => res.isCorrect).length

    return (
      <div className="container mx-auto p-4 max-w-2xl">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Test yakunlandi!</CardTitle>
            <CardDescription>Sizning natijangiz</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold text-blue-600">
                  {totalMcqCorrect}/{testWords.length} ({mcqPercent.toFixed(1)}%)
                </p>
                <p className="text-sm text-gray-600">MCQ to'g'ri javoblar</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-green-600">
                  {totalTypingCorrect}/{testWords.length} ({typingPercent.toFixed(1)}%)
                </p>
                <p className="text-sm text-gray-600">Yozish to'g'ri javoblar</p>
              </div>
            </div>
            <div className="text-center">
              <p className="text-3xl font-bold text-purple-600">+{pointsEarnedThisTest} ball</p>
              <p className="text-sm text-gray-600">Qo'shilgan balllar</p>
            </div>
            <Button onClick={handleBackToDashboard} className="w-full">
              Bosh sahifaga qaytish
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const currentWord = testWords[currentWordIndex]
  const progress =
    currentPhase === "MCQ"
      ? (currentWordIndex / testWords.length) * 50
      : 50 + (currentWordIndex / testWords.length) * 50

  return (
    <div className="container mx-auto p-4 max-w-2xl">
      <div className="mb-4">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm text-gray-600">
            So'z {currentWordIndex + 1} / {testWords.length}
          </span>
          <span className="text-sm text-gray-600">
            {currentPhase === "MCQ" ? "Tanlov bosqichi" : "Yozish bosqichi"}
          </span>
          <span className="text-lg font-bold text-blue-600">{timeLeft}s</span> {/* Taymer displeyi */}
        </div>
        <Progress value={progress} className="w-full" />
      </div>

      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold">
            {currentPhase === "MCQ" ? currentWord.ko : currentWord.uz}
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
          {currentPhase === "MCQ" ? (
            <div className="space-y-2">
              {mcqOptions.map((option, index) => (
                <Button
                  key={index}
                  variant={selectedMcqAnswer === option ? "default" : "outline"}
                  className={cn(
                    "w-full text-left justify-start",
                    showFeedback &&
                      (option === currentWord.uz
                        ? "bg-yellow-200 text-yellow-800 border-yellow-400" // To'g'ri javob sariq
                        : selectedMcqAnswer === option
                          ? "bg-red-200 text-red-800 border-red-400" // Noto'g'ri tanlangan javob qizil
                          : "opacity-50 cursor-not-allowed"), // Boshqa variantlar xira
                  )}
                  onClick={() => !showFeedback && setSelectedMcqAnswer(option)} // Qayta aloqa ko'rsatilganda o'chirish
                  disabled={showFeedback} // Qayta aloqa ko'rsatilganda o'chirish
                >
                  {option}
                </Button>
              ))}
              <Button
                onClick={handleMcqSubmit}
                className="w-full mt-4"
                disabled={!selectedMcqAnswer || showFeedback} // Qayta aloqa ko'rsatilganda o'chirish
              >
                {showFeedback
                  ? isAnswerCorrect
                    ? "To'g'ri!"
                    : "Noto'g'ri!"
                  : currentWordIndex === testWords.length - 1
                    ? "Yozish bosqichiga o'tish"
                    : "Keyingisi"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {showFeedback && !isAnswerCorrect && correctAnswerText && (
                <div className="text-center text-lg font-semibold text-yellow-600 mb-2">
                  To'g'ri javob: {correctAnswerText}
                </div>
              )}

              {/* Avval variantlar ko'rsatiladi */}
              {!selectedTypingMcqAnswer && (
                <div className="space-y-2">
                  {typingMcqOptions.map((option, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      className="w-full text-left justify-start bg-transparent"
                      onClick={() => {
                        setSelectedTypingMcqAnswer(option)
                        setTypingInput("") // Variant tanlanganda inputni tozalash
                      }}
                      disabled={showFeedback}
                    >
                      {option}
                    </Button>
                  ))}
                </div>
              )}

              {/* Variant tanlangandan keyin input maydoni ko'rsatiladi */}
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
                  : currentWordIndex === testWords.length - 1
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
