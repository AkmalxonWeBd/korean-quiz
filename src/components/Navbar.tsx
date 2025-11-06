"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { LogOut, Home, Trophy, Menu, Swords } from "lucide-react" // Menu va Swords iconlarini import qilamiz
import { useAuthStore } from "../store/useAuth"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet" // Sheet komponentlarini import qilamiz

export default function Navbar() {
  const { user, logout } = useAuthStore()
  const router = useRouter()

  const handleLogout = () => {
    logout()
    router.push("/login")
  }

  return (
    <nav className="bg-white shadow-sm border-b">
      <div className="container mx-auto px-4">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-4">
            <Link href="/dashboard" className="text-xl font-bold text-blue-600">
              K-Test
            </Link>
            {/* Katta ekranlar uchun navigatsiya */}
            <div className="hidden md:flex space-x-4">
              <Link href="/dashboard" className="flex items-center space-x-1 text-gray-600 hover:text-gray-900">
                <Home className="w-4 h-4" />
                <span>Bosh sahifa</span>
              </Link>
              <Link href="/leaderboard" className="flex items-center space-x-1 text-gray-600 hover:text-gray-900">
                <Trophy className="w-4 h-4" />
                <span>Reyting</span>
              </Link>
              <Link href="/tournaments" className="flex items-center space-x-1 text-gray-600 hover:text-gray-900">
                <Swords className="w-4 h-4" />
                <span>Turnirlar</span>
              </Link>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="hidden sm:block text-sm">
              {" "}
              {/* Kichik ekranlarda yashiramiz */}
              <span className="text-gray-600">Salom, </span>
              <span className="font-medium">{user?.username}</span>
            </div>
            <Badge variant="secondary" className="hidden sm:flex">
              {user?.rank}
            </Badge>{" "}
            {/* Kichik ekranlarda yashiramiz */}
            <div className="hidden sm:block text-sm font-medium">{user?.total_points} ball</div>{" "}
            {/* Kichik ekranlarda yashiramiz */}
            <Button variant="ghost" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4" />
            </Button>
            {/* Mobil menyu uchun Hamburger tugmasi */}
            <Sheet>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="h-6 w-6" />
                  <span className="sr-only">Menyuni ochish</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right">
                <div className="flex flex-col space-y-4 pt-8">
                  <div className="text-lg font-bold text-blue-600">K-Test</div>
                  <div className="flex items-center space-x-2">
                    <span className="text-gray-600">Salom, </span>
                    <span className="font-medium">{user?.username}</span>
                    <Badge variant="secondary">{user?.rank}</Badge>
                  </div>
                  <div className="text-base font-medium">{user?.total_points} ball</div>
                  <Link href="/dashboard" className="flex items-center space-x-2 text-gray-700 hover:text-gray-900">
                    <Home className="w-5 h-5" />
                    <span>Bosh sahifa</span>
                  </Link>
                  <Link href="/leaderboard" className="flex items-center space-x-2 text-gray-700 hover:text-gray-900">
                    <Trophy className="w-5 h-5" />
                    <span>Reyting</span>
                  </Link>
                  <Link href="/tournaments" className="flex items-center space-x-2 text-gray-700 hover:text-gray-900">
                    <Swords className="w-5 h-5" />
                    <span>Turnirlar</span>
                  </Link>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </nav>
  )
}
