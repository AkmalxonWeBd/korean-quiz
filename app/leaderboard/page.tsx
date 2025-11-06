"use client"

import AuthGuard from "../../src/components/AuthGuard"
import Leaderboard from "../../src/pages/Leaderboard"
import Navbar from "../../src/components/Navbar"

export default function LeaderboardPage() {
  return (
    <AuthGuard requireAuth={true}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <Leaderboard />
      </div>
    </AuthGuard>
  )
}
