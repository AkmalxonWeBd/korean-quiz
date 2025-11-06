"use client"

import AuthGuard from "../../../src/components/AuthGuard"
import TournamentPlay from "../../../src/pages/TournamentPlay"
import Navbar from "../../../src/components/Navbar"
import { useParams } from "next/navigation"

export default function TournamentPlayPage() {
  const params = useParams()
  const tournamentId = params.id as string

  return (
    <AuthGuard requireAuth={true}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <TournamentPlay tournamentId={tournamentId} />
      </div>
    </AuthGuard>
  )
}
