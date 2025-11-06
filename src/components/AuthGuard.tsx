"use client"

import type React from "react"

import { useEffect } from "react"
import { useRouter } from "next/navigation" // useNavigate o'rniga useRouter
import { useAuthStore } from "../store/useAuth"
import { useHydration } from "../hooks/useHydration"

interface AuthGuardProps {
  children: React.ReactNode
  requireAuth?: boolean
}

export default function AuthGuard({ children, requireAuth = true }: AuthGuardProps) {
  const router = useRouter()
  const hydrated = useHydration()
  const { token } = useAuthStore()

  useEffect(() => {
    if (hydrated) {
      if (requireAuth && !token) {
        router.push("/login")
      } else if (!requireAuth && token) {
        router.push("/dashboard")
      }
    }
  }, [hydrated, token, requireAuth, router])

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

  if (requireAuth && !token) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Yo'naltirilmoqda...</p>
        </div>
      </div>
    )
  }

  if (!requireAuth && token) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Yo'naltirilmoqda...</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
