"use client"

import AuthGuard from "../../src/components/AuthGuard"
import Test from "../../src/pages/Test"
import Navbar from "../../src/components/Navbar"

export default function TestPage() {
  return (
    <AuthGuard requireAuth={true}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <Test />
      </div>
    </AuthGuard>
  )
}
