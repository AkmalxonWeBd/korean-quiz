"use client"

import AuthGuard from "../../src/components/AuthGuard"
import WordsManagement from "../../src/pages/WordsManagement"
import Navbar from "../../src/components/Navbar"

export default function WordsManagementPage() {
  return (
    <AuthGuard requireAuth={true}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <WordsManagement />
      </div>
    </AuthGuard>
  )
}
