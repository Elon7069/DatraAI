'use client'

import { useState } from 'react'
import { Database, Bell, Star, User, KeyRound, Settings, LogOut, BookOpen } from 'lucide-react'
import Sidebar from '@/components/dashboard/Sidebar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useAuth } from '@/components/AuthProvider'
import { useRouter } from 'next/navigation'

interface DashboardLayoutProps {
  title?: string
  subtitle?: string
  children: React.ReactNode
  rightActions?: React.ReactNode
}

export default function DashboardLayout({ title, subtitle, children, rightActions }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [menuOpen, setMenuOpen] = useState(false)
  const { user, signOut } = useAuth()
  const router = useRouter()

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950">
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="sm" onClick={() => setSidebarOpen(!sidebarOpen)}>
                <Database className="w-5 h-5" />
              </Button>
              <div className="text-xl font-bold gradient-text">Datra</div>
            </div>

            <div className="relative flex-1 max-w-md mx-6 hidden md:block">
              <Input placeholder="Search" className="pl-10" />
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">⌘K</span>
            </div>

            <div className="flex items-center gap-4 relative">
              <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-slate-100 dark:bg-slate-800 rounded-full">
                <Star className="w-4 h-4 text-yellow-500" />
                <span className="text-sm font-medium">4.8 / 5</span>
              </div>
              <Button variant="ghost" size="sm" className="relative">
                <Bell className="w-5 h-5" />
              </Button>
              <button
                className="rounded-full focus:outline-none focus:ring-2 focus:ring-syntra-blue"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
              >
                <Avatar className="w-8 h-8 border-2 border-green-500">
                  <AvatarImage src="" alt={user?.email} />
                  <AvatarFallback className="bg-gradient-syntra text-white text-sm">
                    {user?.email?.charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </button>
              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-12 z-50 w-56 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg overflow-hidden"
                  onMouseLeave={() => setMenuOpen(false)}
                >
                  <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                    <p className="text-sm text-slate-500 dark:text-slate-400">Signed in as</p>
                    <p className="text-sm font-medium truncate">{user?.email}</p>
                  </div>
                  <button
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                    onClick={() => { setMenuOpen(false); router.push('/profile') }}
                  >
                    <User className="w-4 h-4" /> Profile
                  </button>
                  <button
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                    onClick={() => { setMenuOpen(false); router.push('/settings') }}
                  >
                    <Settings className="w-4 h-4" /> Settings
                  </button>
                  <button
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                    onClick={() => { setMenuOpen(false); router.push('/docs') }}
                  >
                    <BookOpen className="w-4 h-4" /> Docs
                  </button>
                  <button
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                    onClick={() => { setMenuOpen(false); router.push('/api-keys') }}
                  >
                    <KeyRound className="w-4 h-4" /> API Keys
                  </button>
                  <div className="border-t border-slate-200 dark:border-slate-800" />
                  <button
                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                    onClick={async () => { setMenuOpen(false); await signOut() }}
                  >
                    <LogOut className="w-4 h-4" /> Logout
                  </button>
                </div>
              )}
              {rightActions}
            </div>
          </div>
        </header>

        {/* Page Heading (optional) */}
        {(title || subtitle) && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="max-w-6xl mx-auto px-6 py-6">
              {title && <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">{title}</h1>}
              {subtitle && (
                <p className="text-slate-600 dark:text-slate-400 mt-1">{subtitle}</p>
              )}
            </div>
          </div>
        )}

        {/* Main */}
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto p-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}



