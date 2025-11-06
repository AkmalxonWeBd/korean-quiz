"use client"

import AuthGuard from "../../src/components/AuthGuard"
import Tournaments from "../../src/pages/Tournaments"
import Navbar from "../../src/components/Navbar"

export default function TournamentsPage() {
  return (
    <AuthGuard requireAuth={true}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <Tournaments />
      </div>
    </AuthGuard>
  )
}
