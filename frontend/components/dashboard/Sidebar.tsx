'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
// duplicate Link import removed
import { 
  Database, 
  Plus, 
  FolderOpen,
  Clock,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useEffect, useState } from 'react'
import { listChats } from '@/lib/database'

interface SidebarProps {
  isOpen: boolean
  setIsOpen: (open: boolean) => void
}

export default function Sidebar({ isOpen, setIsOpen }: SidebarProps) {
  const [recentChats, setRecentChats] = useState<any[]>([])

  const loadChats = async () => {
    try {
      const { isSupabaseConfigured } = await import('@/lib/supabase')
      if (!isSupabaseConfigured) {
        setRecentChats([])
        return
      }
      const chats = await listChats()
      setRecentChats(chats)
    } catch (_) {
      setRecentChats([])
    }
  }

  useEffect(() => {
    loadChats()
    
    // Listen for chat updates from ChatWindow
    const handleChatUpdate = () => {
      loadChats()
    }
    
    window.addEventListener('chatUpdated', handleChatUpdate)
    
    return () => {
      window.removeEventListener('chatUpdated', handleChatUpdate)
    }
  }, [])

  return (
    <motion.aside
      initial={false}
      animate={{ width: isOpen ? 280 : 80 }}
      className="relative border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col"
    >
      {/* Logo */}
      <div className="p-6 border-b border-slate-200 dark:border-slate-800">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-syntra flex items-center justify-center">
            <Database className="w-6 h-6 text-white" />
          </div>
          {isOpen && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-xl font-bold gradient-text"
            >
              Datra
            </motion.span>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-6">
        <div className="space-y-2">
          <Link href="/dashboard">
            <Button
              variant="ghost"
              className={`w-full justify-start ${isOpen ? 'px-4' : 'px-2'}`}
            >
              <Plus className="w-5 h-5" />
              {isOpen && <span className="ml-3">New Generation</span>}
            </Button>
          </Link>
          <Link href="/dashboard/projects">
            <Button
              variant="ghost"
              className={`w-full justify-start ${isOpen ? 'px-4' : 'px-2'}`}
            >
              <FolderOpen className="w-5 h-5" />
              {isOpen && <span className="ml-3">My Projects</span>}
            </Button>
          </Link>
          <Link href="/dashboard/datasets">
            <Button
              variant="ghost"
              className={`w-full justify-start ${isOpen ? 'px-4' : 'px-2'}`}
            >
              <Database className="w-5 h-5" />
              {isOpen && <span className="ml-3">Datasets</span>}
            </Button>
          </Link>
          <Link href="/dashboard/jobs">
            <Button
              variant="ghost"
              className={`w-full justify-start ${isOpen ? 'px-4' : 'px-2'}`}
            >
              <Clock className="w-5 h-5" />
              {isOpen && <span className="ml-3">Jobs</span>}
            </Button>
          </Link>
        </div>

        {/* Recent chats list like ChatGPT */}
        <div className="space-y-2">
          {isOpen && (
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-2">Recent</div>
          )}
          <div className="space-y-1">
            {recentChats.slice(0, 12).map((chat) => (
              <Link key={chat.id} href={`/dashboard?chat=${chat.id}`}>
                <Button 
                  variant="ghost" 
                  className={`w-full justify-start ${isOpen ? 'px-4' : 'px-2'} hover:bg-slate-100 dark:hover:bg-slate-800`}
                  title={chat.title || 'Chat'}
                >
                  <Database className="w-4 h-4 flex-shrink-0" />
                  {isOpen && (
                    <span className="ml-3 truncate text-left">
                      {chat.title || 'Untitled Chat'}
                    </span>
                  )}
                </Button>
              </Link>
            ))}
            {recentChats.length === 0 && isOpen && (
              <div className="px-4 py-2 text-slate-500 text-sm">
                No recent chats
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Bottom Section removed (profile and logout moved to header menu) */}

      {/* Toggle Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="absolute -right-3 top-20 w-6 h-6 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:scale-110 transition-transform"
      >
        {isOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
      </button>
    </motion.aside>
  )
}
