"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { ArrowLeft } from "lucide-react"
import { useLanguage } from "../contexts/language-context"
import Quiz from "@/components/quiz"

export default function TestSetup({ onBack, user }: TestSetupProps) {
  const [startId, setStartId] = useState("1")
  const [endId, setEndId] = useState("10")
  const [wordCount, setWordCount] = useState("5")
  const [orderType, setOrderType] = useState<"random" | "sequential">("random")
  const [quizStarted, setQuizStarted] = useState(false)
  const { t } = useLanguage()

  const handleStartQuiz = () => {
    const start = Number.parseInt(startId)
    const end = Number.parseInt(endId)
    const count = Number.parseInt(wordCount)

    // Validation
    if (start < 1 || end < start) {
      alert("Please enter valid ID range")
      return
    }

    if (count < 1 || count > end - start + 1) {
      alert(`Word count must be between 1 and ${end - start + 1}`)
      return
    }

    setQuizStarted(true)
  }

  if (quizStarted) {
    return (
      <Quiz
        startId={Number.parseInt(startId)}
        endId={Number.parseInt(endId)}
        wordCount={Number.parseInt(wordCount)}
        orderType={orderType}
        user={user}
        onBack={() => setQuizStarted(false)}
        onFinish={onBack}
      />
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t("common.back")}
          </Button>
          <h1 className="text-2xl font-bold text-gray-900">{t("testSetup.testSetup")}</h1>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{t("testSetup.testSetup")}</CardTitle>
            <CardDescription>Koreyscha lug'atni o'rganish uchun parametrlarni sozlang</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="start-id">{t("testSetup.from")}</Label>
                <Input
                  id="start-id"
                  type="number"
                  min="1"
                  value={startId}
                  onChange={(e) => setStartId(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="end-id">{t("testSetup.to")}</Label>
                <Input
                  id="end-id"
                  type="number"
                  min="1"
                  value={endId}
                  onChange={(e) => setEndId(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="word-count">{t("testSetup.wordCount")}</Label>
              <Input
                id="word-count"
                type="number"
                min="1"
                value={wordCount}
                onChange={(e) => setWordCount(e.target.value)}
                className="mt-1"
                placeholder="How many words to practice?"
              />
            </div>

            <div>
              <Label className="text-base font-medium">{t("testSetup.order")}</Label>
              <RadioGroup
                value={orderType}
                onValueChange={(value) => setOrderType(value as "random" | "sequential")}
                className="mt-2"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="random" id="random" />
                  <Label htmlFor="random">{t("testSetup.random")}</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="sequential" id="sequential" />
                  <Label htmlFor="sequential">{t("testSetup.sequential")}</Label>
                </div>
              </RadioGroup>
            </div>

            <div className="bg-gray-50 p-4 rounded-lg">
              <h3 className="font-medium text-gray-900 mb-2">viktorina haqida</h3>
              <div className="text-sm text-gray-600 space-y-1">
                <p>
                  • {t("testSetup.wordRange")}: ID {startId} {t("testSetup.from")} {endId} {t("testSetup.to")}
                </p>
                <p>
                  • {t("testSetup.wordCount")}: {wordCount}
                </p>
                <p>
                  • {t("testSetup.order")}: {orderType === "random" ? t("testSetup.random") : t("testSetup.sequential")}
                </p>
              </div>
            </div>

            <Button onClick={handleStartQuiz} className="w-full" size="lg">
              {t("testSetup.startQuiz")}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
