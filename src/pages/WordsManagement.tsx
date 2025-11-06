"use client"

import { useState, useEffect, useMemo, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import WordTable from "../components/WordTable"
import api from "../lib/api"
import { Loader2 } from "lucide-react"
import { Checkbox } from "@/components/ui/checkbox" // Checkbox komponentini import qilamiz
import { Label } from "@/components/ui/label" // Label komponentini import qilamiz
import { useAuthStore } from "../store/useAuth" // useAuthStore ni import qilamiz

interface Word {
  id: number
  ko: string
  uz: string
  level: number
}

export default function WordsManagement() {
  const [allWords, setAllWords] = useState<Word[]>([])
  const [initialUserWordIds, setInitialUserWordIds] = useState<number[]>([])
  const [currentSelectedWords, setCurrentSelectedWords] = useState<number[]>([])
  const [rangeInput, setRangeInput] = useState<string>("")
  const [loading, setLoading] = useState(false) // Umumiy yuklanish holati (saqlash uchun)
  const [isLoadingInitial, setIsLoadingInitial] = useState(true) // Dastlabki yuklanish holati
  const [isLoadingMore, setIsLoadingMore] = useState(false) // Keyingi so'zlarni yuklash holati
  const [currentPage, setCurrentPage] = useState(1)
  const [hasMoreWords, setHasMoreWords] = useState(true)
  const [totalWordsCount, setTotalWordsCount] = useState(0) // Bazadagi jami so'zlar soni

  // Yangi holatlar
  const [isRandomSelectionEnabled, setIsRandomSelectionEnabled] = useState(false)
  const [randomCount, setRandomCount] = useState<string>("")

  const { toast } = useToast()
  const router = useRouter()
  const { user } = useAuthStore() // Foydalanuvchi ma'lumotlarini olish uchun

  const WORDS_PER_PAGE = 100 // Bir yuklashda nechta so'z yuklanishi

  const fetchWords = useCallback(
    async (page: number, limit: number) => {
      if (page === 1) {
        setIsLoadingInitial(true)
      } else {
        setIsLoadingMore(true)
      }

      try {
        const response = await api.get(`/words?page=${page}&limit=${limit}`)
        const { words, total_count, has_more } = response.data

        setAllWords((prevWords) => {
          // Yangi so'zlarni qo'shishda takrorlanmasligini ta'minlash
          const newWordsMap = new Map(words.map((word: Word) => [word.id, word]))
          const combinedWords = new Map(prevWords.map((word) => [word.id, word]))
          newWordsMap.forEach((value, key) => combinedWords.set(key, value))
          return Array.from(combinedWords.values()).sort((a, b) => a.id - b.id) // ID bo'yicha tartiblash
        })
        setTotalWordsCount(total_count)
        setHasMoreWords(has_more)
      } catch (error) {
        toast({
          title: "Xatolik",
          description: "So'zlarni yuklashda xatolik yuz berdi",
          variant: "destructive",
        })
      } finally {
        setIsLoadingInitial(false)
        setIsLoadingMore(false)
      }
    },
    [toast],
  )

  const fetchUserWords = useCallback(async () => {
    try {
      const response = await api.get("/user-words")
      const userWordIds = response.data.map((w: Word) => w.id)
      setInitialUserWordIds(userWordIds)
      setCurrentSelectedWords(userWordIds)
    } catch (error) {
      console.error("Error fetching user words:", error)
      toast({
        title: "Xatolik",
        description: "Foydalanuvchi so'zlarini yuklashda xatolik yuz berdi",
        variant: "destructive",
      })
    }
  }, [toast])

  useEffect(() => {
    fetchWords(1, WORDS_PER_PAGE)
    fetchUserWords()
  }, [fetchWords, fetchUserWords])

  const handleLoadMore = () => {
    setCurrentPage((prevPage) => prevPage + 1)
  }

  useEffect(() => {
    if (currentPage > 1) {
      fetchWords(currentPage, WORDS_PER_PAGE)
    }
  }, [currentPage, fetchWords])

  const handleSelectAll = async () => {
    setLoading(true)
    try {
      const response = await api.get("/words/ids") // Barcha so'z IDlarini olamiz
      setCurrentSelectedWords(response.data)
      toast({
        title: "Muvaffaqiyat",
        description: "Barcha so'zlar tanlandi.",
      })
    } catch (error) {
      toast({
        title: "Xatolik",
        description: "Barcha so'zlarni tanlashda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleDeselectAll = () => {
    setCurrentSelectedWords([])
  }

  const handleRangeSelect = async () => {
    const rangeMatch = rangeInput.match(/^(\d+)-(\d+)$/)
    if (!rangeMatch) {
      toast({
        title: "Xatolik",
        description: "Noto'g'ri oraliq formati. Misol: 1-72",
        variant: "destructive",
      })
      return
    }

    const start = Number.parseInt(rangeMatch[1])
    const end = Number.parseInt(rangeMatch[2])

    if (start <= 0 || end < start) {
      toast({
        title: "Xatolik",
        description:
          "Noto'g'ri oraliq kiritildi. Boshlang'ich ID 1 dan katta bo'lishi va tugash ID boshlang'ich ID dan katta yoki teng bo'lishi kerak.",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      let selectedIds: number[] = []

      if (isRandomSelectionEnabled) {
        const count = Number.parseInt(randomCount)
        if (isNaN(count) || count <= 0) {
          toast({
            title: "Xatolik",
            description: "Tasodifiy tanlash uchun to'g'ri son kiriting.",
            variant: "destructive",
          })
          return
        }
        // Yangi backend endpointiga so'rov
        const response = await api.get(`/words/random-in-range?start_id=${start}&end_id=${end}&count=${count}`)
        selectedIds = response.data
        toast({
          title: "Muvaffaqiyat",
          description: `${selectedIds.length} ta tasodifiy so'z tanlandi.`,
        })
      } else {
        // Eski funksionallik: oraliqdagi barcha so'zlarni tanlash
        const allWordIdsResponse = await api.get("/words/ids")
        const allWordIds = allWordIdsResponse.data as number[]
        selectedIds = allWordIds.filter((id) => id >= start && id <= end)
        toast({
          title: "Muvaffaqiyat",
          description: `ID ${start} dan ${end} gacha bo'lgan barcha so'zlar tanlandi.`,
        })
      }
      setCurrentSelectedWords((prev) => Array.from(new Set([...prev, ...selectedIds])))
      setRangeInput("")
      setRandomCount("") // Tasodifiy sonni ham tozalash
    } catch (error: any) {
      toast({
        title: "Xatolik",
        description: error.response?.data?.error || "So'zlarni tanlashda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async () => {
    setLoading(true)
    try {
      const wordsToAdd = currentSelectedWords.filter((id) => !initialUserWordIds.includes(id))
      const wordsToRemove = initialUserWordIds.filter((id) => !currentSelectedWords.includes(id))

      if (wordsToAdd.length === 0 && wordsToRemove.length === 0) {
        toast({
          title: "Ogohlantirish",
          description: "Hech qanday o'zgarish yo'q.",
        })
        setLoading(false)
        router.push("/dashboard")
        return
      }

      await api.post("/user-words/update", {
        add_word_ids: wordsToAdd,
        remove_word_ids: wordsToRemove,
      })

      toast({
        title: "Muvaffaqiyat",
        description: "So'zlar ro'yxati yangilandi.",
      })
      router.push("/dashboard")
    } catch (error: any) {
      toast({
        title: "Xatolik",
        description: error.response?.data?.error || "So'zlarni saqlashda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const userWordsForTable = useMemo(() => initialUserWordIds, [initialUserWordIds])

  // So'zlarni ID bo'yicha tartiblash
  const sortedAllWords = useMemo(() => {
    return [...allWords].sort((a, b) => a.id - b.id)
  }, [allWords])

  if (isLoadingInitial) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="animate-spin h-12 w-12 text-blue-600 mx-auto" />
          <p className="mt-4 text-gray-600">So'zlar yuklanmoqda...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>So'zlarni boshqarish</CardTitle>
          <CardDescription>O'rganmoqchi bo'lgan so'zlaringizni tanlang va boshqaring.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-end gap-4 mb-6">
            <Button variant="outline" onClick={() => router.push("/dashboard")}>
              Bekor qilish
            </Button>
            <Button onClick={handleSave} disabled={loading}>
              {loading ? "Saqlanmoqda..." : "Saqlash"}
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card className="p-4">
              <h3 className="font-semibold mb-2">Tanlangan so'zlar</h3>
              <p className="text-2xl font-bold">{currentSelectedWords.length}</p>
              <p className="text-sm text-gray-600">ta so'z tanlandi</p>
            </Card>
            <Card className="p-4">
              <h3 className="font-semibold mb-2">Amallar</h3>
              <div className="flex flex-col gap-2">
                <Button
                  onClick={handleSelectAll}
                  variant="outline"
                  className="w-full bg-transparent"
                  disabled={loading}
                >
                  Barcha so'zlarni tanlash ({totalWordsCount})
                </Button>
                <Button onClick={handleDeselectAll} variant="outline" className="w-full bg-transparent">
                  Barcha tanlangan so'zlarni olib tashlash
                </Button>
              </div>
            </Card>
            <Card className="p-4">
              <h3 className="font-semibold mb-2">Oraliq bo'yicha tanlash</h3>
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Masalan: 1-72"
                    value={rangeInput}
                    onChange={(e) => setRangeInput(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && handleRangeSelect()}
                    disabled={loading}
                  />
                  <Button onClick={handleRangeSelect} disabled={loading}>
                    Tanlash
                  </Button>
                </div>
                <div className="flex items-center space-x-2 mt-2">
                  <Checkbox
                    id="random-selection"
                    checked={isRandomSelectionEnabled}
                    onCheckedChange={(checked) => {
                      setIsRandomSelectionEnabled(Boolean(checked))
                      if (!checked) {
                        setRandomCount("") // Checkbox o'chirilganda randomCountni tozalash
                      }
                    }}
                    disabled={loading}
                  />
                  <Label htmlFor="random-selection">Tasodifiy so'zlar tanlash</Label>
                </div>
                {isRandomSelectionEnabled && (
                  <Input
                    placeholder="Nechta tasodifiy so'z?"
                    type="number"
                    value={randomCount}
                    onChange={(e) => setRandomCount(e.target.value)}
                    onKeyPress={(e) => e.key === "Enter" && handleRangeSelect()}
                    min="1"
                    disabled={loading}
                    className="mt-2"
                  />
                )}
              </div>
            </Card>
          </div>

          <div className="rounded-md border overflow-x-auto">
            <WordTable
              words={sortedAllWords}
              selectedWords={currentSelectedWords}
              onSelectionChange={setCurrentSelectedWords}
              userWords={userWordsForTable}
            />
            {isLoadingMore && (
              <div className="flex justify-center items-center p-4">
                <Loader2 className="animate-spin h-8 w-8 text-blue-600" />
                <span className="ml-2 text-gray-600">Yuklanmoqda...</span>
              </div>
            )}
            {hasMoreWords && !isLoadingMore && (
              <div className="p-4 text-center">
                <Button onClick={handleLoadMore} disabled={isLoadingMore}>
                  Ko'proq yuklash
                </Button>
              </div>
            )}
            {!hasMoreWords && allWords.length > 0 && (
              <div className="text-center p-4 text-gray-500">Barcha so'zlar yuklandi.</div>
            )}
            {allWords.length === 0 && !isLoadingInitial && !isLoadingMore && (
              <div className="text-center p-4 text-gray-500">So'zlar topilmadi.</div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
