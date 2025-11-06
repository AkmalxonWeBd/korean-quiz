"use client"

import { DialogDescription } from "@/components/ui/dialog"
import { useState, useEffect, useCallback, useRef, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { useToast } from "@/hooks/use-toast"
import api from "../lib/api"
import { useAuthStore } from "../store/useAuth"
import { Loader2, Users, Play, X, LogOut, Swords, Trophy } from "lucide-react"

interface Tournament {
  id: string
  name: string
  host_id: string
  host_username: string
  status: "pending" | "started" | "finished"
  participants_count: number
  created_at: string
  started_at?: string
  finished_at?: string
  participants?: { user_id: string; status: string }[]
}

export default function Tournaments() {
  const [allFetchedTournaments, setAllFetchedTournaments] = useState<Tournament[]>([])
  const [loading, setLoading] = useState(true) // Faqat dastlabki yuklanish va harakatlar uchun
  const [isCreatingTournament, setIsCreatingTournament] = useState(false)

  // Create Tournament form states
  const [newTournamentName, setNewTournamentName] = useState("")
  const [newTournamentRange, setNewTournamentRange] = useState("")
  const [isRandomSelectionEnabled, setIsRandomSelectionEnabled] = useState(false)
  const [newTournamentRandomCount, setNewTournamentRandomCount] = useState("")

  const { toast } = useToast()
  const router = useRouter()
  const { user } = useAuthStore()

  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const fetchTournaments = useCallback(
    async (showLoadingIndicator = false) => {
      if (showLoadingIndicator) {
        setLoading(true)
      }
      try {
        const response = await api.get("/tournaments")
        setAllFetchedTournaments(response.data)
      } catch (error: any) {
        toast({
          title: "Xatolik",
          description: error.response?.data?.error || "Turnirlarni yuklashda xatolik yuz berdi",
          variant: "destructive",
        })
      } finally {
        if (showLoadingIndicator) {
          setLoading(false)
        }
      }
    },
    [toast],
  )

  useEffect(() => {
    fetchTournaments(true) // Komponent yuklanganda birinchi marta yuklash (loading ko'rsatiladi)

    // Har 3 soniyada turnirlarni yangilash (loading ko'rsatilmaydi)
    pollingIntervalRef.current = setInterval(() => fetchTournaments(false), 3000)

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current)
      }
    }
  }, [fetchTournaments])

  const myHostedTournaments = useMemo(() => {
    return allFetchedTournaments.filter((t) => t.host_id === user?.id)
  }, [allFetchedTournaments, user])

  const availableAndJoinedTournaments = useMemo(() => {
    if (!user) return []
    return allFetchedTournaments.filter((t) => {
      const isParticipant = t.participants?.some((p) => p.user_id === user.id)
      return (
        (t.host_id !== user.id && t.status === "pending") ||
        (isParticipant && (t.status === "started" || t.status === "finished"))
      )
    })
  }, [allFetchedTournaments, user])

  const handleCreateTournament = async () => {
    if (!newTournamentName || !newTournamentRange) {
      toast({
        title: "Ogohlantirish",
        description: "Iltimos, turnir nomi va so'z oralig'ini kiriting.",
        variant: "destructive",
      })
      return
    }

    const rangeMatch = newTournamentRange.match(/^(\d+)-(\d+)$/)
    if (!rangeMatch) {
      toast({
        title: "Xatolik",
        description: "Noto'g'ri oraliq formati. Misol: 1-72",
        variant: "destructive",
      })
      return
    }

    const range_start = Number.parseInt(rangeMatch[1])
    const range_end = Number.parseInt(rangeMatch[2])

    if (range_start <= 0 || range_end < range_start) {
      toast({
        title: "Xatolik",
        description: "Noto'g'ri oraliq kiritildi.",
        variant: "destructive",
      })
      return
    }

    let random_count: number | null = null
    if (isRandomSelectionEnabled) {
      random_count = Number.parseInt(newTournamentRandomCount)
      if (isNaN(random_count) || random_count <= 0) {
        toast({
          title: "Xatolik",
          description: "Tasodifiy tanlash uchun to'g'ri son kiriting.",
          variant: "destructive",
        })
        return
      }
    }

    setLoading(true) // Faqat bu harakat uchun loading
    try {
      await api.post("/tournaments", {
        name: newTournamentName,
        range_start,
        range_end,
        random_selection: isRandomSelectionEnabled,
        random_count,
      })
      toast({
        title: "Muvaffaqiyat",
        description: "Turnir muvaffaqiyatli yaratildi!",
      })
      setIsCreatingTournament(false)
      setNewTournamentName("")
      setNewTournamentRange("")
      setIsRandomSelectionEnabled(false)
      setNewTournamentRandomCount("")
      fetchTournaments(true) // Yangi turnirlarni yuklash (loading ko'rsatiladi)
    } catch (error: any) {
      toast({
        title: "Xatolik",
        description: error.response?.data?.error || "Turnir yaratishda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleJoinTournament = async (tournamentId: string) => {
    setLoading(true) // Faqat bu harakat uchun loading
    try {
      await api.post(`/tournaments/${tournamentId}/join`)
      toast({
        title: "Muvaffaqiyat",
        description: "Turnirga muvaffaqiyatli qo'shildingiz!",
      })
      fetchTournaments(true) // Yangilash (loading ko'rsatiladi)
    } catch (error: any) {
      toast({
        title: "Xatolik",
        description: error.response?.data?.error || "Turnirga qo'shilishda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleStartTournament = async (tournamentId: string) => {
    setLoading(true) // Faqat bu harakat uchun loading
    try {
      await api.post(`/tournaments/${tournamentId}/start`)
      toast({
        title: "Muvaffaqiyat",
        description: "Turnir boshlandi!",
      })
      // Hostni o'yin sahifasiga yo'naltirmaymiz, TournamentPlayPage o'zi holatni aniqlaydi
      // router.push(`/tournament/${tournamentId}`) // BU QATOR OLIB TASHLANDI
      fetchTournaments(true) // Yangilash (loading ko'rsatiladi)
    } catch (error: any) {
      toast({
        title: "Xatolik",
        description: error.response?.data?.error || "Turnirni boshlashda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleLeaveTournament = async (tournamentId: string) => {
    setLoading(true) // Faqat bu harakat uchun loading
    try {
      await api.post(`/tournaments/${tournamentId}/leave`)
      toast({
        title: "Muvaffaqiyat",
        description: "Turnirdan chiqdingiz.",
      })
      fetchTournaments(true) // Yangilash (loading ko'rsatiladi)
    } catch (error: any) {
      toast({
        title: "Xatolik",
        description: error.response?.data?.error || "Turnirdan chiqishda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteTournament = async (tournamentId: string) => {
    setLoading(true) // Faqat bu harakat uchun loading
    try {
      await api.delete(`/tournaments/${tournamentId}/delete`)
      toast({
        title: "Muvaffaqiyat",
        description: "Turnir o'chirildi.",
      })
      fetchTournaments(true) // Yangilash (loading ko'rsatiladi)
    } catch (error: any) {
      toast({
        title: "Xatolik",
        description: error.response?.data?.error || "Turnirni o'chirishda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const getTournamentStatusBadge = (status: string) => {
    switch (status) {
      case "pending":
        return <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded">Kutilmoqda</span>
      case "started":
        return <span className="bg-green-100 text-green-800 px-2 py-1 rounded">Boshlangan</span>
      case "finished":
        return <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded">Tugagan</span>
      default:
        return <span className="bg-gray-200 text-gray-800 px-2 py-1 rounded">{status}</span>
    }
  }

  if (loading && allFetchedTournaments.length === 0) {
    // Faqat dastlabki yuklanishda spinner ko'rsatamiz
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="animate-spin h-12 w-12 text-blue-600 mx-auto" />
          <p className="mt-4 text-gray-600">Turnirlar yuklanmoqda...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-4 space-y-6">
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Turnirlar</CardTitle>
          <CardDescription>Do'stlaringiz bilan raqobatlashing!</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex justify-end gap-4">
            <Dialog open={isCreatingTournament} onOpenChange={setIsCreatingTournament}>
              <DialogTrigger asChild>
                <Button>Turnir ochish</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Yangi turnir yaratish</DialogTitle>
                  <DialogDescription>Turnir nomini va so'z oralig'ini kiriting.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="tournament-name">Turnir nomi</Label>
                    <Input
                      id="tournament-name"
                      value={newTournamentName}
                      onChange={(e) => setNewTournamentName(e.target.value)}
                      placeholder="Mening ajoyib turnirim"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="word-range">So'z oralig'i (ID bo'yicha)</Label>
                    <Input
                      id="word-range"
                      value={newTournamentRange}
                      onChange={(e) => setNewTournamentRange(e.target.value)}
                      placeholder="Masalan: 1-300"
                    />
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="random-selection"
                      checked={isRandomSelectionEnabled}
                      onCheckedChange={(checked) => {
                        setIsRandomSelectionEnabled(Boolean(checked))
                        if (!checked) {
                          setNewTournamentRandomCount("")
                        }
                      }}
                    />
                    <Label htmlFor="random-selection">Tasodifiy so'zlar tanlash</Label>
                  </div>
                  {isRandomSelectionEnabled && (
                    <div className="space-y-2">
                      <Label htmlFor="random-count">Nechta tasodifiy so'z?</Label>
                      <Input
                        id="random-count"
                        type="number"
                        value={newTournamentRandomCount}
                        onChange={(e) => setNewTournamentRandomCount(e.target.value)}
                        min="1"
                        placeholder="Masalan: 50"
                      />
                    </div>
                  )}
                </div>
                <DialogFooter>
                  <Button onClick={handleCreateTournament} disabled={loading}>
                    {loading ? "Yaratilmoqda..." : "Turnir yaratish"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Button variant="outline" disabled>
              Turnir qidirish (Tez orada)
            </Button>
          </div>

          <section>
            <h2 className="text-xl font-semibold mb-4">Mening turnirlarim</h2>
            {myHostedTournaments.length === 0 ? (
              <p className="text-gray-600">Siz yaratgan turnirlar mavjud emas.</p>
            ) : (
              <div className="space-y-4">
                {myHostedTournaments.map((tournament) => (
                  <Card
                    key={tournament.id}
                    className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between"
                  >
                    <div className="flex-1 mb-2 sm:mb-0">
                      <h3 className="font-medium text-lg">{tournament.name}</h3>
                      <p className="text-sm text-gray-600">
                        Xost: {tournament.host_username} • Ishtirokchilar: {tournament.participants_count}
                      </p>
                      <div className="mt-1">{getTournamentStatusBadge(tournament.status)}</div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {tournament.status === "pending" && tournament.host_id === user?.id && (
                        <>
                          <Button
                            size="sm"
                            onClick={() => handleStartTournament(tournament.id)}
                            disabled={tournament.participants_count < 2 || loading}
                          >
                            <Play className="w-4 h-4 mr-2" /> Boshlash
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDeleteTournament(tournament.id)}
                            disabled={loading}
                          >
                            <X className="w-4 h-4 mr-2" /> O'chirish
                          </Button>
                        </>
                      )}
                      {tournament.status === "started" && (
                        <Button size="sm" onClick={() => router.push(`/tournament/${tournament.id}`)}>
                          <Swords className="w-4 h-4 mr-2" /> O'ynash
                        </Button>
                      )}
                      {tournament.status === "finished" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => router.push(`/tournament/${tournament.id}/results`)}
                        >
                          <Trophy className="w-4 h-4 mr-2" /> Natijalar
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-4">Mavjud turnirlar</h2>
            {availableAndJoinedTournaments.length === 0 ? (
              <p className="text-gray-600">Hozirda mavjud turnirlar yo'q.</p>
            ) : (
              <div className="space-y-4">
                {availableAndJoinedTournaments.map((tournament) => {
                  const isUserParticipant = tournament.participants?.some((p) => p.user_id === user?.id)
                  return (
                    <Card
                      key={tournament.id}
                      className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between"
                    >
                      <div className="flex-1 mb-2 sm:mb-0">
                        <h3 className="font-medium text-lg">{tournament.name}</h3>
                        <p className="text-sm text-gray-600">
                          Xost: {tournament.host_username} • Ishtirokchilar: {tournament.participants_count}
                        </p>
                        <div className="mt-1">{getTournamentStatusBadge(tournament.status)}</div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {tournament.status === "pending" && !isUserParticipant && (
                          <Button size="sm" onClick={() => handleJoinTournament(tournament.id)} disabled={loading}>
                            <Users className="w-4 h-4 mr-2" /> Qo'shilish
                          </Button>
                        )}
                        {tournament.status === "pending" && isUserParticipant && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleLeaveTournament(tournament.id)}
                            disabled={loading}
                          >
                            <LogOut className="w-4 h-4 mr-2" /> Chiqish
                          </Button>
                        )}
                        {tournament.status === "started" && isUserParticipant && (
                          <Button size="sm" onClick={() => router.push(`/tournament/${tournament.id}`)}>
                            <Swords className="w-4 h-4 mr-2" /> O'ynash
                          </Button>
                        )}
                        {tournament.status === "finished" && isUserParticipant && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => router.push(`/tournament/${tournament.id}/results`)}
                          >
                            <Trophy className="w-4 h-4 mr-2" /> Natijalar
                          </Button>
                        )}
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </section>
        </CardContent>
      </Card>
    </div>
  )
}
