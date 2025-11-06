"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { ArrowLeft, Mic, MicOff, Volume2, AlertCircle, Copy } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import wordsData from "@/data/words.json"
import * as Vosk from 'vosk-browser'; // Vosk-browser import
import { useAuth } from "@/contexts/auth-context"
import { useLanguage } from "../contexts/language-context"

interface QuizProps {
  startId: number
  endId: number
  wordCount: number
  orderType: "random" | "sequential"
  user: string
  onBack: () => void
  onFinish: () => void
}

interface Word {
  id: number
  ko: string
  uz: string
  level: number
}

export default function Quiz({ startId, endId, wordCount, orderType, user, onBack, onFinish }: QuizProps) {
  const { updateUser, user: currentUser } = useAuth()
  const { t } = useLanguage()

  const [originalWords, setOriginalWords] = useState<Word[]>([])
  const [selectedWords, setSelectedWords] = useState<Word[]>([])
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<{ word: Word; userAnswer: string; isCorrect: boolean; confidence: number }[]>(
    [],
  )
  const [showResults, setShowResults] = useState(false)
  const [userAudioBlob, setUserAudioBlob] = useState<Blob | null>(null)
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null)
  const [isRetryMode, setIsRetryMode] = useState(false)
  const [perfectRunRequired, setPerfectRunRequired] = useState(false)
  const [manualInput, setManualInput] = useState("")
  const [permissionError, setPermissionError] = useState<string>("")
  const [isFirstCompletion, setIsFirstCompletion] = useState(true)
  const [copyStatus, setCopyStatus] = useState<"idle" | "success" | "error">("idle")

  // Vosk uchun state'lar
  const [transcript, setTranscript] = useState("")
  const [listening, setListening] = useState(false)
  const [voskModel, setVoskModel] = useState<any>(null)
  const [voskRecognizer, setVoskRecognizer] = useState<any>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const recognizerNodeRef = useRef<ScriptProcessorNode | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const [recognitionError, setRecognitionError] = useState<string>("")
  const [isMobile, setIsMobile] = useState(false)

  const updateQuizStats = (correctAnswers: number, totalAnswers: number, isQuizComplete = false) => {
    if (!currentUser) return

    const currentStats = currentUser.quizStats
    const updatedStats = {
      totalQuizzes: isQuizComplete ? currentStats.totalQuizzes + 1 : currentStats.totalQuizzes,
      correctAnswers: currentStats.correctAnswers + correctAnswers,
      totalAnswers: currentStats.totalAnswers + totalAnswers,
    }

    updateUser({ quizStats: updatedStats })
  }

  useEffect(() => {
    if (window.Telegram?.WebApp) {
      window.Telegram.WebApp.ready()
      window.Telegram.WebApp.expand()
    }

    const filteredWords = wordsData.filter((word) => word.id >= startId && word.id <= endId)

    let wordsToUse: Word[] = []
    if (orderType === "sequential") {
      wordsToUse = filteredWords.slice(0, wordCount)
    } else {
      const shuffled = [...filteredWords].sort(() => Math.random() - 0.5)
      wordsToUse = shuffled.slice(0, wordCount)
    }

    setOriginalWords(wordsToUse)
    setSelectedWords(wordsToUse)

    // Mobil aniqlash
    const userAgent = navigator.userAgent || navigator.vendor || (window as any).opera
    setIsMobile(/android|iPad|iPhone|iPod|windows phone/i.test(userAgent))

    // Vosk modelini yuklash (o'zbek modeli)
    const initVosk = async () => {
      try {
        const model = await Vosk.createModel('/models/vosk-model-small-uz-0.22.tar.gz') // Model URL
        model.on('load', (msg: any) => {
          if (msg.result) {
            console.log('Vosk model yuklandi')
            setVoskModel(model)
          } else {
            throw new Error('Model yuklanmadi')
          }
        })
        model.on('error', (msg: any) => {
          setRecognitionError(`Vosk xatosi: ${msg.error}`)
        })
        model.setLogLevel(0) // Log darajasi
      } catch (err) {
        setRecognitionError(`Vosk yuklanish xatosi: ${err.message}`)
      }
    }
    initVosk()

    return () => {
      if (voskModel) voskModel.terminate()
      if (voskRecognizer) voskRecognizer.remove()
      if (mediaStreamRef.current) mediaStreamRef.current.getTracks().forEach(track => track.stop())
      if (audioContextRef.current) audioContextRef.current.close()
    }
  }, [startId, endId, wordCount, orderType])

  const initializeAudioRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 16000 // Vosk uchun optimal
        },
      })

      const recorder = new MediaRecorder(stream)
      const chunks: BlobPart[] = []

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data)
        }
      }

      recorder.onstop = () => {
        const audioBlob = new Blob(chunks, { type: "audio/wav" })
        setUserAudioBlob(audioBlob)
      }

      setMediaRecorder(recorder)
      setPermissionError("")
      return stream
    } catch (error: any) {
      console.error("Mikrofon xatosi:", error)
      if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
        setPermissionError(t("errors.microphonePermissionDenied"))
      } else if (error.name === "NotFoundError") {
        setPermissionError(t("errors.microphoneNotFound"))
      } else if (error.name === "NotReadableError") {
        setPermissionError(t("errors.microphoneInUse"))
      } else {
        setPermissionError(t("errors.microphoneError"))
      }
      return null
    }
  }

  const handleVoiceInput = async () => {
    if (!voskModel || !voskModel.ready) {
      setRecognitionError(t("errors.modelNotReady") || "Model yuklanmagan")
      return
    }

    if (!listening) {
      setTranscript("")
      setPermissionError("")
      setRecognitionError("")

      const stream = await initializeAudioRecording()
      if (!stream) return

      try {
        const recognizer = voskModel.KaldiRecognizer()
        recognizer.setWords(true)
        recognizer.on('result', (msg: any) => {
          setTranscript((prev) => prev + ' ' + msg.result.text)
        })
        recognizer.on('partialresult', (msg: any) => {
          setTranscript(msg.result.partial)
        })
        setVoskRecognizer(recognizer)

        const audioContext = new AudioContext({ sampleRate: 16000 })
        audioContextRef.current = audioContext

        const recognizerNode = audioContext.createScriptProcessor(4096, 1, 1)
        recognizerNodeRef.current = recognizerNode
        recognizerNode.onaudioprocess = (event) => {
          try {
            recognizer.acceptWaveform(event.inputBuffer)
          } catch (err) {
            console.error('Audio qayta ishlash xatosi', err)
            setRecognitionError(t("errors.audioProcessingFailed") || "Audio qayta ishlash xatosi")
          }
        }

        const source = audioContext.createMediaStreamSource(stream)
        sourceRef.current = source
        mediaStreamRef.current = stream
        source.connect(recognizerNode)
        recognizerNode.connect(audioContext.destination)

        if (mediaRecorder && mediaRecorder.state === "inactive") {
          mediaRecorder.start()
        }

        setListening(true)
      } catch (error) {
        console.error("Nutq tanish boshlash xatosi:", error)
        setRecognitionError(t("errors.speechRecognitionFailed") || "Nutq tanish ishga tushmadi")
      }
    } else {
      setListening(false)
      if (recognizerNodeRef.current) recognizerNodeRef.current.disconnect()
      if (sourceRef.current) sourceRef.current.disconnect()
      if (voskRecognizer) voskRecognizer.remove()
      if (mediaStreamRef.current) mediaStreamRef.current.getTracks().forEach(track => track.stop())
      if (audioContextRef.current) audioContextRef.current.close()
      if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop()
      }
      setVoskRecognizer(null)
    }
  }

  const compareAnswers = (userAnswer: string, correctAnswer: string): { isCorrect: boolean; confidence: number } => {
    const cleanedCorrect = correctAnswer
      .replace(/$$[^)]*$$/g, "")
      .toLowerCase()
      .trim()
    const correctTokens = cleanedCorrect.split(/[\s\p{P}\p{S}]+/u).filter(Boolean)
    const userTokens = userAnswer
      .toLowerCase()
      .trim()
      .split(/[\s\p{P}\p{S}]+/u)
      .filter(Boolean)

    if (correctTokens.length === 0) {
      return { isCorrect: false, confidence: 0 }
    }

    let matchCount = 0
    for (const c of correctTokens) {
      for (const u of userTokens) {
        if (u === c || u.includes(c) || c.includes(u) || levenshteinDistance(u, c) <= levenshteinThreshold(c)) {
          matchCount++
          break
        }
      }
    }

    const confidence = Math.round((matchCount / correctTokens.length) * 100)
    const isCorrect = matchCount >= 1 || confidence >= 60
    return { isCorrect, confidence }
  }

  const levenshteinDistance = (str1: string, str2: string): number => {
    const a = str1
    const b = str2
    if (a === b) return 0
    if (a.length === 0) return b.length
    if (b.length === 0) return a.length

    const v0 = new Array(b.length + 1).fill(0)
    const v1 = new Array(b.length + 1).fill(0)

    for (let i = 0; i <= b.length; i++) v0[i] = i

    for (let i = 0; i < a.length; i++) {
      v1[0] = i + 1
      for (let j = 0; j < b.length; j++) {
        const cost = a[i] === b[j] ? 0 : 1
        v1[j + 1] = Math.min(v1[j] + 1, v0[j + 1] + 1, v0[j] + cost)
      }
      for (let k = 0; k < v0.length; k++) v0[k] = v1[k]
    }
    return v1[b.length]
  }

  const levenshteinThreshold = (token: string) => {
    if (token.length <= 3) return 1
    if (token.length <= 6) return 2
    return 3
  }

  const handleSubmitAnswer = () => {
    const currentWord = selectedWords[currentQuestionIndex]
    const userAnswer = transcript || manualInput
    const comparison = compareAnswers(userAnswer, currentWord.uz)

    setAnswers((prev) => [
      ...prev,
      {
        word: currentWord,
        userAnswer,
        isCorrect: comparison.isCorrect,
        confidence: comparison.confidence,
      },
    ])

    updateQuizStats(comparison.isCorrect ? 1 : 0, 1, false)

    if (currentQuestionIndex + 1 >= selectedWords.length) {
      setShowResults(true)
    } else {
      setCurrentQuestionIndex((prev) => prev + 1)
      setTranscript("")
      setManualInput("")
      setUserAudioBlob(null)
    }
  }

  const handleSkip = () => {
    const currentWord = selectedWords[currentQuestionIndex]
    setAnswers((prev) => [...prev, { word: currentWord, userAnswer: "Skipped", isCorrect: false, confidence: 0 }])

    updateQuizStats(0, 1, false)

    if (currentQuestionIndex + 1 >= selectedWords.length) {
      setShowResults(true)
    } else {
      setCurrentQuestionIndex((prev) => prev + 1)
      setTranscript("")
      setManualInput("")
      setUserAudioBlob(null)
    }
  }

  const playReferenceAudio = () => {
    const currentWord = selectedWords[currentQuestionIndex]
    if ("speechSynthesis" in window) {
      try {
        const utterance = new SpeechSynthesisUtterance(currentWord.ko)
        utterance.lang = "ko-KR"
        speechSynthesis.cancel()
        speechSynthesis.speak(utterance)
      } catch (err) {
        console.error("Ovoz chiqarish xatosi:", err)
      }
    } else {
      console.warn("Ovoz sintezi qo'llab-quvvatlanmaydi.")
    }
  }

  const handleContinue = () => {
    const incorrectAnswers = answers.filter((a) => !a.isCorrect)
    const correctAnswers = answers.filter((a) => a.isCorrect)
    const hasErrors = incorrectAnswers.length > 0

    if (hasErrors) {
      const shuffledIncorrect = [...incorrectAnswers.map((a) => a.word)].sort(() => Math.random() - 0.5)
      setSelectedWords(shuffledIncorrect)
      setIsRetryMode(true)
      setPerfectRunRequired(false)
    } else {
      if (perfectRunRequired) {
        if (isFirstCompletion) {
          updateQuizStats(0, 0, true)
          setIsFirstCompletion(false)
        }
        onFinish()
        return
      } else {
        const shuffledOriginal = [...originalWords].sort(() => Math.random() - 0.5)
        setSelectedWords(shuffledOriginal)
        setPerfectRunRequired(true)
        if (isFirstCompletion) {
          updateQuizStats(0, 0, true)
          setIsFirstCompletion(false)
        }
      }
    }
    setAnswers([])
    setCurrentQuestionIndex(0)
    setShowResults(false)
    setTranscript("")
    setManualInput("")
    setUserAudioBlob(null)
  }

  const copyToClipboard = (text: string): Promise<boolean> => {
    return new Promise((resolve) => {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(() => {
          resolve(true);
        }).catch((err) => {
          console.error("Clipboard xatosi:", err);
          resolve(false);
        });
      } else if (document.queryCommandSupported && document.queryCommandSupported('copy')) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        try {
          const successful = document.execCommand('copy');
          document.body.removeChild(textarea);
          resolve(successful);
        } catch (err) {
          document.body.removeChild(textarea);
          console.error("Copy xatosi:", err);
          resolve(false);
        }
      } else {
        resolve(false);
      }
    });
  };

  const handleCopyIDs = async () => {
    const incorrectAnswers = answers.filter((a) => !a.isCorrect)
    const ids = incorrectAnswers.map((a) => a.word.id).join("\n")
    
    const success = await copyToClipboard(ids);
    
    if (success) {
      setCopyStatus("success");
      if (window.Telegram?.WebApp) {
        window.Telegram.WebApp.showAlert(t("quiz.idsCopied") || "ID lar nusxalandi!");
      } else {
        alert(t("quiz.idsCopied") || "ID lar nusxalandi!");
      }
    } else {
      setCopyStatus("error");
      if (window.Telegram?.WebApp) {
        window.Telegram.WebApp.showAlert("ID larni nusxalash muvaffaqiyatsiz. Qo'lda nusxalang.");
      } else {
        alert("ID larni nusxalash muvaffaqiyatsiz. Qo'lda nusxalang.");
      }
    }

    setTimeout(() => {
      setCopyStatus("idle");
    }, 3000);
  }

  if (showResults) {
    const incorrectAnswers = answers.filter((a) => !a.isCorrect)
    const correctAnswers = answers.filter((a) => a.isCorrect)
    const hasErrors = incorrectAnswers.length > 0
    const sessionAccuracy = answers.length > 0 ? Math.round((correctAnswers.length / answers.length) * 100) : 0

    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <div className="max-w-2xl mx-auto">
          <Card>
            <CardHeader>
              <CardTitle className="text-center">{t("quiz.results")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-center bg-blue-50 p-4 rounded-lg">
                <h3 className="font-semibold mb-2">{t("quiz.sessionStats")}</h3>
                <div className="grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <p className="text-gray-600">{t("quiz.totalQuestions")}</p>
                    <p className="font-bold text-lg">{answers.length}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">{t("quiz.correctAnswersCount")}</p>
                    <p className="font-bold text-lg text-green-600">{correctAnswers.length}</p>
                  </div>
                  <div>
                    <p className="text-gray-600">{t("quiz.accuracyPercent")}</p>
                    <p className="font-bold text-lg text-blue-600">{sessionAccuracy}%</p>
                  </div>
                </div>
              </div>

              <div className="text-center">
                <p className="text-gray-600 mb-4">
                  {hasErrors
                    ? t("quiz.errorsFound").replace("{count}", incorrectAnswers.length.toString())
                    : t("quiz.perfect")}
                </p>
              </div>

              {hasErrors && (
                <div className="space-y-3">
                  <h4 className="font-semibold text-red-600">{t("quiz.incorrectAnswers")}</h4>
                  {incorrectAnswers.map((answer, index) => (
                    <div key={index} className="p-3 rounded-lg border bg-red-50 border-red-200">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <p className="font-medium">{answer.word.ko}</p>
                          <p className="text-sm text-gray-600">
                            {t("quiz.correctAnswer")} {answer.word.uz}
                          </p>
                          <p className="text-sm">
                            {t("quiz.yourAnswer")} {answer.userAnswer}
                          </p>
                          <p className="text-xs text-gray-500">
                            {t("quiz.confidence")} {Math.round(answer.confidence)}%
                          </p>
                        </div>
                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-sm bg-red-500">
                          ✗
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {!hasErrors && perfectRunRequired && (
                <div className="text-center bg-green-50 p-4 rounded-lg">
                  <p className="text-green-600 font-bold text-lg">{t("quiz.congratulations")}</p>
                  <p className="text-sm text-gray-600 mt-2">{t("quiz.statsUpdated")}</p>
                </div>
              )}

              {hasErrors && (
                <div className="bg-gray-100 p-4 rounded-lg">
                  <h4 className="font-semibold mb-2">{t("quiz.incorrectIDs")}</h4>
                  <pre className="text-sm font-mono bg-white p-3 rounded border overflow-auto whitespace-pre">
                    {incorrectAnswers.map((a) => a.word.id).join("\n")}
                  </pre>
                </div>
              )}

              <div className="flex flex-col gap-3">
                {!hasErrors && perfectRunRequired ? (
                  <Button onClick={onBack} variant="outline" className="flex-1 bg-transparent">
                    {t("quiz.backToHome")}
                  </Button>
                ) : (
                  <>
                    <Button onClick={handleContinue} className="flex-1">
                      {t("quiz.continue")}
                    </Button>
                    {hasErrors && (
                      <Button 
                        onClick={handleCopyIDs} 
                        variant="outline" 
                        className={`flex-1 bg-transparent flex items-center justify-center ${
                          copyStatus === "success" ? "text-green-600" : 
                          copyStatus === "error" ? "text-red-600" : ""
                        }`}
                      >
                        <Copy className="w-4 h-4 mr-2" />
                        {copyStatus === "success" ? t("quiz.idsCopiedSuccess") || "Nusxalandi!" : 
                         copyStatus === "error" ? t("quiz.copyFailed") || "Nusxalash xatosi" : 
                         t("quiz.copyIDs")}
                      </Button>
                    )}
                  </>
                )}
                <Button onClick={onBack} variant="outline" className="flex-1 bg-transparent">
                  {t("quiz.backToHome")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  if (selectedWords.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4 flex items-center justify-center">
        <Card>
          <CardContent className="p-6">
            <p>{t("common.loading")}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const currentWord = selectedWords[currentQuestionIndex]
  const progress = ((currentQuestionIndex + 1) / selectedWords.length) * 100

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t("common.back")}
          </Button>
          <div className="flex-1">
            <div className="flex justify-between text-sm text-gray-600 mb-1">
              <span>
                {t("quiz.question")
                  .replace("{current}", (currentQuestionIndex + 1).toString())
                  .replace("{total}", selectedWords.length.toString())}
              </span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        </div>

        {permissionError && (
          <Alert className="mb-6 border-orange-200 bg-orange-50">
            <AlertCircle className="h-4 w-4 text-orange-600" />
            <AlertDescription className="text-orange-800">{permissionError}</AlertDescription>
          </Alert>
        )}

        {recognitionError && (
          <Alert className="mb-6 border-red-200 bg-red-50">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">{recognitionError}</AlertDescription>
          </Alert>
        )}

        {isMobile && !listening && !transcript && (
          <Alert className="mb-6 border-yellow-200 bg-yellow-50">
            <AlertCircle className="h-4 w-4 text-yellow-600" />
            <AlertDescription className="text-yellow-800">
              {t("warnings.mobileSpeechLimited") || "Mobil qurilmalarda nutq tanish muammolari bo'lishi mumkin."} {t("warnings.useManualInput") || "Qo'lda kiritishdan foydalaning."}
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="text-center text-3xl font-bold text-blue-600">{currentWord.ko}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center">
              <p className="text-gray-600 mb-4">{t("quiz.listenToWord")}</p>

              <div className="flex justify-center gap-4 mb-4">
                <Button onClick={playReferenceAudio} variant="outline" size="sm" className="bg-transparent">
                  <Volume2 className="w-4 h-4 mr-2" />
                  {t("quiz.playReference")}
                </Button>
              </div>

              <Button
                onClick={handleVoiceInput}
                size="lg"
                className={`w-32 h-32 rounded-full ${
                  listening ? "bg-red-500 hover:bg-red-600 animate-pulse" : "bg-blue-500 hover:bg-blue-600"
                }`}
              >
                {listening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
              </Button>

              {listening && <p className="text-red-600 mt-2 animate-pulse">{t("quiz.listening")}</p>}
            </div>

            <div className="space-y-4">
              {transcript && (
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-600">{t("quiz.yourVoiceAnswer")}</p>
                  <p className="font-medium">{transcript}</p>
                </div>
              )}

              <Input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder={t("quiz.typeAnswer")}
                className="border p-2 rounded"
              />
            </div>

            <div className="flex gap-3">
              <Button onClick={handleSkip} variant="outline" className="flex-1 bg-transparent">
                {t("quiz.skip")}
              </Button>
              <Button onClick={handleSubmitAnswer} disabled={!(transcript || manualInput)} className="flex-1">
                {t("quiz.submitAnswer")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}