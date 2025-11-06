"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Toaster } from "@/components/ui/toaster"
import { useAuthStore } from "./store/useAuth"
import { useHydration } from "./hooks/useHydration"
import ErrorBoundary from "./components/ErrorBoundary"

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        // Extension xatolarida retry qilmaslik
        if (error?.message?.includes("chrome-extension://")) {
          return false
        }
        return failureCount < 3
      },
    },
  },
})

function AppContent() {
  const hydrated = useHydration()
  const { token } = useAuthStore()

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

  // AppContent endi faqat asosiy kontentni render qiladi, routingni emas
  return (
    <QueryClientProvider client={queryClient}>
      <Toaster />
      {/* Navbar endi har bir sahifada alohida render qilinadi */}
      {/* <div className="min-h-screen bg-gray-50">
        {token && <Navbar />}
        <Routes>
          <Route path="/login" element={!token ? <Login /> : <Navigate to="/dashboard" />} />
          <Route path="/register" element={!token ? <Register /> : <Navigate to="/dashboard" />} />
          <Route path="/dashboard" element={token ? <Dashboard /> : <Navigate to="/login" />} />
          <Route path="/test" element={token ? <Test /> : <Navigate to="/login" />} />
          <Route path="/leaderboard" element={token ? <Leaderboard /> : <Navigate to="/login" />} />
          <Route path="/" element={<Navigate to={token ? "/dashboard" : "/login"} />} />
        </Routes>
      </div> */}
      {/* Children props orqali sahifalar render qilinadi */}
      {/* Bu komponent endi faqat QueryClientProvider va Toaster ni ta'minlaydi */}
    </QueryClientProvider>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  )
}
