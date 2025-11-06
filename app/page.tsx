"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuthStore } from "../src/store/useAuth"
import { useHydration } from "../src/hooks/useHydration"
import ErrorBoundary from "../src/components/ErrorBoundary" // ErrorBoundary ni bu yerga qo'shamiz

export default function HomePage() {
  const router = useRouter()
  const hydrated = useHydration()
  const { token } = useAuthStore()

  useEffect(() => {
    if (hydrated) {
      if (token) {
        router.push("/dashboard")
      } else {
        router.push("/login")
      }
    }
  }, [hydrated, token, router])

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Yuklanmoqda...</p>
        </div>
      </div>
    )
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Yo'naltirilmoqda...</p>
        </div>
      </div>
    </ErrorBoundary>
  )
}
