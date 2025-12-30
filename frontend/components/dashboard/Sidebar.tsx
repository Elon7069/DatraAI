'use client'

import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { 
  Plus,
  FolderOpen,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Search,
  BookOpen,
  MessageSquare,
  Grid3x3,
  Folder,
  MoreHorizontal,
  PenSquare,
  Trash2,
  Edit2
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { listChats, deleteChat, updateChatTitle } from '@/lib/database'
import { toast } from 'sonner'

interface SidebarProps {
  isOpen: boolean
  setIsOpen: (open: boolean) => void
}

interface ChatGroup {
  label: string
  chats: any[]
}

export default function Sidebar({ isOpen, setIsOpen }: SidebarProps) {
  const [recentChats, setRecentChats] = useState<any[]>([])
  const [hoveredChat, setHoveredChat] = useState<string | null>(null)
  const [editingChat, setEditingChat] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const currentChatId = searchParams?.get('chat')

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

  const handleDeleteChat = async (chatId: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    if (!confirm('Are you sure you want to delete this chat?')) return
    
    try {
      await deleteChat(chatId)
      toast.success('Chat deleted')
      loadChats()
      
      // If we deleted the current chat, redirect to dashboard
      if (currentChatId === chatId) {
        window.location.href = '/dashboard'
      }
    } catch (error) {
      console.error('Failed to delete chat:', error)
      toast.error('Failed to delete chat')
    }
  }

  const handleRenameChat = async (chatId: string, e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    
    const chat = recentChats.find(c => c.id === chatId)
    if (!chat) return
    
    setEditingChat(chatId)
    setEditTitle(chat.title || 'New Chat')
  }

  const handleSaveRename = async (chatId: string) => {
    if (!editTitle.trim()) return
    
    try {
      await updateChatTitle(chatId, editTitle.trim())
      toast.success('Chat renamed')
      setEditingChat(null)
      loadChats()
    } catch (error) {
      console.error('Failed to rename chat:', error)
      toast.error('Failed to rename chat')
    }
  }

  const handleCancelRename = () => {
    setEditingChat(null)
    setEditTitle('')
  }

  // Group chats by time period
  const groupChatsByTime = (chats: any[]): ChatGroup[] => {
    const now = Date.now()
    const oneDay = 24 * 60 * 60 * 1000
    const sevenDays = 7 * oneDay
    const thirtyDays = 30 * oneDay

    const groups: ChatGroup[] = [
      { label: 'Today', chats: [] },
      { label: 'Yesterday', chats: [] },
      { label: 'Previous 7 Days', chats: [] },
      { label: 'Previous 30 Days', chats: [] },
      { label: 'Older', chats: [] },
    ]

    chats.forEach(chat => {
      const chatTime = new Date(chat.updated_at || chat.created_at).getTime()
      const diff = now - chatTime

      if (diff < oneDay) {
        groups[0].chats.push(chat)
      } else if (diff < 2 * oneDay) {
        groups[1].chats.push(chat)
      } else if (diff < sevenDays) {
        groups[2].chats.push(chat)
      } else if (diff < thirtyDays) {
        groups[3].chats.push(chat)
      } else {
        groups[4].chats.push(chat)
      }
    })

    // Filter out empty groups
    return groups.filter(group => group.chats.length > 0)
  }

  const chatGroups = groupChatsByTime(recentChats)

  return (
    <motion.aside
      initial={false}
      animate={{ width: isOpen ? 260 : 60 }}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      className="relative border-r border-[#2A2A2A] bg-[#171717] flex flex-col h-full z-50 md:z-auto"
    >
      {/* Header with New Chat Button */}
      <div className="p-3 pb-2 pt-6 border-b border-[#2A2A2A]">
        {isOpen ? (
          <Link href="/dashboard">
            <button className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#2A2A2A] text-white hover:bg-[#303030] transition-colors text-sm font-medium">
              <PenSquare className="w-4 h-4" strokeWidth={2} />
              <span>New Chat</span>
            </button>
          </Link>
        ) : (
          <Link href="/dashboard">
            <button className="w-full flex items-center justify-center p-2.5 rounded-lg bg-[#2A2A2A] text-white hover:bg-[#303030] transition-colors" title="New Chat">
              <PenSquare className="w-5 h-5" strokeWidth={2} />
            </button>
          </Link>
        )}
      </div>

      {/* Chat History */}
      <nav className="flex-1 overflow-y-auto scrollbar-thin scrollbar-thumb-[#2A2A2A] scrollbar-track-transparent">
        {isOpen ? (
          <div className="p-2 space-y-6">
            {chatGroups.length > 0 ? (
              chatGroups.map((group, groupIndex) => (
                <div key={groupIndex}>
                  {/* Group Label */}
                  <div className="px-3 py-1.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
                    {group.label}
                  </div>
                  
                  {/* Chats in Group */}
                  <div className="space-y-0.5 mt-1">
                    {group.chats.map((chat) => {
                      const isActive = currentChatId === chat.id
                      const isEditing = editingChat === chat.id
                      
                      return (
                        <div
                          key={chat.id}
                          className="relative group"
                          onMouseEnter={() => !isEditing && setHoveredChat(chat.id)}
                          onMouseLeave={() => setHoveredChat(null)}
                        >
                          {isEditing ? (
                            <div className="flex items-center gap-2 px-3 py-2.5 bg-[#2A2A2A] rounded-lg">
                              <MessageSquare className="w-4 h-4 flex-shrink-0 text-white" strokeWidth={1.8} />
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveRename(chat.id)
                                  if (e.key === 'Escape') handleCancelRename()
                                }}
                                className="flex-1 bg-[#0A0A0A] text-white text-sm px-2 py-1 rounded border border-[#404040] focus:outline-none focus:border-white"
                                autoFocus
                                onBlur={() => handleSaveRename(chat.id)}
                              />
                            </div>
                          ) : (
                            <>
                              <Link href={`/dashboard?chat=${chat.id}`}>
                                <button 
                                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-sm text-left ${
                                    isActive 
                                      ? 'bg-[#2A2A2A] text-white' 
                                      : 'text-[#B4B4B4] hover:bg-[#212121] hover:text-white'
                                  }`}
                                >
                                  <MessageSquare className="w-4 h-4 flex-shrink-0" strokeWidth={1.8} />
                                  <span className="truncate flex-1 pr-6">{chat.title || 'New Chat'}</span>
                                </button>
                              </Link>
                              
                              {/* Hover Actions */}
                              <AnimatePresence>
                                {hoveredChat === chat.id && (
                                  <motion.div
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    transition={{ duration: 0.15 }}
                                    className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1 bg-[#171717] rounded-lg p-0.5"
                                  >
                                    <button
                                      onClick={(e) => handleRenameChat(chat.id, e)}
                                      className="p-1.5 rounded-md hover:bg-[#404040] text-gray-400 hover:text-white transition-colors"
                                      title="Rename"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" strokeWidth={2} />
                                    </button>
                                    <button
                                      onClick={(e) => handleDeleteChat(chat.id, e)}
                                      className="p-1.5 rounded-md hover:bg-red-500/10 text-gray-400 hover:text-red-400 transition-colors"
                                      title="Delete"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                                    </button>
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))
            ) : (
              <div className="px-3 py-8 text-center text-sm text-gray-500">
                No previous chats
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1 p-2 mt-2">
            {recentChats.slice(0, 8).map((chat) => {
              const isActive = currentChatId === chat.id
              return (
                <Link key={chat.id} href={`/dashboard?chat=${chat.id}`}>
                  <button 
                    className={`p-2 rounded-lg transition-colors ${
                      isActive 
                        ? 'bg-[#2A2A2A] text-white' 
                        : 'text-[#A1A1A1] hover:bg-[#212121] hover:text-white'
                    }`}
                    title={chat.title || 'Chat'}
                  >
                    <MessageSquare className="w-4 h-4" strokeWidth={1.8} />
                  </button>
                </Link>
              )
            })}
          </div>
        )}
      </nav>

      {/* Collapse Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="absolute -right-3 top-24 w-6 h-6 rounded-full bg-[#171717] border border-[#2A2A2A] flex items-center justify-center hover:border-[#404040] hover:bg-[#212121] transition-all z-10"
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
