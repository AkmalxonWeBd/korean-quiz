"use client"

import { useEffect, useState } from "react"

export function useHydration() {
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    // Extension xatolarini handle qilish
    const handleError = (event: ErrorEvent) => {
      if (event.filename && event.filename.includes("chrome-extension://")) {
        event.preventDefault()
        return false
      }
    }

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (event.reason && event.reason.stack && event.reason.stack.includes("chrome-extension://")) {
        event.preventDefault()
        return false
      }
    }

    window.addEventListener("error", handleError)
    window.addEventListener("unhandledrejection", handleUnhandledRejection)

    setHydrated(true)

    return () => {
      window.removeEventListener("error", handleError)
      window.removeEventListener("unhandledrejection", handleUnhandledRejection)
    }
  }, [])

  return hydrated
}
