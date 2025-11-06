"use client"

import AuthGuard from "../../src/components/AuthGuard"
import Login from "../../src/pages/Login"

export default function LoginPage() {
  return (
    <AuthGuard requireAuth={false}>
      <Login />
    </AuthGuard>
  )
}
