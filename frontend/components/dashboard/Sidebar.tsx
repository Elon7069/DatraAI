'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import { 
  Database, 
  Plus,
  FolderOpen,
  Clock,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard
} from 'lucide-react'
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
      animate={{ width: isOpen ? 240 : 60 }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      className="relative border-r border-[#1A1A1A] bg-[#0A0A0A] flex flex-col h-full"
    >
      {/* Logo */}
      <div className="p-5 border-b border-[#1A1A1A]">
        <Link href="/" className="flex items-center">
          {isOpen && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-xl font-normal text-white tracking-tight hover:opacity-80 transition-opacity"
            >
              datra
            </motion.span>
          )}
          {!isOpen && (
            <span className="text-xl font-normal text-white tracking-tight hover:opacity-80 transition-opacity">
              d
            </span>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-5 overflow-y-auto">
        {/* Main Actions */}
        <div className="space-y-1">
          <Link href="/dashboard">
            <button
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[#A1A1A1] hover:text-white hover:bg-[#161616] transition-colors text-sm ${!isOpen && 'justify-center'}`}
              title="New Chat"
            >
              <Plus className="w-4 h-4 flex-shrink-0" strokeWidth={1.5} />
              {isOpen && <span>New Chat</span>}
            </button>
          </Link>
          
          <Link href="/dashboard/projects">
            <button
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[#A1A1A1] hover:text-white hover:bg-[#161616] transition-colors text-sm ${!isOpen && 'justify-center'}`}
              title="My Projects"
            >
              <FolderOpen className="w-4 h-4 flex-shrink-0" strokeWidth={1.5} />
              {isOpen && <span>My Projects</span>}
            </button>
          </Link>
          
          <Link href="/dashboard/datasets">
            <button
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[#A1A1A1] hover:text-white hover:bg-[#161616] transition-colors text-sm ${!isOpen && 'justify-center'}`}
              title="Datasets"
            >
              <Database className="w-4 h-4 flex-shrink-0" strokeWidth={1.5} />
              {isOpen && <span>Datasets</span>}
            </button>
          </Link>
          
          <Link href="/dashboard/jobs">
            <button
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[#A1A1A1] hover:text-white hover:bg-[#161616] transition-colors text-sm ${!isOpen && 'justify-center'}`}
              title="Jobs"
            >
              <Clock className="w-4 h-4 flex-shrink-0" strokeWidth={1.5} />
              {isOpen && <span>Jobs</span>}
            </button>
          </Link>
        </div>

        {/* Recent chats list */}
        {isOpen && recentChats.length > 0 && (
          <div className="space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B6B6B] px-2 mb-2">
              Recent
            </div>
            <div className="space-y-0.5">
              {recentChats.slice(0, 12).map((chat) => (
                <Link key={chat.id} href={`/dashboard?chat=${chat.id}`}>
                  <button 
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#A1A1A1] hover:text-white hover:bg-[#161616] transition-colors text-left group"
                    title={chat.title || 'Chat'}
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 flex-shrink-0 text-[#6B6B6B] group-hover:text-white" strokeWidth={1.5} />
                    <span className="truncate text-xs">
                      {chat.title || 'Untitled Chat'}
                    </span>
                  </button>
                </Link>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Collapse Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="absolute -right-3 top-24 w-6 h-6 rounded-full bg-[#0A0A0A] border border-[#1A1A1A] flex items-center justify-center hover:border-[#252525] hover:bg-[#161616] transition-all z-10"
        title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
      >
        {isOpen ? (
          <ChevronLeft className="w-3 h-3 text-[#A1A1A1]" strokeWidth={2} />
        ) : (
          <ChevronRight className="w-3 h-3 text-[#A1A1A1]" strokeWidth={2} />
        )}
      </button>
    </motion.aside>
  )
}
