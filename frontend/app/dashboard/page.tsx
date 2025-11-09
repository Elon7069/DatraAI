'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { 
  Search, 
  Bell, 
  Database, 
  Sparkles, 
  Paperclip, 
  Link2, 
  Box, 
  BarChart3, 
  RefreshCw,
  Plus,
  MessageSquare,
  FileText,
  TrendingUp,
  Star,
  ChevronRight,
  Download
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/components/AuthProvider'
import ChatWindow from '@/components/dashboard/ChatWindow'
import DashboardLayout from '@/components/dashboard/DashboardLayout'

interface Chat {
  id: string
  title: string
  preview: string
  timestamp: number
  isActive?: boolean
}

export default function DashboardPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [activeChat, setActiveChat] = useState<string | null>(null)
  const [chats, setChats] = useState<Chat[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [globalSearch, setGlobalSearch] = useState('')
  const [generatedData, setGeneratedData] = useState<any>(null)
  const [originalData, setOriginalData] = useState<any>(null)
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.push('/')
    }
  }, [user, loading, router])

  useEffect(() => {
    loadChats()
  }, [])

  const loadChats = async () => {
    try {
      // With Supabase chat meta, list recent chats; fallback remains empty
      const { listChats } = await import('@/lib/database')
      const { isSupabaseConfigured } = await import('@/lib/supabase')
      if (!isSupabaseConfigured) {
        setChats([])
        return
      }
      const items = await listChats()
      const chatList = (items || []).map((c: any) => ({
        id: c.id,
        title: c.title || 'Chat',
        preview: c.preview || '',
        timestamp: c.last_timestamp || Date.now(),
        isActive: false
      }))
      setChats(chatList)
    } catch (error) {
      // Surface a friendly message instead of noisy console error
      setChats([])
    }
  }

  const parseMessagesToChats = (messages: any[]): Chat[] => {
    const chats: Chat[] = []
    let currentChat: any = null
    let chatId = 1

    messages.forEach((message) => {
      if (message.type === 'user' && message.content.includes('📎 Uploaded:')) {
        if (currentChat) {
          chats.push(currentChat)
        }
        
        const fileName = message.content.replace('📎 Uploaded: ', '')
        currentChat = {
          id: `chat-${chatId++}`,
          title: fileName.replace('.csv', ''),
          preview: message.content,
          timestamp: message.timestamp,
          isActive: false
        }
      } else if (currentChat) {
        currentChat.preview = message.content
        currentChat.timestamp = message.timestamp
      }
    })

    if (currentChat) {
      chats.push(currentChat)
    }

    return chats.sort((a, b) => b.timestamp - a.timestamp)
  }

  const startNewChat = () => {
    setActiveChat(null)
    localStorage.removeItem('synthgen-chat-history')
  }

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp)
    const now = new Date()
    const diff = now.getTime() - date.getTime()
    
    if (diff < 60000) return 'Just now'
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
    return date.toLocaleDateString()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  if (activeChat || chats.length === 0) {
    return (
      <DashboardLayout>
        <div className="flex gap-6 h-full">
          <div className="flex-1 overflow-hidden">
            <ChatWindow 
              onDataGenerated={(data) => {
                console.log('📊 Dashboard received data:', data)
                console.log('📊 Setting generatedData state...')
                setGeneratedData(data)
                toast.success(`Data panel updated with ${data?.data?.length || 0} rows!`)
              }} 
              onOriginalData={(data) => {
                console.log('Original data callback received:', data)
                setOriginalData(data)
              }} 
            />
          </div>
          {generatedData && (
            <div className="w-96 overflow-y-auto border-l border-slate-200 dark:border-slate-800">
              <div className="p-6">
                <h3 className="text-lg font-bold mb-4">Generated Data</h3>
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-gradient-to-br from-syntra-blue/10 to-syntra-teal/10 border border-syntra-blue/30">
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Generated Rows</div>
                    <div className="text-3xl font-bold gradient-text">
                      {generatedData.data?.length || 0}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Columns</div>
                    <div className="text-2xl font-bold">
                      {generatedData.data?.[0] ? Object.keys(generatedData.data[0]).length : 0}
                    </div>
                  </div>
                  {generatedData.data?.[0] && (
                    <div className="space-y-2">
                      <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Column Names</div>
                      <div className="flex flex-wrap gap-2">
                        {Object.keys(generatedData.data[0]).map((col, i) => (
                          <span
                            key={i}
                            className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs"
                          >
                            {col}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <Button 
                    className="w-full"
                    onClick={() => {
                      const csv = [
                        Object.keys(generatedData.data[0]).join(','),
                        ...generatedData.data.map((row: any) => 
                          Object.values(row).join(',')
                        )
                      ].join('\n')
                      const blob = new Blob([csv], { type: 'text/csv' })
                      const url = URL.createObjectURL(blob)
                      const a = document.createElement('a')
                      a.href = url
                      a.download = 'synthetic_data.csv'
                      a.click()
                    }}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download CSV
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      {/* Hero Section */}
      <div className="text-center mb-12">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="inline-flex items-center gap-2 mb-6"
        >
          <Sparkles className="w-8 h-8 text-purple-600" />
          <h1 className="text-6xl font-bold bg-gradient-to-r from-slate-900 to-slate-700 bg-clip-text text-transparent">
            Data for Everyone
          </h1>
        </motion.div>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-xl text-slate-600 mb-8"
        >
          Generate privacy-safe synthetic data with AI-powered precision
        </motion.p>
      </div>

      {/* Input Section */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="mb-8"
      >
        <div className="relative">
          <Input
            placeholder="Ask the Assistant to generate mock data for your use case..."
            className="h-14 text-lg pr-14 border-2 border-slate-300 focus:border-indigo-500"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                startNewChat()
              }
            }}
          />
          <Button
            size="sm"
            className="absolute right-2 top-1/2 transform -translate-y-1/2 rounded-full bg-gradient-to-r from-indigo-600 to-blue-600"
            onClick={startNewChat}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </motion.div>

      {/* Action Buttons */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-12"
      >
        {[
          { icon: Paperclip, label: 'Start with a file', color: 'from-blue-500 to-blue-600' },
          { icon: Link2, label: 'Connect your data', color: 'from-green-500 to-green-600' },
          { icon: Box, label: 'Explore a dataset', color: 'from-purple-500 to-purple-600' },
          { icon: BarChart3, label: 'Analyze data', color: 'from-orange-500 to-orange-600' },
          { icon: RefreshCw, label: 'Generate data', color: 'from-indigo-500 to-indigo-600' }
        ].map((action, i) => (
          <motion.div
            key={i}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <Button
              variant="outline"
              className="h-20 flex flex-col items-center justify-center gap-2 border-2 hover:border-slate-400"
              onClick={startNewChat}
            >
              <div className={`w-8 h-8 rounded-lg bg-gradient-to-r ${action.color} flex items-center justify-center`}>
                <action.icon className="w-4 h-4 text-white" />
              </div>
              <span className="text-sm font-medium">{action.label}</span>
            </Button>
          </motion.div>
        ))}
      </motion.div>

      {/* Popular Datasets */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-slate-900">Popular datasets</h2>
          <Button variant="ghost" className="text-indigo-600 hover:text-indigo-700">
            View all
            <ChevronRight className="w-4 h-4 ml-1" />
          </Button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { title: 'E-commerce Transactions', description: 'Customer purchase patterns and product data', rows: '10K' },
            { title: 'Healthcare Records', description: 'Patient demographics and medical history', rows: '5K' },
            { title: 'Financial Data', description: 'Bank transactions and credit scores', rows: '15K' }
          ].map((dataset, i) => (
            <motion.div
              key={i}
              whileHover={{ scale: 1.02 }}
              className="bg-white rounded-xl border border-slate-200 p-6 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-r from-indigo-500 to-blue-500 flex items-center justify-center">
                  <Database className="w-5 h-5 text-white" />
                </div>
                <Badge variant="secondary">{dataset.rows} rows</Badge>
              </div>
              <h3 className="font-semibold text-slate-900 mb-2">{dataset.title}</h3>
              <p className="text-sm text-slate-600 mb-4">{dataset.description}</p>
              <Button size="sm" variant="outline" className="w-full">
                Use dataset
              </Button>
            </motion.div>
          ))}
        </div>
      </motion.div>
    </DashboardLayout>
  )
}
