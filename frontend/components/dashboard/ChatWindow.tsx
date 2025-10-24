'use client'

import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Sparkles, Download, Square, Edit3, Trash2, Paperclip, X, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import FileUpload from '@/components/FileUpload'
import DataTable from '@/components/DataTable'
import axios from 'axios'
import Papa from 'papaparse'
import { toast } from 'sonner'
import { createProject, recordUsage, getOrCreateActiveChat, listMessages, createMessage, updateMessage } from '@/lib/database'
import { uploadPublicFile } from '@/lib/storage'
import { useAuth } from '@/components/AuthProvider'
import { useSearchParams } from 'next/navigation'

interface Message {
  id: string
  type: 'user' | 'assistant'
  content: string
  data?: any
  timestamp: number
  isEditing?: boolean
}

interface ChatWindowProps {
  onDataGenerated: (data: any) => void
  onOriginalData: (data: any) => void
}

export default function ChatWindow({ onDataGenerated, onOriginalData }: ChatWindowProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [chatId, setChatId] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [inputText, setInputText] = useState('')
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')
  const [showFileUpload, setShowFileUpload] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const heroFileInputRef = useRef<HTMLInputElement>(null)
  const textAreaRef = useRef<HTMLTextAreaElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const searchParams = useSearchParams()
  const { user } = useAuth()

  // Load chat history from Supabase (supports chat id via query like ChatGPT)
  useEffect(() => {
    (async () => {
      try {
        const { isSupabaseConfigured } = await import('@/lib/supabase')
        const existingChatId = searchParams?.get('chat') || null
        const chat = isSupabaseConfigured
          ? (existingChatId ? { id: existingChatId } : await getOrCreateActiveChat())
          : { id: null as any }
        if (chat.id) setChatId(chat.id as string)
        const dbMessages = chat.id ? await listMessages(chat.id as string) : []
        if (dbMessages.length > 0) {
          setMessages(dbMessages as unknown as Message[])
        } else {
          const welcome: Message = {
            id: 'welcome',
            type: 'assistant',
            content: 'Hi! I\'m your AI synthetic data assistant. Upload a CSV file and I\'ll generate privacy-safe synthetic data for you. 🎲',
            timestamp: Date.now()
          }
          setMessages([welcome])
          if (chat.id) await createMessage(chat.id as string, welcome as any)
        }
      } catch (e) {
        // Fallback to in-memory
        setMessages([{
          id: 'welcome',
          type: 'assistant',
          content: 'Hi! I\'m your AI synthetic data assistant. Upload a CSV file and I\'ll generate privacy-safe synthetic data for you. 🎲',
          timestamp: Date.now()
        }])
      }
    })()
  }, [])

  // Reload when chat query param changes
  useEffect(() => {
    (async () => {
      try {
        const chatParam = searchParams?.get('chat') || null
        if (!chatParam) return
        setChatId(chatParam)
        const { isSupabaseConfigured } = await import('@/lib/supabase')
        const dbMessages = isSupabaseConfigured ? await listMessages(chatParam) : []
        if (dbMessages.length > 0) {
          setMessages(dbMessages as unknown as Message[])
        } else {
          setMessages([{
            id: 'welcome',
            type: 'assistant',
            content: 'Hi! I\'m your AI synthetic data assistant. Upload a CSV file and I\'ll generate privacy-safe synthetic data for you. 🎲',
            timestamp: Date.now()
          }])
        }
      } catch (_) {}
    })()
  }, [searchParams])

  // Persist messages to Supabase on changes (only for newly added messages via helpers elsewhere)

  const ensureChatId = async (): Promise<string | null> => {
    try {
      const { isSupabaseConfigured } = await import('@/lib/supabase')
      if (!isSupabaseConfigured) return null
      if (chatId) return chatId
      const chat = await getOrCreateActiveChat()
      setChatId(chat.id)
      return chat.id
    } catch (_) {
      return null
    }
  }

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  const addMessage = async (message: Omit<Message, 'timestamp'>) => {
    const newMessage: Message = {
      ...message,
      id: `${Date.now()}-${Math.random()}`, // Add random number to ensure uniqueness
      timestamp: Date.now()
    }
    setMessages(prev => [...prev, newMessage])
    setTimeout(scrollToBottom, 100)
    try {
      const { isSupabaseConfigured } = await import('@/lib/supabase')
      const cid = isSupabaseConfigured ? (chatId || await ensureChatId()) : null
      if (isSupabaseConfigured && cid) {
        await createMessage(cid, newMessage as any)
      }
    } catch (_) {
      // Ignore persistence error for UX
    }
  }

  const clearChatHistory = () => {
    setMessages([{
      id: '1',
      type: 'assistant',
      content: 'Hi! I\'m your AI synthetic data assistant. Upload a CSV file and I\'ll generate privacy-safe synthetic data for you. 🎲',
      timestamp: Date.now()
    }])
    toast.success('Chat history cleared')
  }

  const startEditing = (messageId: string, content: string) => {
    setEditingMessageId(messageId)
    setEditContent(content)
  }

  const saveEdit = async () => {
    if (editingMessageId) {
      setMessages(prev => prev.map(msg => 
        msg.id === editingMessageId 
          ? { ...msg, content: editContent, isEditing: false }
          : msg
      ))
      setEditingMessageId(null)
      setEditContent('')
      try {
        const { isSupabaseConfigured } = await import('@/lib/supabase')
        if (isSupabaseConfigured) {
          await updateMessage(editingMessageId, { content: editContent })
        }
      } catch (_) {}
    }
  }

  const cancelEdit = () => {
    setEditingMessageId(null)
    setEditContent('')
  }

  const stopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      setIsGenerating(false)
      toast.info('Generation stopped')
    }
  }

  const handleFileUpload = async (file: File) => {
    setUploadedFile(file)
    setShowFileUpload(false)
    
    // Add user message
    await addMessage({
      id: `${Date.now()}-${Math.random()}`,
      type: 'user',
      content: `📎 Uploaded: ${file.name}`
    })

    // Preview for CSV/TSV/TXT only; skip for PDF/others
    let rows: string[] = []
    const lowerName = (file.name || '').toLowerCase()
    const isTextTable = lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt')
    if (isTextTable) {
      const text = await file.text()
      const preview = Papa.parse<string[]>(text, { delimiter: ',', newline: '\n', preview: 6, skipEmptyLines: true }).data as unknown as string[][]
      rows = (preview || []).map((r: string[] | string) => Array.isArray(r) ? r.join(',') : String(r))
    }
    
    // Upload file to Supabase storage if configured
    let publicUrl: string | null = null
    try {
      const { isSupabaseConfigured } = await import('@/lib/supabase')
      const cid = await ensureChatId()
      if (isSupabaseConfigured && cid) {
        const bucket = process.env.NEXT_PUBLIC_SUPABASE_UPLOADS_BUCKET || 'uploads'
        const path = `chat-uploads/${user?.id || 'anon'}/${cid}/${Date.now()}-${file.name}`
        publicUrl = await uploadPublicFile(bucket, path, file, file.type || 'text/csv')
      }
    } catch (_) {
      // ignore upload error
    }

    await addMessage({
      id: `${Date.now()}-${Math.random()}`,
      type: 'assistant',
      content: `Great! I've received your file "${file.name}".${publicUrl ? '\n\nStored at: ' + publicUrl : ''}${rows.length ? '\n\nPreview:\n' + rows.join('\n') : ''}\n\nHow many synthetic rows would you like me to generate?`,
      data: publicUrl ? { fileUrl: publicUrl, fileName: file.name } : undefined
    })
  }

  const extractRequestedRows = (text: string): number | null => {
    const match = text.match(/(\d{1,6})\s*(rows?|records?|entries?)/i)
    if (match) return parseInt(match[1], 10)
    const justNumber = text.match(/\b(\d{1,6})\b/)
    if (justNumber) return parseInt(justNumber[1], 10)
    return null
  }

  const handleTextSubmit = async () => {
    if (!inputText.trim() && !uploadedFile) return

    let requestedRows: number | null = null

    if (inputText.trim()) {
      requestedRows = extractRequestedRows(inputText) || null
      addMessage({
        id: `${Date.now()}-${Math.random()}`,
        type: 'user',
        content: inputText
      })
      setInputText('')
    }

    if (uploadedFile) {
      if (!requestedRows) {
        await addMessage({ id: `${Date.now()}-${Math.random()}`, type: 'assistant', content: 'Please specify how many rows to generate (e.g., "generate 200 rows").' })
        return
      }
      await handleGenerate(requestedRows, inputText.trim() ? inputText : (messages.filter(m=>m.type==='user').slice(-1)[0]?.content || ''))
    } else if (requestedRows) {
      // Support prompt-only generation without file: create simple synthetic data
      setIsGenerating(true)
      const loadingMsgId = `${Date.now()}-${Math.random()}`
      addMessage({ id: loadingMsgId, type: 'assistant', content: `Generating ${requestedRows} rows from your prompt...` })
      try {
        const cols = ['id', 'name', 'value']
        const data = Array.from({ length: requestedRows }).map((_, i) => ({
          id: i + 1,
          name: `item_${i + 1}`,
          value: Math.floor(Math.random() * 1000)
        }))
        onDataGenerated({ data })
        setMessages(prev => prev.map(msg => msg.id === loadingMsgId ? { ...msg, content: `✅ Generated ${requestedRows} rows from your prompt.`, data: { data } } : msg))
      } catch (e: any) {
        setMessages(prev => prev.map(msg => msg.id === loadingMsgId ? { ...msg, content: '❌ Failed to generate data from prompt.' } : msg))
      } finally {
        setIsGenerating(false)
      }
    }
  }

  const handleGenerate = async (numRows: number = 100, promptText?: string) => {
    setIsGenerating(true)
    abortControllerRef.current = new AbortController()
    
    const loadingMsgId = `${Date.now()}-${Math.random()}`
    addMessage({
      id: loadingMsgId,
      type: 'assistant',
      content: `🤔 Analyzing your request...`
    })

    const startTime = Date.now()

    try {
      // Check if backend is reachable
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '')
      console.log('Attempting to connect to backend:', apiBase)

      // Quick health probe for chat; if unavailable, jump to fallback
      try {
        await axios.get(`${apiBase}/chat/health`, { timeout: 10000 })
      } catch (healthErr: any) {
        console.log('Chat health check failed, falling back to direct /generate:', healthErr.message)
        throw new Error('chat-unavailable')
      }
      
      // Use new /chat endpoint for conversational flow
      const cid = chatId || await ensureChatId()
      
      // Build message for agent
      let userMessage = promptText || inputText || ''
      if (uploadedFile && !userMessage) {
        userMessage = `Generate synthetic data from the uploaded file: ${uploadedFile.name}`
      }
      
      // Call LangChain agent /chat endpoint
      const response = await axios.post(
        `${apiBase}/chat`,
        {
          message: userMessage,
          session_id: cid || 'default'
        },
        {
          timeout: 180000, // 3 minutes for LLM + SDV processing
          signal: abortControllerRef.current.signal,
          withCredentials: false
        }
      )

      const agentResponse = response.data
      const processingTime = Date.now() - startTime
      
      // Agent response contains: { response: string, metadata: {...}, session_id: string }
      const assistantMessage = agentResponse.response || 'Generation complete!'
      const metadata = agentResponse.metadata || {}
      
      // If agent generated data, load it
      if (metadata.file_path) {
        toast.success('Synthetic data generated by AI agent!')
      }

      // Attempt to attach concrete data for download by invoking SDV /generate when needed
      let attachedData: any | null = null
      try {
        const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '')
        // Prefer the explicit numRows passed to handleGenerate; fall back to rows mentioned in assistant text
        const inferredRows = extractRequestedRows(assistantMessage) || numRows
        if ((uploadedFile || inferredRows) && !metadata.data) {
          const fd = new FormData()
          if (uploadedFile) fd.append('file', uploadedFile)
          if (inferredRows) fd.append('num_rows', String(inferredRows))
          const userMessage = (promptText || inputText || '').trim()
          if (userMessage) fd.append('prompt', userMessage)
          const gen = await axios.post(`${apiBase}/generate`, fd, { timeout: 180000 })
          attachedData = gen.data
          onDataGenerated(attachedData)
        }
      } catch (_) {
        // Non-fatal: chat response still returned; user can retry SDV generation
      }
      
      // Parse original data only for CSV/TSV/TXT if file was uploaded
      if (uploadedFile) {
        const lower = (uploadedFile.name || '').toLowerCase()
        if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
          const originalText = await uploadedFile.text()
          const originalParsed = Papa.parse(originalText, { header: true, skipEmptyLines: true })
          const originalRows = (originalParsed.data as any[]) || []
          onOriginalData(originalRows)
        } else {
          onOriginalData([])
        }
      }

      // Save project to Supabase (database + optional storage)
      try {
        const { isSupabaseConfigured } = await import('@/lib/supabase')
        if (isSupabaseConfigured && uploadedFile) {
          const project = await createProject({
            name: uploadedFile.name.replace(/\.\w+$/, ''),
            description: `AI-generated synthetic data`,
            original_file_name: uploadedFile.name,
            original_row_count: 0,
            synthetic_row_count: numRows,
            status: 'completed'
          })
          await recordUsage({
            project_id: project.id,
            rows_generated: numRows,
            processing_time_ms: processingTime
          })
        }
      } catch (dbError: any) {
        const message = dbError?.message || 'Failed to save project metadata'
        toast.error(message)
      }

      // Replace loading message with AI agent's response (attach data if present)
      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? {
              ...msg,
              content: assistantMessage,
              data: attachedData || metadata
            }
          : msg
      ))
      
      toast.success('AI agent responded!')
      
    } catch (error: any) {
      // Fallback to /generate when chat is unavailable or fails
      try {
        const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '')
        const fd = new FormData()
        if (uploadedFile) fd.append('file', uploadedFile)
        fd.append('num_rows', String(numRows))
        const userMessage = (promptText || inputText || '').trim()
        if (userMessage) fd.append('prompt', userMessage)

        const gen = await axios.post(`${apiBase}/generate`, fd, { timeout: 180000 })
        const synthetic = gen.data

        // Provide data to parent for rendering
        onDataGenerated(synthetic)

        // Update assistant message with SDV success
        setMessages(prev => prev.map(msg => 
          msg.id === loadingMsgId 
            ? {
                ...msg,
                content: `✅ Generated ${synthetic?.metadata?.rows_generated ?? numRows} rows using SDV.`,
                data: synthetic
              }
            : msg
        ))

        // Also push a dedicated assistant message with the dataset for clear visibility and download
        await addMessage({
          id: `${Date.now()}-${Math.random()}`,
          type: 'assistant',
          content: `Here is your generated dataset (${synthetic?.metadata?.rows_generated ?? numRows} rows). You can preview a few rows below or download the full CSV.`,
          data: synthetic
        })
        toast.success('Generated data using SDV fallback')
        return
      } catch (fallbackErr: any) {
        // If fallback also fails, show error
        if (fallbackErr.name === 'AbortError') {
          setMessages(prev => prev.filter(msg => msg.id !== loadingMsgId))
          return
        }
        let errorMessage = 'Failed to generate data'
        if (fallbackErr.response) {
          errorMessage = fallbackErr.response.data?.detail || fallbackErr.response.data?.message || `Server error: ${fallbackErr.response.status}`
        } else if (fallbackErr.request) {
          errorMessage = `Backend server timeout. The server may be processing your request. API URL: ${apiBase}`
        } else {
          errorMessage = fallbackErr.message || 'Network error occurred'
        }
        setMessages(prev => prev.map(msg => 
          msg.id === loadingMsgId 
            ? { ...msg, content: `❌ Error: ${errorMessage}` }
            : msg
        ))
        toast.error(errorMessage)
      }
    } finally {
      setIsGenerating(false)
      abortControllerRef.current = null
    }
  }

  const downloadCSV = (data: any) => {
    if (!data || !data.data) return
    
    const rows = data.data
    const headers = Object.keys(rows[0])
    const csv = [
      headers.join(','),
      ...rows.map((row: any) => headers.map(h => row[h]).join(','))
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'synthetic_data.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('Downloaded synthetic data')
  }

  const hasUserMessages = messages.some((m) => m.type === 'user')

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-slate-900">
      {!hasUserMessages ? (
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto py-12 px-6">
            <div className="relative rounded-3xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-900 dark:to-slate-800 p-10 md:p-14">
              <div className="absolute inset-0 pointer-events-none opacity-60">
                <div className="absolute -top-16 -left-10 w-72 h-72 bg-syntra-blue/20 rounded-full blur-3xl" />
                <div className="absolute -bottom-16 -right-10 w-72 h-72 bg-syntra-teal/20 rounded-full blur-3xl" />
              </div>
              <div className="relative">
                <div className="text-center mb-8">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-syntra text-white mb-4">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h1 className="text-3xl md:text-5xl font-bold mb-2">Data for Everyone</h1>
                </div>
                <div className="max-w-3xl mx-auto">
                  <div className="relative">
                    <textarea
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder="Ask the Assistant to analyze data for..."
                      className="w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 p-5 pr-12 text-base shadow-sm focus:outline-none focus:ring-2 focus:ring-syntra-blue min-h-[64px] resize-none"
                      rows={2}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault()
                          handleTextSubmit()
                        }
                      }}
                    />
                    {/* Hidden hero file input to support + icon upload */}
                    <input
                      ref={heroFileInputRef}
                      type="file"
                      accept=".csv,.tsv,.txt,.json,.xls,.xlsx,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                      className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); if (heroFileInputRef.current) heroFileInputRef.current.value = '' }}
                    />
                    <button
                      className="absolute right-3 bottom-3 rounded-full p-2 bg-slate-900 text-white dark:bg-slate-800 hover:opacity-90"
                      onClick={() => heroFileInputRef.current?.click()}
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                <div className="mt-6 text-center text-slate-600 dark:text-slate-400">
                  Attach a file anytime using the paperclip below, then ask e.g. "generate 200 rows".
                </div>
                  {showFileUpload && (
                    <div className="mt-6">
                      <FileUpload onFileSelect={handleFileUpload} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-y-auto" onDragOver={(e) => { e.preventDefault() }} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) handleFileUpload(f) }}>
            <div className="max-w-3xl mx-auto px-4 py-6 space-y-6">
              <AnimatePresence>
                {messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -20 }}
                    className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`max-w-2xl ${msg.type === 'user' ? 'ml-auto' : 'mr-auto'}`}>
                      <div className={`rounded-2xl p-4 ${msg.type === 'user' ? 'bg-gradient-syntra text-white' : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700'}`}>
                        <div className="flex items-start gap-3">
                          {msg.type === 'assistant' && (
                            <div className="w-8 h-8 rounded-full bg-gradient-syntra flex items-center justify-center flex-shrink-0">
                              <Sparkles className="w-4 h-4 text-white" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            {editingMessageId === msg.id ? (
                              <div className="space-y-2">
                                <textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} className="w-full p-2 border rounded-lg resize-none" rows={3} />
                                <div className="flex gap-2">
                                  <Button size="sm" onClick={saveEdit}>Save</Button>
                                  <Button size="sm" variant="outline" onClick={cancelEdit}>Cancel</Button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <p className="whitespace-pre-wrap">{msg.content}</p>
                                {msg.data && (
                                  <div className="mt-4">
                                    <DataTable data={msg.data.data?.slice(0, 5) || []} />
                                    <Button onClick={() => downloadCSV(msg.data)} className="mt-4 rounded-full" size="sm">
                                      <Download className="w-4 h-4 mr-2" />
                                      Download CSV
                                    </Button>
                                  </div>
                                )}
                                {msg.type === 'user' && (
                                  <div className="flex gap-1 mt-2">
                                    <Button size="sm" variant="ghost" onClick={() => startEditing(msg.id, msg.content)} className="opacity-0 group-hover:opacity-100 transition-opacity">
                                      <Edit3 className="w-3 h-3" />
                                    </Button>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {isGenerating && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center justify-center gap-2 text-slate-600 dark:text-slate-400 py-4">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 rounded-full bg-syntra-blue animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 rounded-full bg-syntra-blue animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 rounded-full bg-syntra-blue animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <span className="text-sm">AI is generating...</span>
                  <Button onClick={stopGeneration} size="sm" variant="outline" className="ml-4">
                    <Square className="w-3 h-3 mr-1" />
                    Stop
                  </Button>
                </motion.div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>
          <div className="sticky bottom-0 border-t border-slate-200 dark:border-slate-800 p-4 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
            <div className="max-w-3xl mx-auto">
              {showFileUpload && (
                <div className="mb-4">
                  <FileUpload onFileSelect={handleFileUpload} />
                </div>
              )}
              <div className="flex items-end gap-2 p-3 border border-slate-300 dark:border-slate-700 rounded-2xl bg-white dark:bg-slate-800">
                <div className="flex-1">
                  <textarea
                    ref={textAreaRef}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Ask me to generate synthetic data or upload a CSV file..."
                    className="w-full resize-none border-none outline-none bg-transparent text-slate-900 dark:text-slate-100 placeholder-slate-500"
                    rows={1}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        handleTextSubmit()
                      }
                    }}
                    onInput={(e) => {
                      const ta = e.currentTarget
                      ta.style.height = 'auto'
                      ta.style.height = Math.min(200, ta.scrollHeight) + 'px'
                    }}
                  />
                </div>
                <div className="flex items-center gap-1">
                  <input id="chat-file-input" ref={fileInputRef} type="file" accept=".csv,.tsv,.txt,.json,.xls,.xlsx,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFileUpload(f); if (fileInputRef.current) fileInputRef.current.value = '' }} />
                  <Button onClick={() => { if (fileInputRef.current) { fileInputRef.current.click() } else { const el = document.getElementById('chat-file-input') as HTMLInputElement | null; el?.click() } }} size="sm" variant="ghost" className="p-2" title="Attach file"><Paperclip className="w-4 h-4" /></Button>
                  <Button onClick={handleTextSubmit} disabled={!inputText.trim() && !uploadedFile} size="sm" className="rounded-full bg-gradient-syntra hover:bg-gradient-syntra-hover">
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              {uploadedFile && (
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-100 dark:bg-slate-700 rounded-lg">
                    <span className="text-sm">📎 {uploadedFile.name}</span>
                    <Button onClick={() => setUploadedFile(null)} size="sm" variant="ghost" className="p-1 h-auto">
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                  <span className="text-sm text-slate-600 dark:text-slate-400">Type e.g. "generate 200 rows" and press Enter.</span>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
