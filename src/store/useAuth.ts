"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"

interface PerformanceMetrics {
  mcq_percent: number
  typing_percent: number
}

interface User {
  id: string
  username: string
  email: string
  total_points: number
  rank: string
  best_performances?: { [key: string]: PerformanceMetrics } // Yangi maydon
  mcq_time_limit?: number // Yangi: MCQ bosqichi uchun vaqt chegarasi
  typing_time_limit?: number // Yangi: Yozish bosqichi uchun vaqt chegarasi
}

interface AuthState {
  token: string | null
  user: User | null
  setAuth: (token: string, user: User) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setAuth: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null }),
    }),
    {
      name: "auth-storage",
    },
  ),
)
