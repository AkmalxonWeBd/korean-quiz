"use client"

import axios from "axios"
import { useAuthStore } from "../store/useAuth"

// Use an environment variable for the API base URL
// Fallback to localhost for local development
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://167.99.208.54:5000/api"

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout()
      window.location.href = "/login"
    }
    return Promise.reject(error)
  },
)

export default api
