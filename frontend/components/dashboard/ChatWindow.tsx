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
  intent?: any
  error?: boolean
  showFallbackOption?: boolean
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
  const [uploadedFileUrl, setUploadedFileUrl] = useState<string | null>(null)
  const [uploadedDatasetId, setUploadedDatasetId] = useState<string | null>(null)
  const [inputText, setInputText] = useState('')
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')
  const [showFileUpload, setShowFileUpload] = useState(false)
  const [systemStatus, setSystemStatus] = useState<{status: string, issues: string[]} | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const heroFileInputRef = useRef<HTMLInputElement>(null)
  const textAreaRef = useRef<HTMLTextAreaElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const searchParams = useSearchParams()
  const { user } = useAuth()

  // Check system status on mount
  useEffect(() => {
    (async () => {
      try {
        const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '')
        const response = await axios.get(`${apiBase}/chat/diagnose`, { timeout: 5000 })
        setSystemStatus({
          status: response.data.status || 'unknown',
          issues: response.data.issues || []
        })
      } catch (e) {
        setSystemStatus({
          status: 'unknown',
          issues: ['Unable to reach backend']
        })
      }
    })()
  }, [])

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
            content: 'Hi! I\'m your AI synthetic data assistant. I can help you generate privacy-safe synthetic data. 🎲\n\nYou can:\n- Describe what kind of data you need (e.g., "Generate 1000 healthcare records with patient info")\n- Upload a CSV file and ask me to generate similar synthetic data\n- Ask questions about synthetic data generation\n\nWhat would you like to create?',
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
          content: 'Hi! I\'m your AI synthetic data assistant. I can help you generate privacy-safe synthetic data. 🎲\n\nYou can:\n- Describe what kind of data you need (e.g., "Generate 1000 healthcare records with patient info")\n- Upload a CSV file and ask me to generate similar synthetic data\n- Ask questions about synthetic data generation\n\nWhat would you like to create?',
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
      content: 'Hi! I\'m your AI synthetic data assistant. I can help you generate privacy-safe synthetic data. 🎲\n\nYou can:\n- Describe what kind of data you need (e.g., "Generate 1000 healthcare records with patient info")\n- Upload a CSV file and ask me to generate similar synthetic data\n- Ask questions about synthetic data generation\n\nWhat would you like to create?',
      timestamp: Date.now()
    }])
    setUploadedFile(null)
    setUploadedFileUrl(null)
    setUploadedDatasetId(null)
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
    let uploadFailed = false
    try {
      const { isSupabaseConfigured } = await import('@/lib/supabase')
      const cid = await ensureChatId()
      if (isSupabaseConfigured && cid) {
        const bucket = process.env.NEXT_PUBLIC_SUPABASE_UPLOADS_BUCKET || 'uploads'
        const path = `chat-uploads/${user?.id || 'anon'}/${cid}/${Date.now()}-${file.name}`
        publicUrl = await uploadPublicFile(bucket, path, file, file.type || 'text/csv')
      }
    } catch (error) {
      // Supabase upload failed - will fallback to direct upload
      uploadFailed = true
      console.warn('Supabase upload failed, will use direct upload fallback:', error)
    }
    
    // Fallback: If Supabase upload failed, upload directly to backend
    if (uploadFailed && !publicUrl) {
      try {
        const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '')
        const cid = await ensureChatId()
        const formData = new FormData()
        formData.append('file', file)
        formData.append('session_id', cid || 'default')
        
        const uploadResponse = await axios.post(`${apiBase}/upload`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 30000
        })
        
        // Direct upload succeeded - store dataset_id for subsequent chat requests
        if (uploadResponse.data?.dataset_id) {
          setUploadedDatasetId(uploadResponse.data.dataset_id)
          console.log('Direct upload successful, dataset_id:', uploadResponse.data.dataset_id)
          toast.info('File uploaded directly to backend (Supabase Storage unavailable)')
        }
      } catch (directUploadError) {
        console.error('Direct upload also failed:', directUploadError)
        toast.error('File upload failed. Please try again.')
      }
    }

    // Store file URL for use in chat requests
    if (publicUrl) {
      setUploadedFileUrl(publicUrl)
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

    // Always send prompts to /chat endpoint for conversational flow
    const userMessage = inputText.trim() || (uploadedFile ? `Generate synthetic data from the uploaded file: ${uploadedFile.name}` : '')
    
    if (userMessage) {
      // Add user message to chat
      await addMessage({
        id: `${Date.now()}-${Math.random()}`,
        type: 'user',
        content: userMessage
      })
      setInputText('')
      
      // Route to chat endpoint (which will handle all scenarios)
      await handleChatRequest(userMessage)
    }
  }

  const handleChatRequest = async (userMessage: string) => {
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
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '')
      console.log('Attempting to connect to backend:', apiBase)

      // Check health first
      let healthStatus = 'unknown'
      try {
        const healthResponse = await axios.get(`${apiBase}/chat/health`, { timeout: 10000 })
        healthStatus = healthResponse.data.status || 'unknown'
        if (healthStatus === 'degraded') {
          const issues = healthResponse.data.issues || []
          toast.warning(`System status: degraded. Issues: ${issues.join(', ')}`)
        }
      } catch (healthErr: any) {
        console.log('Chat health check failed:', healthErr.message)
        toast.error('Backend chat service unavailable. Please check server status.')
        throw new Error('chat-unavailable')
      }
      
      // Use /chat endpoint for conversational flow
      const cid = chatId || await ensureChatId()
      
      // Skip streaming for now, use regular POST directly (faster and more reliable)
      let useStreaming = false
      let assistantMessage = ''
      let metadata: any = {}
      
      if (false) {  // Streaming disabled - use regular POST
        // Attempt SSE streaming
        const streamUrl = `${apiBase}/chat/stream?session_id=${encodeURIComponent(cid || 'default')}&q=${encodeURIComponent(userMessage)}`
        const eventSource = new EventSource(streamUrl)
        
        let accumulatedContent = ''
        
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            eventSource.close()
            reject(new Error('Stream timeout'))
          }, 180000)
          
          eventSource.onmessage = (event) => {
            // SSE sends data as text - append directly
            accumulatedContent += event.data
            // Update message progressively
            setMessages(prev => prev.map(msg => 
              msg.id === loadingMsgId 
                ? { ...msg, content: accumulatedContent || '🤔 Analyzing your request...' }
                : msg
            ))
          }
          
          eventSource.onerror = (err) => {
            clearTimeout(timeout)
            eventSource.close()
            // If we have content, resolve with it; otherwise reject
            if (accumulatedContent) {
              assistantMessage = accumulatedContent
              resolve()
            } else {
              reject(new Error('Stream error'))
            }
          }
          
          // Listen for stream end (when readyState becomes CLOSED)
          const checkStreamEnd = setInterval(() => {
            if (eventSource.readyState === EventSource.CLOSED) {
              clearInterval(checkStreamEnd)
              clearTimeout(timeout)
              assistantMessage = accumulatedContent || 'I received your message.'
              resolve()
            }
          }, 100)
          
          // Safety timeout
          setTimeout(() => {
            clearInterval(checkStreamEnd)
            clearTimeout(timeout)
            eventSource.close()
            assistantMessage = accumulatedContent || 'I received your message.'
            resolve()
          }, 180000) // Max 3 minutes
        })
      }
        
      // Use regular POST (streaming disabled for reliability)
      console.log('Using regular POST endpoint')
      useStreaming = false
      
      // Include file_url or dataset_id if a file was uploaded
      const requestBody: { message: string; session_id: string; file_url?: string; dataset_id?: string } = {
        message: userMessage,
        session_id: cid || 'default'
      }
      
      // If we have an uploaded file URL (Supabase Storage), include it in the request
      if (uploadedFileUrl) {
        requestBody.file_url = uploadedFileUrl
      }
      
      // If we have a dataset_id (from direct upload), include it in the request
      if (uploadedDatasetId) {
        requestBody.dataset_id = uploadedDatasetId
      }
      
      const response = await axios.post(
          `${apiBase}/chat`,
          requestBody,
          {
            timeout: 180000, // 3 minutes for LLM + SDV processing
            signal: abortControllerRef.current.signal,
            withCredentials: false
          }
        )

      const agentResponse = response.data
      assistantMessage = agentResponse.response || 'I received your message.'
      metadata = agentResponse.metadata || {}
      
      // Check for degraded response and notify user
      if (metadata.degraded || metadata.warning) {
        const warningMsg = metadata.warning || 'Service is running in degraded mode. Some features may be limited.'
        toast.warning(warningMsg, {
          duration: 6000,
          description: 'Data may not persist across sessions.'
        })
      }
      
      const processingTime = Date.now() - startTime
      
      // Check if data was generated (has file_path or dataset_id in metadata)
      const hasGeneratedData = metadata.file_path || metadata.dataset_id
      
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

      // If agent generated data, fetch and display it
      let dataPackage: any = null
      if (hasGeneratedData) {
        console.log('🎉 Data generated! Metadata:', metadata)
        console.log('🔍 File path from metadata:', metadata.file_path)
        console.log('🔍 Dataset ID from metadata:', metadata.dataset_id)
        toast.success('Synthetic data generated by AI agent!')
        
        // Fetch the generated CSV data to display
        try {
          const fileUrl = metadata.file_path
          console.log('📂 File URL:', fileUrl)
          if (fileUrl) {
            // Convert relative path to full URL
            const fullUrl = fileUrl.startsWith('http') ? fileUrl : `${apiBase}${fileUrl.startsWith('/') ? '' : '/'}${fileUrl}`
            console.log('🌐 Fetching generated data from:', fullUrl)
            
            const csvResponse = await axios.get(fullUrl, { 
              responseType: 'text',
              timeout: 10000 
            })
            const csvText = csvResponse.data
            console.log('📥 CSV Response length:', csvText.length, 'characters')
            
            // Parse CSV
            const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true })
            const generatedRows = (parsed.data as any[]) || []
            
            console.log(`✅ Loaded ${generatedRows.length} generated rows with ${generatedRows[0] ? Object.keys(generatedRows[0]).length : 0} columns`)
            console.log('📊 First row sample:', generatedRows[0])
            console.log('📊 Column names:', generatedRows[0] ? Object.keys(generatedRows[0]) : [])
            
            // Create data package with actual CSV rows
            dataPackage = {
              data: generatedRows,
              metadata: {
                rows_generated: generatedRows.length,
                columns: generatedRows[0] ? Object.keys(generatedRows[0]) : [],
                file_path: fileUrl,
                dataset_id: metadata.dataset_id,
                model_used: metadata.model_used
              }
            }
            console.log('📦 dataPackage created:', { 
              hasData: !!dataPackage, 
              rowCount: dataPackage.data.length,
              columnCount: dataPackage.data[0] ? Object.keys(dataPackage.data[0]).length : 0
            })
            console.log('📦 Full dataPackage structure:', JSON.stringify({
              dataLength: dataPackage.data.length,
              metadataKeys: Object.keys(dataPackage.metadata)
            }))
            onDataGenerated(dataPackage)
            
            // Also show a more prominent success message
            toast.success(`✅ ${generatedRows.length} rows generated successfully!`, {
              duration: 5000
            })
          } else {
            console.error('❌ No file_path in metadata!')
          }
        } catch (fetchErr: any) {
          console.error('❌ Failed to fetch generated data:', fetchErr)
          console.error('❌ Error details:', {
            status: fetchErr.response?.status,
            statusText: fetchErr.response?.statusText,
            data: fetchErr.response?.data,
            message: fetchErr.message
          })
          toast.error('Data was generated but could not be loaded for preview')
        }
      }

      console.log('🎯 About to set message with dataPackage:', { 
        hasDataPackage: !!dataPackage, 
        hasDataArray: dataPackage?.data?.length > 0,
        dataLength: dataPackage?.data?.length,
        messagePreview: assistantMessage.substring(0, 50) + '...'
      })

      // Replace loading message with AI agent's response
      // Attach dataPackage (with actual CSV data) to the message for display
      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? {
              ...msg,
              content: assistantMessage,
              data: dataPackage || (hasGeneratedData ? metadata : undefined),
              // Store intent info for conditional button display
              intent: metadata.intent
            }
          : msg
      ))
      
      console.log('✅ Message updated. Checking messages state...')
      setTimeout(() => {
        // Check if message was properly set with data
        const updatedMsg = messages.find(m => m.id === loadingMsgId)
        console.log('🔍 Updated message check:', {
          found: !!updatedMsg,
          hasData: !!updatedMsg?.data,
          hasDataData: !!updatedMsg?.data?.data,
          dataLength: updatedMsg?.data?.data?.length
        })
      }, 100)
      
      toast.success('AI agent responded!')
      
    } catch (error: any) {
      if (error.name === 'AbortError') {
        setMessages(prev => prev.filter(msg => msg.id !== loadingMsgId))
        return
      }
      
      let errorMessage = 'Failed to process your message'
      let showFallbackOption = false
      
      if (error.message === 'chat-unavailable') {
        errorMessage = 'Chat service is unavailable. The backend may be down or misconfigured.'
        showFallbackOption = true
      } else if (error.response) {
        errorMessage = error.response.data?.detail || error.response.data?.message || `Server error: ${error.response.status}`
        // If it's a 500, might be LLM issue, offer fallback
        if (error.response.status === 500) {
          showFallbackOption = true
        }
      } else if (error.request) {
        errorMessage = 'Backend server timeout or unreachable. Please check if the server is running.'
        showFallbackOption = true
      } else {
        errorMessage = error.message || 'Network error occurred'
      }
      
      // Update error message
      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? { 
              ...msg, 
              content: `❌ Error: ${errorMessage}${showFallbackOption ? '\n\nYou can try using direct SDV generation as a fallback.' : ''}`,
              error: true,
              showFallbackOption
            }
          : msg
      ))
      toast.error(errorMessage)
    } finally {
      setIsGenerating(false)
      abortControllerRef.current = null
    }
  }

  const handleGenerateDirect = async (numRows: number = 100, promptText?: string) => {
    // Direct SDV generation fallback (called explicitly by user)
    setIsGenerating(true)
    abortControllerRef.current = new AbortController()
    
    const loadingMsgId = `${Date.now()}-${Math.random()}`
    addMessage({
      id: loadingMsgId,
      type: 'assistant',
      content: `Generating ${numRows} rows using SDV...`
    })

    try {
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '')
      const fd = new FormData()
      if (uploadedFile) fd.append('file', uploadedFile)
      fd.append('num_rows', String(numRows))
      const userMessage = (promptText || inputText || '').trim()
      if (userMessage) fd.append('prompt', userMessage)

      const gen = await axios.post(`${apiBase}/generate`, fd, { 
        timeout: 180000,
        signal: abortControllerRef.current.signal 
      })
      const synthetic = gen.data

      onDataGenerated(synthetic)

      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? {
              ...msg,
              content: `✅ Generated ${synthetic?.metadata?.rows_generated ?? numRows} rows using SDV.`,
              data: synthetic
            }
          : msg
      ))

      toast.success('Data generated successfully')
    } catch (err: any) {
      if (err.name === 'AbortError') {
        setMessages(prev => prev.filter(msg => msg.id !== loadingMsgId))
        return
      }
      const errorMsg = err.response?.data?.detail || err.message || 'Generation failed'
      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? { ...msg, content: `❌ Error: ${errorMsg}` }
          : msg
      ))
      toast.error(errorMsg)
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
          {/* System Status Indicator */}
          {systemStatus && systemStatus.status !== 'ok' && (
            <div className="border-b border-slate-200 dark:border-slate-800 bg-yellow-50 dark:bg-yellow-900/20 px-4 py-2">
              <div className="max-w-3xl mx-auto">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-semibold">⚠️ System Status: {systemStatus.status}</span>
                  {systemStatus.issues.length > 0 && (
                    <span className="text-slate-600 dark:text-slate-400">
                      Issues: {systemStatus.issues.join(', ')}
                    </span>
                  )}
                  {systemStatus.issues.some((i: string) => i.includes('OPENAI_API_KEY')) && (
                    <span className="text-xs text-slate-500 dark:text-slate-500">
                      Tip: Set OPENAI_API_KEY in backend/.env
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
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
                                {msg.type === 'assistant' && (() => {
                                  console.log('🔍 Checking assistant message for data display:', {
                                    msgId: msg.id,
                                    hasData: !!msg.data,
                                    dataKeys: msg.data ? Object.keys(msg.data) : [],
                                    hasDataData: !!msg.data?.data,
                                    dataDataLength: msg.data?.data?.length,
                                    firstCheck: !!(msg.data && msg.data.data)
                                  })
                                  return null
                                })()}
                                {msg.data && msg.data.data && (
                                  <div className="mt-4 space-y-4">
                                    {console.log('✅ RENDERING DATA TABLE with rows:', msg.data.data.length)}
                                    <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                                      <div className="flex items-center justify-between mb-3">
                                        <div>
                                          <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Generated Data</h4>
                                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                            {msg.data.data.length} rows × {msg.data.data[0] ? Object.keys(msg.data.data[0]).length : 0} columns
                                          </p>
                                        </div>
                                        <Button onClick={() => downloadCSV(msg.data)} className="rounded-full" size="sm">
                                          <Download className="w-4 h-4 mr-2" />
                                          Download CSV
                                        </Button>
                                      </div>
                                      <div className="max-h-96 overflow-auto">
                                        <DataTable data={msg.data.data || []} />
                                      </div>
                                    </div>
                                  </div>
                                )}
                                {/* Show "Generate dataset" button when agent suggests generation is ready */}
                                {msg.type === 'assistant' && msg.intent?.action === 'generate' && !msg.data && msg.intent?.num_rows && (
                                  <div className="mt-4">
                                    <Button 
                                      onClick={() => {
                                        const rows = msg.intent.num_rows || 100
                                        const prompt = messages.find(m => m.type === 'user' && m.timestamp < msg.timestamp)?.content || ''
                                        handleGenerateDirect(rows, prompt)
                                      }} 
                                      className="rounded-full bg-gradient-syntra hover:bg-gradient-syntra-hover" 
                                      size="sm"
                                    >
                                      <Sparkles className="w-4 h-4 mr-2" />
                                      Generate Dataset ({msg.intent.num_rows} rows)
                                    </Button>
                                  </div>
                                )}
                                {/* Show fallback option if chat failed */}
                                {msg.error && msg.showFallbackOption && uploadedFile && (
                                  <div className="mt-4">
                                    <Button 
                                      onClick={() => {
                                        const rows = extractRequestedRows(messages.find(m => m.type === 'user' && m.timestamp < msg.timestamp)?.content || '') || 100
                                        const prompt = messages.find(m => m.type === 'user' && m.timestamp < msg.timestamp)?.content || ''
                                        handleGenerateDirect(rows, prompt)
                                      }} 
                                      variant="outline" 
                                      size="sm"
                                    >
                                      Run SDV Directly (Fallback)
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
                    placeholder="Ask me anything about synthetic data generation or describe what data you need..."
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
                    <Button onClick={() => { setUploadedFile(null); setUploadedDatasetId(null); }} size="sm" variant="ghost" className="p-1 h-auto">
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                  <span className="text-sm text-slate-600 dark:text-slate-400">Ask me to generate synthetic data similar to this file.</span>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
