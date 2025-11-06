"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { ArrowLeft, Mic, MicOff, Play, Pause, Save, SkipForward, SkipBack, AlertCircle } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import wordsData from "@/data/words.json"
import { useLanguage } from "../contexts/language-context"

interface AdminPanelProps {
  onBack: () => void
}

interface Word {
  id: number
  ko: string
  uz: string
  level: number
}

interface AudioRecording {
  wordId: number
  audioBlob: Blob | null
  audioUrl: string | null
}

export default function AdminPanel({ onBack }: AdminPanelProps) {
  const { t } = useLanguage()

  const [currentWordIndex, setCurrentWordIndex] = useState(0)
  const [isRecording, setIsRecording] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [recordings, setRecordings] = useState<Map<number, AudioRecording>>(new Map())
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null)
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null)
  const [filterLevel, setFilterLevel] = useState<string>("")
  const [filteredWords, setFilteredWords] = useState<Word[]>(wordsData)
  const [microphonePermission, setMicrophonePermission] = useState<"granted" | "denied" | "prompt" | "checking">(
    "checking",
  )
  const [permissionError, setPermissionError] = useState<string>("")
  const [isInitialized, setIsInitialized] = useState(false)

  useEffect(() => {
    // Filter words by level if specified
    if (filterLevel) {
      const level = Number.parseInt(filterLevel)
      setFilteredWords(wordsData.filter((word) => word.level === level))
    } else {
      setFilteredWords(wordsData)
    }
    setCurrentWordIndex(0)
  }, [filterLevel])

  useEffect(() => {
    // Load saved recordings from localStorage
    const savedRecordings = localStorage.getItem("adminRecordings")
    if (savedRecordings) {
      const recordingsData = JSON.parse(savedRecordings)
      const recordingsMap = new Map()
      Object.entries(recordingsData).forEach(([wordId, data]: [string, any]) => {
        recordingsMap.set(Number.parseInt(wordId), {
          wordId: Number.parseInt(wordId),
          audioBlob: null,
          audioUrl: data.audioUrl,
        })
      })
      setRecordings(recordingsMap)
    }
  }, [])

  const checkMicrophonePermission = async (): Promise<boolean> => {
    try {
      if ("permissions" in navigator) {
        const permission = await navigator.permissions.query({ name: "microphone" as PermissionName })
        setMicrophonePermission(permission.state as "granted" | "denied" | "prompt")

        permission.onchange = () => {
          setMicrophonePermission(permission.state as "granted" | "denied" | "prompt")
        }

        return permission.state === "granted"
      }
      return false
    } catch (error) {
      console.error("Error checking microphone permission:", error)
      setMicrophonePermission("prompt")
      return false
    }
  }

  const initializeRecording = async () => {
    try {
      setPermissionError("")
      setMicrophonePermission("checking")

      await checkMicrophonePermission()

      if (microphonePermission === "denied") {
        setPermissionError("Mikrofon ruxsati rad etilgan. Brauzer sozlamalaridan ruxsat bering.")
        setIsInitialized(false)
        return
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      setAudioStream(stream)

      const recorder = new MediaRecorder(stream)
      const chunks: BlobPart[] = []

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunks.push(event.data)
        }
      }

      recorder.onstop = () => {
        const audioBlob = new Blob(chunks, { type: "audio/wav" })
        const audioUrl = URL.createObjectURL(audioBlob)
        const currentWord = filteredWords[currentWordIndex]

        setRecordings(
          (prev) =>
            new Map(
              prev.set(currentWord.id, {
                wordId: currentWord.id,
                audioBlob,
                audioUrl,
              }),
            ),
        )
      }

      setMediaRecorder(recorder)
      setMicrophonePermission("granted")
      setIsInitialized(true)
      setPermissionError("")
    } catch (error: any) {
      console.error("Error accessing microphone:", error)
      setIsInitialized(false)

      if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
        setMicrophonePermission("denied")
        setPermissionError("Mikrofon ruxsati rad etilgan. Sahifani yangilab, qaytadan ruxsat bering.")
      } else if (error.name === "NotFoundError") {
        setPermissionError("Mikrofon topilmadi. Qurilmangizda mikrofon mavjudligini tekshiring.")
      } else if (error.name === "NotReadableError") {
        setPermissionError("Mikrofon boshqa dastur tomonidan ishlatilmoqda.")
      } else {
        setPermissionError("Mikrofon xatosi yuz berdi. Sahifani yangilab ko'ring.")
      }
    }
  }

  const startRecording = async () => {
    if (!isInitialized || microphonePermission !== "granted") {
      await initializeRecording()
      if (!isInitialized) return
    }

    if (mediaRecorder && mediaRecorder.state === "inactive") {
      mediaRecorder.start()
      setIsRecording(true)
    }
  }

  const stopRecording = () => {
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop()
      setIsRecording(false)
    }
  }

  const playRecording = () => {
    const currentWord = filteredWords[currentWordIndex]
    const recording = recordings.get(currentWord.id)

    if (recording?.audioUrl) {
      const audio = new Audio(recording.audioUrl)
      audio.play()
      setIsPlaying(true)

      audio.onended = () => {
        setIsPlaying(false)
      }
    }
  }

  const saveRecording = () => {
    const currentWord = filteredWords[currentWordIndex]
    const recording = recordings.get(currentWord.id)

    if (recording) {
      // Save to localStorage (in real app, would save to server)
      const savedRecordings = JSON.parse(localStorage.getItem("adminRecordings") || "{}")
      savedRecordings[currentWord.id] = {
        audioUrl: recording.audioUrl,
        timestamp: new Date().toISOString(),
      }
      localStorage.setItem("adminRecordings", JSON.stringify(savedRecordings))
      alert("Recording saved successfully!")
    }
  }

  const nextWord = () => {
    if (currentWordIndex < filteredWords.length - 1) {
      setCurrentWordIndex((prev) => prev + 1)
    }
  }

  const previousWord = () => {
    if (currentWordIndex > 0) {
      setCurrentWordIndex((prev) => prev - 1)
    }
  }

  const retryMicrophonePermission = async () => {
    setPermissionError("")
    await initializeRecording()
  }

  const currentWord = filteredWords[currentWordIndex]
  const hasRecording = recordings.has(currentWord?.id)
  const progress = ((currentWordIndex + 1) / filteredWords.length) * 100

  if (!currentWord) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100 p-4 flex items-center justify-center">
        <Card>
          <CardContent className="p-6">
            <p>No words found for the selected level.</p>
            <Button onClick={onBack} className="mt-4">
              Back to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-100 p-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <h1 className="text-2xl font-bold text-gray-900">Admin Panel</h1>
        </div>

        {permissionError && (
          <Alert className="mb-6 border-orange-200 bg-orange-50">
            <AlertCircle className="h-4 w-4 text-orange-600" />
            <AlertDescription className="text-orange-800">
              {permissionError}
              {microphonePermission === "denied" && (
                <div className="mt-2">
                  <Button
                    onClick={retryMicrophonePermission}
                    size="sm"
                    variant="outline"
                    className="bg-transparent border-orange-300 text-orange-700 hover:bg-orange-100"
                  >
                    Qaytadan urinish
                  </Button>
                </div>
              )}
            </AlertDescription>
          </Alert>
        )}

        <div className="mb-6">
          <div className="flex justify-between text-sm text-gray-600 mb-1">
            <span>
              Word {currentWordIndex + 1} of {filteredWords.length}
            </span>
            <span>{Math.round(progress)}%</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-center">Record Pronunciation</CardTitle>
            <CardDescription className="text-center">
              Record the correct Uzbek pronunciation for comparison
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="text-center space-y-2">
              <div className="text-3xl font-bold text-purple-600">{currentWord.ko}</div>
              <div className="text-xl text-gray-700">{currentWord.uz}</div>
              <div className="text-sm text-gray-500">
                Level {currentWord.level} • ID: {currentWord.id}
              </div>
            </div>

            <div className="flex justify-center space-x-4">
              <Button
                onClick={isRecording ? stopRecording : startRecording}
                size="lg"
                disabled={microphonePermission === "checking" || (microphonePermission === "denied" && !isInitialized)}
                className={`w-16 h-16 rounded-full ${
                  isRecording
                    ? "bg-red-500 hover:bg-red-600 animate-pulse"
                    : microphonePermission === "granted" && isInitialized
                      ? "bg-purple-500 hover:bg-purple-600"
                      : "bg-gray-400 cursor-not-allowed"
                }`}
              >
                {microphonePermission === "checking" ? (
                  <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : isRecording ? (
                  <MicOff className="w-6 h-6" />
                ) : (
                  <Mic className="w-6 h-6" />
                )}
              </Button>

              {hasRecording && (
                <Button
                  onClick={playRecording}
                  disabled={isPlaying}
                  size="lg"
                  variant="outline"
                  className="w-16 h-16 rounded-full bg-transparent"
                >
                  {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6" />}
                </Button>
              )}
            </div>

            <div className="text-center">
              {isRecording && <p className="text-red-600 animate-pulse">Recording in progress...</p>}
              {hasRecording && !isRecording && <p className="text-green-600">✓ Recording available</p>}
              {!hasRecording && !isRecording && microphonePermission === "granted" && (
                <p className="text-gray-500">No recording yet</p>
              )}
              {microphonePermission === "checking" && <p className="text-gray-500">Mikrofon tekshirilmoqda...</p>}
              {microphonePermission === "denied" && <p className="text-orange-600">Mikrofon ruxsati kerak</p>}
            </div>

            <div className="flex gap-3">
              <Button
                onClick={previousWord}
                disabled={currentWordIndex === 0}
                variant="outline"
                className="flex-1 bg-transparent"
              >
                <SkipBack className="w-4 h-4 mr-2" />
                Previous
              </Button>

              {hasRecording && (
                <Button onClick={saveRecording} variant="secondary" className="flex-1">
                  <Save className="w-4 h-4 mr-2" />
                  Save
                </Button>
              )}

              <Button
                onClick={nextWord}
                disabled={currentWordIndex === filteredWords.length - 1}
                variant="outline"
                className="flex-1 bg-transparent"
              >
                Next
                <SkipForward className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="mt-6">
          <CardHeader>
            <CardTitle className="text-lg">Recording Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-center">
              <div>
                <div className="text-2xl font-bold text-purple-600">{Array.from(recordings.keys()).length}</div>
                <div className="text-sm text-gray-600">Recorded</div>
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-400">
                  {filteredWords.length - Array.from(recordings.keys()).length}
                </div>
                <div className="text-sm text-gray-600">Remaining</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
