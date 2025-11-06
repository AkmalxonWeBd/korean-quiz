"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import api from "../../lib/api"

export default function AdminWordUpload() {
  const [password, setPassword] = useState("")
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()
  const router = useRouter()

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      setSelectedFile(event.target.files[0])
    } else {
      setSelectedFile(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!password || !selectedFile) {
      toast({
        title: "Ogohlantirish",
        description: "Iltimos, parol va PDF faylni kiriting.",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    const formData = new FormData()
    formData.append("password", password)
    formData.append("pdf_file", selectedFile)

    try {
      const response = await api.post("/admin/upload-words", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      })
      toast({
        title: "Muvaffaqiyat",
        description: `${response.data.added_count} ta yangi so'z qo'shildi. Umumiy so'zlar: ${response.data.total_words}`,
      })
      setPassword("")
      setSelectedFile(null)
      // Yuklashdan keyin bosh sahifaga qaytish
      router.push("/dashboard")
    } catch (error: any) {
      toast({
        title: "Xatolik",
        description: error.response?.data?.error || "So'zlarni yuklashda xatolik yuz berdi",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">Admin: So'z yuklash</CardTitle>
          <CardDescription>PDF fayldan so'zlarni bazaga yuklash</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-password">Admin Paroli</Label>
              <Input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pdf-file">PDF fayl</Label>
              <Input id="pdf-file" type="file" accept=".pdf" onChange={handleFileChange} required />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Yuklanmoqda..." : "So'zlarni yuklash"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
