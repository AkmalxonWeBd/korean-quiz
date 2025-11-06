"use client"

import AuthGuard from "../../src/components/AuthGuard"
import Register from "../../src/pages/Register"

export default function RegisterPage() {
  return (
    <AuthGuard requireAuth={false}>
      <Register />
    </AuthGuard>
  )
}
