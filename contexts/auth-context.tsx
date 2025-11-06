"use client"

import type React from "react"
import { createContext, useContext, useState, useEffect } from "react"

interface User {
  username: string
  telegramPhone: string
  email?: string
  createdAt: string
  lastLogin: string
  quizStats: {
    totalQuizzes: number
    correctAnswers: number
    totalAnswers: number
  }
}

interface RecoveryCode {
  username: string
  code: string
  expiresAt: number
  telegramPhone: string
  email?: string
}

interface AuthContextType {
  user: User | null
  login: (username: string, password: string) => Promise<boolean>
  register: (username: string, password: string, telegramPhone: string, email?: string) => Promise<boolean>
  logout: () => void
  updateUser: (updates: Partial<User>) => void
  isLoading: boolean
  requestPasswordReset: (contactInfo: string) => Promise<{ success: boolean; code?: string; message: string }>
  resetPassword: (
    contactInfo: string,
    code: string,
    newPassword: string,
  ) => Promise<{ success: boolean; message: string }>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Check if user is logged in
    const savedUser = localStorage.getItem("currentUser")
    if (savedUser) {
      const users = JSON.parse(localStorage.getItem("users") || "{}")
      const userData = users[savedUser]
      if (userData) {
        setUser({
          username: savedUser,
          telegramPhone: userData.telegramPhone || "",
          email: userData.email || "",
          createdAt: userData.createdAt || new Date().toISOString(),
          lastLogin: new Date().toISOString(),
          quizStats: userData.quizStats || {
            totalQuizzes: 0,
            correctAnswers: 0,
            totalAnswers: 0,
          },
        })
      }
    }
    setIsLoading(false)
  }, [])

  const login = async (username: string, password: string): Promise<boolean> => {
    const users = JSON.parse(localStorage.getItem("users") || "{}")

    if (users[username] && users[username].password === password) {
      const userData = users[username]
      const userProfile: User = {
        username,
        telegramPhone: userData.telegramPhone || "",
        email: userData.email || "",
        createdAt: userData.createdAt || new Date().toISOString(),
        lastLogin: new Date().toISOString(),
        quizStats: userData.quizStats || {
          totalQuizzes: 0,
          correctAnswers: 0,
          totalAnswers: 0,
        },
      }

      // Update last login
      users[username].lastLogin = userProfile.lastLogin
      localStorage.setItem("users", JSON.stringify(users))
      localStorage.setItem("currentUser", username)
      setUser(userProfile)
      return true
    }
    return false
  }

  const register = async (
    username: string,
    password: string,
    telegramPhone: string,
    email?: string,
  ): Promise<boolean> => {
    const users = JSON.parse(localStorage.getItem("users") || "{}")

    if (users[username]) {
      return false // User already exists
    }

    const now = new Date().toISOString()
    users[username] = {
      password,
      telegramPhone,
      email: email || "",
      createdAt: now,
      lastLogin: now,
      quizStats: {
        totalQuizzes: 0,
        correctAnswers: 0,
        totalAnswers: 0,
      },
    }

    localStorage.setItem("users", JSON.stringify(users))
    localStorage.setItem("currentUser", username)

    const userProfile: User = {
      username,
      telegramPhone,
      email: email || "",
      createdAt: now,
      lastLogin: now,
      quizStats: {
        totalQuizzes: 0,
        correctAnswers: 0,
        totalAnswers: 0,
      },
    }

    setUser(userProfile)
    return true
  }

  const logout = () => {
    localStorage.removeItem("currentUser")
    setUser(null)
  }

  const updateUser = (updates: Partial<User>) => {
    if (!user) return

    const updatedUser = { ...user, ...updates }
    setUser(updatedUser)

    // Update localStorage
    const users = JSON.parse(localStorage.getItem("users") || "{}")
    if (users[user.username]) {
      users[user.username] = {
        ...users[user.username],
        ...updates,
      }
      localStorage.setItem("users", JSON.stringify(users))
    }
  }

  const requestPasswordReset = async (
    contactInfo: string,
  ): Promise<{ success: boolean; code?: string; message: string }> => {
    const users = JSON.parse(localStorage.getItem("users") || "{}")

    // Find user by telegram phone or email
    const userEntry = Object.entries(users).find(
      ([_, userData]: [string, any]) => userData.telegramPhone === contactInfo || userData.email === contactInfo,
    )

    if (!userEntry) {
      return {
        success: false,
        message: "Bu telefon raqami yoki email manzili bilan ro'yxatdan o'tgan foydalanuvchi topilmadi",
      }
    }

    const [username, userData] = userEntry

    // Generate 5-digit code
    const code = Math.floor(10000 + Math.random() * 90000).toString()
    const expiresAt = Date.now() + 10 * 60 * 1000 // 10 minutes

    // Store recovery code
    const recoveryCodes = JSON.parse(localStorage.getItem("recoveryCodes") || "[]")
    const newRecoveryCode: RecoveryCode = {
      username,
      code,
      expiresAt,
      telegramPhone: userData.telegramPhone,
      email: userData.email,
    }

    // Remove any existing codes for this user
    const filteredCodes = recoveryCodes.filter((rc: RecoveryCode) => rc.username !== username)
    filteredCodes.push(newRecoveryCode)

    localStorage.setItem("recoveryCodes", JSON.stringify(filteredCodes))

    return {
      success: true,
      code, // In real implementation, this would be sent via email or Telegram bot
      message: "Tiklash kodi yaratildi",
    }
  }

  const resetPassword = async (
    contactInfo: string,
    code: string,
    newPassword: string,
  ): Promise<{ success: boolean; message: string }> => {
    const recoveryCodes: RecoveryCode[] = JSON.parse(localStorage.getItem("recoveryCodes") || "[]")

    // Find valid recovery code by phone or email
    const recoveryCode = recoveryCodes.find(
      (rc) =>
        (rc.telegramPhone === contactInfo || rc.email === contactInfo) && rc.code === code && rc.expiresAt > Date.now(),
    )

    if (!recoveryCode) {
      return { success: false, message: "Noto'g'ri yoki muddati o'tgan kod" }
    }

    // Update user password
    const users = JSON.parse(localStorage.getItem("users") || "{}")
    if (users[recoveryCode.username]) {
      users[recoveryCode.username].password = newPassword
      localStorage.setItem("users", JSON.stringify(users))

      // Remove used recovery code
      const filteredCodes = recoveryCodes.filter((rc) => rc.code !== code)
      localStorage.setItem("recoveryCodes", JSON.stringify(filteredCodes))

      return { success: true, message: "Parol muvaffaqiyatli yangilandi" }
    }

    return { success: false, message: "Foydalanuvchi topilmadi" }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        login,
        register,
        logout,
        updateUser,
        isLoading,
        requestPasswordReset,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
