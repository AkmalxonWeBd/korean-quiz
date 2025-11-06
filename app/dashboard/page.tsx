"use client"

import AuthGuard from "../../src/components/AuthGuard"
import Dashboard from "../../src/pages/Dashboard"
import Navbar from "../../src/components/Navbar"

export default function DashboardPage() {
  return (
    <AuthGuard requireAuth={true}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <Dashboard />
      </div>
    </AuthGuard>
  )
}
