'use client'

import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { LogOut, Settings, KeyRound } from 'lucide-react'

export default function TopbarUserMenu() {
  const { user, signOut } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  // Hide on auth-less pages
  if (!user) return null

  // Only render on top-level pages; dashboard has its own header
  const hideOnDashboard = pathname?.startsWith('/dashboard')
  if (hideOnDashboard) return null

  return (
    <div className="w-full sticky top-0 z-40 bg-white/70 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="text-lg font-semibold bg-gradient-to-r from-indigo-600 to-blue-600 bg-clip-text text-transparent">SynthGen</Link>
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => router.push('/settings')}>
            <Settings className="w-4 h-4 mr-2" /> Settings
          </Button>
          <Button variant="ghost" onClick={() => router.push('/api-keys')}>
            <KeyRound className="w-4 h-4 mr-2" /> API keys
          </Button>
          <Button variant="ghost" onClick={signOut} className="text-red-500">
            <LogOut className="w-4 h-4 mr-2" /> Sign out
          </Button>
          <Avatar className="w-8 h-8">
            <AvatarFallback>{user.email?.charAt(0).toUpperCase()}</AvatarFallback>
          </Avatar>
        </div>
      </div>
    </div>
  )
}


