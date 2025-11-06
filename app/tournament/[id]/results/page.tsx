"use client"

import AuthGuard from "../../../../src/components/AuthGuard"
import TournamentResultsDisplay from "../../../../src/pages/TournamentResultsDisplay"
import Navbar from "../../../../src/components/Navbar"
import { useParams } from "next/navigation"

export default function TournamentResultsPage() {
  const params = useParams()
  const tournamentId = params.id as string

  return (
    <AuthGuard requireAuth={true}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <TournamentResultsDisplay tournamentId={tournamentId} />
      </div>
    </AuthGuard>
  )
}
