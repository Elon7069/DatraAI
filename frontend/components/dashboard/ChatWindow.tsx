'use client'

import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send, Sparkles, Download, Square, Edit3, Trash2, Paperclip, X, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import FileUpload from '@/components/FileUpload'
import DataTable from '@/components/DataTable'
import ValidationPanel, { ValidationReport } from '@/components/ValidationPanel'
import BiasPanel, { BiasReport } from '@/components/BiasPanel'
import Papa from 'papaparse'
import { toast } from 'sonner'
import { createProject, recordUsage, getOrCreateActiveChat, listMessages, createMessage, updateMessage } from '@/lib/database'
import { uploadPublicFile } from '@/lib/storage'
import { useAuth } from '@/components/AuthProvider'
import { useSearchParams } from 'next/navigation'
import { apiService, ApiError } from '@/lib/api'
import { useJobPolling } from '@/hooks/useJobPolling'
import { supabase } from '@/lib/supabase'

interface Message {
  id: string
  type: 'user' | 'assistant'
  content: string
  data?: any
  timestamp: number
  isEditing?: boolean
<<<<<<< HEAD
  job_id?: string
  dataset_id?: string
=======
  intent?: any
  error?: boolean
  showFallbackOption?: boolean
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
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
<<<<<<< HEAD
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
=======
  const [systemStatus, setSystemStatus] = useState<{status: string, issues: string[]} | null>(null)
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
  const messagesEndRef = useRef<HTMLDivElement>(null)
  
  // Use job polling hook
  const { poll: pollJob, stopPolling, jobStatus, jobData } = useJobPolling()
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
<<<<<<< HEAD
            content: 'Hi! 👋 I\'m Datra AI, your synthetic data assistant.\n\nI can help you:\n• Generate privacy-safe synthetic data\n• Upload CSV files and create similar datasets\n• Create data from scratch based on your needs\n\nFeel free to start by saying "hi", asking "what can you do?", or uploading a file! 😊',
=======
            content: 'Hi! I\'m your AI synthetic data assistant. I can help you generate privacy-safe synthetic data. 🎲\n\nYou can:\n- Describe what kind of data you need (e.g., "Generate 1000 healthcare records with patient info")\n- Upload a CSV file and ask me to generate similar synthetic data\n- Ask questions about synthetic data generation\n\nWhat would you like to create?',
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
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
<<<<<<< HEAD
          content: 'Hi! 👋 I\'m Datra AI, your synthetic data assistant.\n\nI can help you:\n• Generate privacy-safe synthetic data\n• Upload CSV files and create similar datasets\n• Create data from scratch based on your needs\n\nFeel free to start by saying "hi", asking "what can you do?", or uploading a file! 😊',
=======
          content: 'Hi! I\'m your AI synthetic data assistant. I can help you generate privacy-safe synthetic data. 🎲\n\nYou can:\n- Describe what kind of data you need (e.g., "Generate 1000 healthcare records with patient info")\n- Upload a CSV file and ask me to generate similar synthetic data\n- Ask questions about synthetic data generation\n\nWhat would you like to create?',
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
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
        const jobParam = searchParams?.get('job') || null
        
        if (chatParam) {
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
        }
        
        // If job_id is in URL, load job details and show in chat
        if (jobParam) {
          try {
            const jobStatus = await apiService.getJobStatus(jobParam)
            const completionMessage = formatJobCompletionMessage(jobStatus)
            
            // Add or update message with job details
            setMessages(prev => {
              const existingIndex = prev.findIndex(msg => msg.job_id === jobParam)
              const jobMessage: Message = {
                id: existingIndex >= 0 ? prev[existingIndex].id : `${Date.now()}-${Math.random()}`,
                type: 'assistant',
                content: completionMessage,
                timestamp: Date.now(),
                job_id: jobParam,
                data: {
                  job_status: jobStatus,
                  download_url: jobStatus.download_url || jobStatus.tables?.[0]?.download_url,
                  validation: jobStatus.validation,
                  bias_report: jobStatus.bias_report
                }
              }
              
              if (existingIndex >= 0) {
                const updated = [...prev]
                updated[existingIndex] = jobMessage
                return updated
              } else {
                return [...prev, jobMessage]
              }
            })
          } catch (err) {
            console.error('Failed to load job:', err)
            toast.error('Failed to load job details')
          }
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
        
        // Update chat title if this is the first user message
        if (message.type === 'user') {
          const { upsertChatMeta } = await import('@/lib/database')
          // Generate title from first user message
          const title = message.content.substring(0, 50).trim() + (message.content.length > 50 ? '...' : '')
          await upsertChatMeta(cid, { title })
        }
        
        // Emit event to refresh sidebar after any message
        window.dispatchEvent(new CustomEvent('chatUpdated'))
      }
    } catch (_) {
      // Ignore persistence error for UX
    }
  }

  const clearChatHistory = () => {
    setMessages([{
      id: '1',
      type: 'assistant',
<<<<<<< HEAD
      content: 'Hi! 👋 I\'m Datra AI, your synthetic data assistant.\n\nI can help you:\n• Generate privacy-safe synthetic data\n• Upload CSV files and create similar datasets\n• Create data from scratch based on your needs\n\nFeel free to start by saying "hi", asking "what can you do?", or uploading a file! 😊',
=======
      content: 'Hi! I\'m your AI synthetic data assistant. I can help you generate privacy-safe synthetic data. 🎲\n\nYou can:\n- Describe what kind of data you need (e.g., "Generate 1000 healthcare records with patient info")\n- Upload a CSV file and ask me to generate similar synthetic data\n- Ask questions about synthetic data generation\n\nWhat would you like to create?',
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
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
    }
    stopPolling()
    setIsGenerating(false)
    toast.info('Generation stopped')
  }

  const handleFileUpload = async (file: File) => {
    // Runtime type check: MUST be a File instance
    if (!(file instanceof File)) {
      console.error('handleFileUpload Error: Expected File instance, got:', typeof file, file)
      toast.error('Upload Error: Invalid file type. Please select a file from your device.')
      return
    }

    // Debug logging to confirm correct type
    console.debug('File object:', {
      type: file.constructor.name,
      name: file.name,
      size: file.size,
      lastModified: file.lastModified,
      isFile: file instanceof File
    })

    setUploadedFile(file)
    setShowFileUpload(false)
    
    // Add user message
    await addMessage({
      id: `${Date.now()}-${Math.random()}`,
      type: 'user',
      content: `📎 Uploaded: ${file.name}`
    })

<<<<<<< HEAD
=======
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
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
    try {
      setIsGenerating(true)
      
      // Step 1: Get Supabase session token
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session?.user) {
        throw new Error('Please sign in to upload files')
      }
<<<<<<< HEAD
      
      const user = session.user
      
      // Step 2: Generate storage path: ${user.id}/${crypto.randomUUID()}/${file.name}
      const filePath = `${user.id}/${crypto.randomUUID()}/${file.name}`
      
      // Step 3: Upload directly to Supabase Storage bucket "datasets"
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('datasets')
        .upload(filePath, file, {
          upsert: true,
          contentType: file.type,
        })
      
      if (uploadError) {
        throw new Error(`Storage upload failed: ${uploadError.message}`)
      }
      
      // Step 4: Call /register-dataset endpoint with metadata (NOT the file)
      const registerResponse = await apiService.registerDataset(file.name, filePath)
      
      if (registerResponse?.dataset_id) {
        setActiveDatasetId(registerResponse.dataset_id)
        
        // Preview for CSV/TSV/TXT only
        let rows: string[] = []
        const lowerName = (file.name || '').toLowerCase()
        const isTextTable = lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt')
        if (isTextTable) {
          const text = await file.text()
          const preview = Papa.parse<string[]>(text, { delimiter: ',', newline: '\n', preview: 6, skipEmptyLines: true }).data as unknown as string[][]
          rows = (preview || []).map((r: string[] | string) => Array.isArray(r) ? r.join(',') : String(r))
        }

        await addMessage({
          id: `${Date.now()}-${Math.random()}`,
          type: 'assistant',
          content: `✅ Great! I've uploaded and analyzed your file "${file.name}".${rows.length ? '\n\nPreview:\n' + rows.join('\n') : ''}\n\nI found ${registerResponse.rows || 0} rows and ${registerResponse.columns?.length || 0} columns. How many synthetic rows would you like me to generate?`,
          dataset_id: registerResponse.dataset_id,
          data: { 
            dataset: {
              id: registerResponse.dataset_id,
              rows: registerResponse.rows,
              cols: registerResponse.columns?.length || 0,
              columns: registerResponse.columns
            },
            preview: rows 
          }
        })

        // Also parse original data for display
        if (isTextTable) {
          const originalText = await file.text()
          const originalParsed = Papa.parse(originalText, { header: true, skipEmptyLines: true })
          const originalRows = (originalParsed.data as any[]) || []
          onOriginalData(originalRows)
        }
      } else {
        throw new Error('Register response missing dataset ID')
      }
    } catch (error: any) {
      console.error('File upload error:', error)
      const errorMsg = error instanceof ApiError ? error.message : error.message || 'Failed to upload file'
      await addMessage({
        id: `${Date.now()}-${Math.random()}`,
        type: 'assistant',
        content: `❌ Failed to upload file: ${errorMsg}\n\nPlease try again or contact support if the issue persists.`
      })
      toast.error('Failed to upload file')
    } finally {
      setIsGenerating(false)
    }
=======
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
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
  }

  const extractRequestedRows = (text: string): number | null => {
    const match = text.match(/(\d{1,6})\s*(rows?|records?|entries?)/i)
    if (match) return parseInt(match[1], 10)
    const justNumber = text.match(/\b(\d{1,6})\b/)
    if (justNumber) return parseInt(justNumber[1], 10)
    return null
  }

  const isCasualConversation = (text: string): boolean => {
    const lowerText = text.toLowerCase().trim()
    
    // Common greetings and casual phrases
    const casualPatterns = [
      /^(hi|hello|hey|greetings|good morning|good afternoon|good evening)$/,
      /^how are you(\?)?$/,
      /^what('s| is) up(\?)?$/,
      /^how('s| is) it going(\?)?$/,
      /^nice to meet you$/,
      /^thanks?( you)?$/,
      /^thank you$/,
      /^ok(ay)?$/,
      /^yes$/,
      /^no$/,
      /^sure$/,
      /^great$/,
      /^cool$/,
      /^awesome$/,
      /^perfect$/,
      /^bye$/,
      /^goodbye$/,
      /^see you$/,
      /^what can you do(\?)?$/,
      /^who are you(\?)?$/,
      /^help$/
    ]
    
    // Check if message matches casual patterns
    for (const pattern of casualPatterns) {
      if (pattern.test(lowerText)) {
        return true
      }
    }
    
    // Check if message is very short (likely casual) and doesn't contain data keywords
    const dataKeywords = ['generate', 'create', 'make', 'produce', 'synthetic', 'data', 'rows', 'records', 'csv', 'dataset', 'table']
    const hasDataKeyword = dataKeywords.some(keyword => lowerText.includes(keyword))
    
    if (lowerText.split(' ').length <= 5 && !hasDataKeyword && !extractRequestedRows(text)) {
      return true
    }
    
    return false
  }

  const getCasualResponse = (userMessage: string): string => {
    const lowerText = userMessage.toLowerCase().trim()
    
    if (/^(hi|hello|hey|greetings)/.test(lowerText)) {
      return "Hi! 👋 I'm your AI synthetic data assistant. I can help you generate privacy-safe synthetic data. You can:\n\n• Upload a CSV file and I'll create synthetic data based on it\n• Ask me to generate data from scratch (e.g., 'generate 500 customer records')\n• Ask questions about synthetic data generation\n\nHow can I help you today?"
    }
    
    if (/how are you/.test(lowerText)) {
      return "I'm doing great, thank you! 😊 I'm ready to help you generate synthetic data. Do you have a dataset you'd like to work with, or would you like me to create one from scratch?"
    }
    
    if (/what.*up/.test(lowerText) || /how.*going/.test(lowerText)) {
      return "All systems operational! 🚀 I'm here to help you create synthetic data. What would you like to generate today?"
    }
    
    if (/^(thanks?|thank you)/.test(lowerText)) {
      return "You're welcome! 😊 Feel free to ask if you need anything else!"
    }
    
    if (/^(bye|goodbye|see you)/.test(lowerText)) {
      return "Goodbye! 👋 Come back anytime you need synthetic data generation!"
    }
    
    if (/what can you do/.test(lowerText) || /^help$/.test(lowerText)) {
      return "I can help you with:\n\n🎲 **Generate Synthetic Data**\n• Upload a CSV file and I'll create similar synthetic data\n• Generate data from scratch based on your description\n• Support for healthcare, finance, retail, and custom domains\n\n📊 **Data Processing**\n• Analyze uploaded datasets\n• Maintain statistical properties of original data\n• Ensure privacy-safe synthetic data generation\n\n💡 **Examples:**\n• 'Generate 1000 customer records with name, email, and age'\n• Upload a file and say 'generate 500 rows like this'\n• 'Create healthcare patient data with demographics'\n\nWhat would you like to do?"
    }
    
    if (/who are you/.test(lowerText)) {
      return "I'm Datra AI 🤖 - an intelligent synthetic data assistant powered by advanced AI models. I help create privacy-safe synthetic data that maintains the statistical properties of real data while protecting sensitive information. I'm here to make data generation easy and conversational!"
    }
    
    // Default casual response
    return "I'm here to help you generate synthetic data! You can upload a CSV file or ask me to create data from scratch. For example, try saying 'generate 500 customer records' or upload a file and tell me how many rows you need. What would you like to do? 😊"
  }

  const hasDataGenerationIntent = (text: string): boolean => {
    const lowerText = text.toLowerCase()
    const generationKeywords = ['generate', 'create', 'make', 'produce', 'build', 'synthetic', 'data', 'dataset', 'table', 'records', 'rows']
    return generationKeywords.some(keyword => lowerText.includes(keyword))
  }

  const extractDataType = (text: string): string | null => {
    const lowerText = text.toLowerCase()
    
    // Common data types/domains
    const dataTypes: { [key: string]: string[] } = {
      'customer': ['customer', 'client', 'user'],
      'employee': ['employee', 'staff', 'worker', 'personnel'],
      'healthcare': ['patient', 'medical', 'healthcare', 'health', 'hospital'],
      'financial': ['transaction', 'financial', 'payment', 'invoice', 'banking'],
      'ecommerce': ['product', 'order', 'purchase', 'sale', 'shopping'],
      'education': ['student', 'course', 'enrollment', 'grade', 'academic'],
      'iot': ['sensor', 'device', 'iot', 'telemetry', 'measurement']
    }
    
    for (const [type, keywords] of Object.entries(dataTypes)) {
      if (keywords.some(keyword => lowerText.includes(keyword))) {
        return type
      }
    }
    
    return null
  }

  const askForMissingInfo = (userMessage: string, hasFile: boolean): { needsInfo: boolean; question: string } => {
    const lowerText = userMessage.toLowerCase()
    const hasGenerationIntent = hasDataGenerationIntent(userMessage)
    
    if (!hasGenerationIntent) {
      return { needsInfo: false, question: '' }
    }

    const requestedRows = extractRequestedRows(userMessage)
    const dataType = extractDataType(userMessage)

    // If user has uploaded a file
    if (hasFile) {
      if (!requestedRows) {
        return {
          needsInfo: true,
          question: "Great! I see you've uploaded a file. How many synthetic rows would you like me to generate? 📊\n\nFor example, you can say:\n• 'Generate 500 rows'\n• '1000 rows please'\n• 'Create 2000 records'"
        }
      }
      // Has file and rows - good to go!
      return { needsInfo: false, question: '' }
    }

    // No file - generating from scratch
    if (!requestedRows && !dataType) {
      return {
        needsInfo: true,
        question: "I'd be happy to help you generate synthetic data! To create the best dataset for you, I need a few details:\n\n1️⃣ **What type of data?** (e.g., customer records, employee data, transactions)\n2️⃣ **How many rows?** (e.g., 500, 1000, 5000)\n\nFor example, you could say: 'Generate 1000 customer records' or 'Create 500 employee records with name, email, and department'"
      }
    }

    if (!requestedRows) {
      return {
        needsInfo: true,
        question: `Got it! You want ${dataType || 'synthetic'} data. How many rows should I generate? 🔢\n\nFor example: '500 rows', '1000 records', or '2000 entries'`
      }
    }

    if (!dataType) {
      return {
        needsInfo: true,
        question: `Perfect! I'll generate ${requestedRows} rows. What type of data would you like? 🎯\n\nSome examples:\n• Customer records (name, email, age, etc.)\n• Employee data (name, department, salary, etc.)\n• Transaction records (date, amount, customer, etc.)\n• Product catalog (name, price, category, etc.)\n\nOr just describe what columns you need!`
      }
    }

    // Has both rows and data type - good to go!
    return { needsInfo: false, question: '' }
  }

  // Format job completion message with validation and bias info
  const formatJobCompletionMessage = (jobStatus: any): string => {
    if (jobStatus.status !== 'success') {
      return `❌ Generation failed: ${jobStatus.error_text || 'Unknown error'}\n\nPlease try again or contact support if the issue persists.`
    }

    const validation = jobStatus.validation || {}
    const biasReport = jobStatus.bias_report || {}
    const downloadUrl = jobStatus.download_url || jobStatus.tables?.[0]?.download_url

    // Extract validation metrics
    const ksDrift = validation.ks_drift || {}
    const tvdDrift = validation.tvd_drift || {}
    const correlationDrift = validation.correlation_drift || {}
    const overallQuality = validation.overall_quality_score || 0.0

    // Calculate averages
    const ksValues = Object.values(ksDrift) as number[]
    const tvdValues = Object.values(tvdDrift) as number[]
    const avgKs = ksValues.length > 0 ? ksValues.reduce((a, b) => a + b, 0) / ksValues.length : 0
    const avgTvd = tvdValues.length > 0 ? tvdValues.reduce((a, b) => a + b, 0) / tvdValues.length : 0
    const corrScore = correlationDrift.drift_score || 0.0

    let message = `✅ **Your synthetic dataset is ready!**\n\n`
    message += `📊 **Generation Summary:**\n`
    message += `• Model Used: ${jobStatus.model_used || 'SDV'}\n`
    message += `• Rows Generated: ${jobStatus.rows || 'N/A'}\n`
    if (jobStatus.finished_at && jobStatus.started_at) {
      const duration = Math.round((new Date(jobStatus.finished_at).getTime() - new Date(jobStatus.started_at).getTime()) / 1000)
      message += `• Processing Time: ${duration}s\n`
    }

    message += `\n📈 **Validation Metrics:**\n`
    message += `• KS Drift: ${avgKs.toFixed(3)} (avg)\n`
    message += `• TVD Drift: ${avgTvd.toFixed(3)} (avg)\n`
    message += `• Correlation Drift: ${corrScore.toFixed(3)}\n`
    message += `• Overall Quality Score: ${overallQuality.toFixed(3)}/1.0\n`

    // Add bias report if available
    const sensitiveColumns = biasReport.sensitive_columns_found || []
    if (sensitiveColumns.length > 0) {
      message += `\n⚖️ **Fairness Analysis:**\n`
      message += `• Sensitive Columns: ${sensitiveColumns.join(', ')}\n`
      const biasRisk = biasReport.overall_bias_risk_score || 0.0
      const riskLabel = biasRisk < 0.2 ? 'low' : biasRisk < 0.4 ? 'moderate' : 'high'
      message += `• Bias Risk Score: ${biasRisk.toFixed(3)} (${riskLabel})\n`
    }

    if (downloadUrl) {
      message += `\n🔗 **Download:** [Click here to download your synthetic data](${downloadUrl})`
    }

    return message
  }

  // Poll job status and update UI using the hook
  const startJobPolling = (jobId: string, messageId: string) => {
    setActiveJobId(jobId)
    setIsGenerating(true)

    // Start polling with callbacks
    pollJob(
      jobId,
      // onSuccess callback
      async (status) => {
        // Format completion message
        const completionMessage = formatJobCompletionMessage(status)
        
        // Update message with completion details
        setMessages(prev => prev.map(msg => 
          msg.id === messageId 
            ? { 
                ...msg, 
                content: completionMessage,
                job_id: jobId,
                data: {
                  job_status: status,
                  download_url: status.download_url || status.tables?.[0]?.download_url,
                  validation: status.validation,
                  bias_report: status.bias_report
                }
              }
            : msg
        ))

        // Download and parse the synthetic data if URL is available
        if (status.download_url || status.tables?.[0]?.download_url) {
          try {
            const downloadUrl = status.download_url || status.tables?.[0]?.download_url
            const response = await fetch(downloadUrl)
            const csvText = await response.text()
            const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true })
            const syntheticData = (parsed.data as any[]) || []
            
            if (syntheticData.length > 0) {
              onDataGenerated({
                data: syntheticData,
                metadata: {
                  rows_generated: syntheticData.length,
                  columns: Object.keys(syntheticData[0]),
                  model_used: status.model_used || 'SDV'
                }
              })
            }
          } catch (err) {
            console.warn('Failed to download synthetic data:', err)
          }
        }

        setIsGenerating(false)
        toast.success('Synthetic data generation completed!')
      },
      // onError callback
      (error) => {
        console.error('Job polling error:', error)
        const errorMsg = error.message || 'Polling failed'
        
        setMessages(prev => prev.map(msg => 
          msg.id === messageId 
            ? { 
                ...msg, 
                content: `❌ Generation error: ${errorMsg}\n\nPlease check the job status or try again.`,
                job_id: jobId
              }
            : msg
        ))
        setIsGenerating(false)
        toast.error('Generation failed')
      }
    )
  }

  // Update message with polling status
  useEffect(() => {
    if (jobStatus && activeJobId) {
      // Find the message with this job ID
      const statusValue = jobStatus.status || 'processing'
      const statusText = statusValue === 'pending' 
        ? '⏳ Generation queued...' 
        : statusValue === 'processing'
        ? '🔄 Generating synthetic data...'
        : statusValue || 'Processing...'
      
      setMessages(prev => prev.map(msg => 
        msg.job_id === activeJobId && (statusValue === 'pending' || statusValue === 'processing')
          ? { ...msg, content: statusText }
          : msg
      ))
    }
  }, [jobStatus, activeJobId])

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      stopPolling()
    }
  }, [stopPolling])

  // Handle chat response and trigger generation if ready
  const handleChatResponse = async (response: any, loadingMsgId: string) => {
    try {
      // Extract assistant message from all possible response structures
      // Priority: response > reply > message > output
      const assistantMessage = response?.response || response?.reply || response?.message || response?.output || null
      
      // Extract metadata fields
      const route = response?.route
      const ready_for_tool = response?.ready_for_tool
      const intent = response?.intent
      const next_step = response?.next_step
      const metadata = response?.metadata || {}
      
      // Check for synthetic_csv in response (from simplified /chat endpoint)
      const synthetic_csv = response?.synthetic_csv
      let downloadUrl: string | null = null
      
      if (synthetic_csv) {
        // Create Blob from CSV string
        const blob = new Blob([synthetic_csv], { type: 'text/csv' })
        downloadUrl = URL.createObjectURL(blob)
      }

      // ALWAYS ensure we have an assistant message to display
      if (!assistantMessage || assistantMessage.trim() === '') {
        console.warn('No assistant message found in response:', response)
        // Update loading message with fallback
        setMessages(prev => prev.map(msg => 
          msg.id === loadingMsgId 
            ? { ...msg, content: 'Sorry, I received a response but couldn\'t extract the message. Please try again.' }
            : msg
        ))
        return
      }

      // ALWAYS update the assistant message with the extracted response
      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? { 
              ...msg, 
              content: assistantMessage,
              data: {
                ...metadata,
                route,
                next_step,
                ready_for_tool,
                intent,
                synthetic_csv: synthetic_csv || undefined,
                download_url: downloadUrl || undefined
              }
            }
          : msg
      ))
      
      // If we have synthetic CSV, trigger data generation callback
      if (synthetic_csv) {
        try {
          // Parse CSV to array for display
          const parsed = Papa.parse(synthetic_csv, { header: true, skipEmptyLines: true })
          const syntheticData = (parsed.data as any[]) || []
          onDataGenerated(syntheticData)
          toast.success('Synthetic data generated successfully!')
        } catch (parseError) {
          console.error('Failed to parse synthetic CSV:', parseError)
          // Still show success, user can download
          toast.success('Synthetic data generated! Download available.')
        }
      }

      // Check if ready to trigger generation
      if (ready_for_tool && route === 'generate' && intent) {
        try {
          // Show generation started message (in addition to the assistant message)
          const genMsgId = `${Date.now()}-${Math.random()}`
          await addMessage({
            id: genMsgId,
            type: 'assistant',
            content: '🚀 Generation started… This may take a few seconds.',
            dataset_id: activeDatasetId || intent.dataset_reference || undefined
          })

          // Prepare intent JSON
          const intentJson = JSON.stringify(intent)

          // Call /generate endpoint
          const generateResponse = await apiService.generateData({
            intent_json: intentJson,
            dataset_id: activeDatasetId || intent.dataset_reference || undefined
          })

          if (generateResponse?.job_id) {
            // Update message with job ID
            setMessages(prev => prev.map(msg => 
              msg.id === genMsgId 
                ? { ...msg, job_id: generateResponse.job_id }
                : msg
            ))

            // Start polling job status
            await startJobPolling(generateResponse.job_id, genMsgId)
          } else {
            throw new Error('No job_id returned from generate endpoint')
          }
        } catch (error: any) {
          console.error('Generation trigger error:', error)
          const errorMsg = error instanceof ApiError ? error.message : error.message || 'Failed to start generation'
          
          await addMessage({
            id: `${Date.now()}-${Math.random()}`,
            type: 'assistant',
            content: `❌ Failed to start generation: ${errorMsg}\n\nPlease try again or contact support.`
          })
          toast.error('Failed to start generation')
        }
      }
    } catch (parseError: any) {
      // If JSON parsing or any other error occurs, show fallback message
      console.error('Error parsing chat response:', parseError)
      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? { ...msg, content: 'Sorry, I couldn\'t understand that response. Please try again.' }
          : msg
      ))
      toast.error('Failed to parse chat response')
    }
  }

  // Main handler for user text submission
  const handleTextSubmit = async () => {
    const userMessage = inputText.trim()
    if (!userMessage && !uploadedFile) return

<<<<<<< HEAD
    // Add user message first
    if (userMessage) {
=======
    // Always send prompts to /chat endpoint for conversational flow
    const userMessage = inputText.trim() || (uploadedFile ? `Generate synthetic data from the uploaded file: ${uploadedFile.name}` : '')
    
    if (userMessage) {
      // Add user message to chat
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
      await addMessage({
        id: `${Date.now()}-${Math.random()}`,
        type: 'user',
        content: userMessage
      })
      setInputText('')
<<<<<<< HEAD
    }

    // Always use /chat endpoint for chat-first pipeline
    setIsGenerating(true)
    const loadingMsgId = `${Date.now()}-${Math.random()}`
    
    // Show loading message
    await addMessage({
      id: loadingMsgId,
      type: 'assistant',
      content: '💭 Thinking...'
    })

    try {
      const cid = chatId || await ensureChatId()
      
      // Call /chat endpoint
      const chatResponse = await apiService.sendChatMessage(userMessage, cid || undefined)

      // Ensure we got a valid response
      if (!chatResponse) {
        throw new Error('Empty response from chat endpoint')
      }

      // Handle chat response (will auto-trigger generation if ready)
      await handleChatResponse(chatResponse, loadingMsgId)

      // Message already updated by handleChatResponse, no need to update again

    } catch (error: any) {
      console.error('Chat error:', error)
      
      // Extract error message
      let errorMsg = 'Chat request failed'
      if (error instanceof ApiError) {
        errorMsg = error.message || `Server error: ${error.status || 'Unknown'}`
      } else if (error.message) {
        errorMsg = error.message
      } else if (typeof error === 'string') {
        errorMsg = error
      }

      // ALWAYS show error message in chat - never silently fail
      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? { 
              ...msg, 
              content: `❌ Error: ${errorMsg}\n\nPlease try again or contact support if the issue persists.` 
            }
          : msg
      ))
      toast.error('Chat request failed')

      // Only fallback to /generate if it's a 500 or network error AND we have a file
      const shouldFallback = (
        error instanceof ApiError && 
        (error.status === 500 || error.status === undefined)
      ) || (
        error.code === 'ERR_NETWORK' || 
        error.message?.includes('timeout') ||
        error.message?.includes('Network')
      )

      if (shouldFallback && uploadedFile) {
        // Fallback to old /generate endpoint only for file uploads with network/server errors
        toast.warning('Chat endpoint unavailable, using direct generation')
        
        try {
          const requestedRows = extractRequestedRows(userMessage) || 100
          const formData = new FormData()
          formData.append('file', uploadedFile)
          formData.append('num_rows', requestedRows.toString())
          if (userMessage) formData.append('prompt', userMessage)

          const { upload, endpoints } = await import('@/lib/api')
          const genResponse = await upload(endpoints.generate, formData)

          // Add fallback success message
          await addMessage({
            id: `${Date.now()}-${Math.random()}`,
            type: 'assistant',
            content: `✅ Generated ${genResponse.metadata?.rows_generated || requestedRows} rows using SDV fallback.`,
            data: genResponse
          })

          if (genResponse.data) {
            onDataGenerated(genResponse)
          }
          toast.success('Generated data using fallback')
        } catch (fallbackError: any) {
          const fallbackErrorMsg = fallbackError instanceof ApiError 
            ? fallbackError.message 
            : fallbackError.message || 'Generation failed'
          
          // Show fallback error message
          await addMessage({
            id: `${Date.now()}-${Math.random()}`,
            type: 'assistant',
            content: `❌ Fallback generation failed: ${fallbackErrorMsg}\n\nPlease try again or contact support.`
          })
          toast.error('Fallback generation failed')
        }
      }
    } finally {
      setIsGenerating(false)
=======
      
      // Route to chat endpoint (which will handle all scenarios)
      await handleChatRequest(userMessage)
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
    }
  }

  const handleChatRequest = async (userMessage: string) => {
    setIsGenerating(true)
    
    const loadingMsgId = `${Date.now()}-${Math.random()}`
    addMessage({
      id: loadingMsgId,
      type: 'assistant',
      content: `🤔 Analyzing your request...`
    })

    const startTime = Date.now()

    try {
<<<<<<< HEAD
      // Check if backend is reachable
      console.log('Attempting to connect to backend')
=======
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '')
      console.log('Attempting to connect to backend:', apiBase)
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d

      // Check health first
      let healthStatus = 'unknown'
      try {
<<<<<<< HEAD
        await apiService.checkHealth()
=======
        const healthResponse = await axios.get(`${apiBase}/chat/health`, { timeout: 10000 })
        healthStatus = healthResponse.data.status || 'unknown'
        if (healthStatus === 'degraded') {
          const issues = healthResponse.data.issues || []
          toast.warning(`System status: degraded. Issues: ${issues.join(', ')}`)
        }
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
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
      
<<<<<<< HEAD
      // Call LangChain agent /chat endpoint using apiService
      const agentResponse = await apiService.sendChatMessage(
        userMessage,
        cid || 'default'
      )
      const processingTime = Date.now() - startTime
      
      // Agent response contains: { response: string, metadata: {...}, session_id: string }
      const assistantMessage = agentResponse.response || 'Generation complete!'
      const metadata = agentResponse.metadata || {}
      
      // Check if agent returned data directly in metadata
      let attachedData: any | null = null
      
      if (metadata.data && Array.isArray(metadata.data)) {
        // Agent returned data directly - format it properly
        attachedData = {
          data: metadata.data,
          metadata: {
            rows_generated: metadata.num_rows || metadata.data.length,
            columns: metadata.columns || (metadata.data[0] ? Object.keys(metadata.data[0]) : []),
            column_names: metadata.columns || (metadata.data[0] ? Object.keys(metadata.data[0]) : []),
            model_used: metadata.model_used || 'SDV'
          }
        }
        onDataGenerated(attachedData)
        toast.success(`Synthetic data generated: ${metadata.data.length} rows`)
      } else if (metadata.file_path) {
        // Agent generated file but didn't return data - try to fetch it
        toast.success('Synthetic data generated by AI agent!')
        
        // Attempt to attach concrete data for download by invoking SDV /generate when needed
        try {
          // Prefer the explicit numRows passed to handleGenerate; fall back to rows mentioned in assistant text
          const inferredRows = extractRequestedRows(assistantMessage) || numRows
          if ((uploadedFile || inferredRows) && !metadata.data) {
            // If we have a file, upload it first and then generate
            if (uploadedFile) {
              const uploadResult = await apiService.uploadDataset(uploadedFile)
              const datasetId = uploadResult?.dataset?.id || uploadResult?.id
              
              if (datasetId) {
                const intentJson = JSON.stringify({
                  num_rows: inferredRows,
                  model_preference: 'gaussian_copula'
                })
                const genResult = await apiService.generateData({
                  intent_json: intentJson,
                  dataset_id: datasetId
                })
                
                // Poll for job completion
                if (genResult?.job_id) {
                  const jobResult = await apiService.pollJobStatus(genResult.job_id, {
                    interval: 2000,
                    maxAttempts: 150,
                    onProgress: (status) => {
                      console.log('Job progress:', status)
                    }
                  })
                  
                  if (jobResult?.job?.result_url) {
                    // Fetch the result data
                    const response = await fetch(jobResult.job.result_url)
                    const csvText = await response.text()
                    const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true })
                    attachedData = {
                      data: parsed.data,
                      metadata: {
                        rows_generated: parsed.data.length,
                        columns: parsed.meta?.fields || [],
                        model_used: jobResult.job.model_used || 'SDV'
                      }
                    }
                    onDataGenerated(attachedData)
                  }
                }
              }
            }
          }
        } catch (err: any) {
          console.warn('Failed to fetch generated data:', err)
          // Non-fatal: chat response still returned; user can retry SDV generation
        }
      }
=======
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
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
      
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

<<<<<<< HEAD
      // Save project to Supabase (database + optional storage)
      // Only save if user is authenticated and Supabase is configured
      try {
        const { isSupabaseConfigured } = await import('@/lib/supabase')
        if (isSupabaseConfigured && uploadedFile && user) {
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
=======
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
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
          })
          toast.error('Data was generated but could not be loaded for preview')
        }
<<<<<<< HEAD
      } catch (dbError: any) {
        const message = dbError?.message || 'Failed to save project metadata'
        // Only show error if it's not an authentication error
        if (!message.includes('Not authenticated')) {
          toast.error(message)
        }
=======
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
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
<<<<<<< HEAD
      // Fallback to /generate when chat is unavailable or fails
      try {
        if (uploadedFile) {
          // Upload file first, then generate
          const uploadResult = await apiService.uploadDataset(uploadedFile)
          const datasetId = uploadResult?.dataset?.id || uploadResult?.id
          
          if (datasetId) {
            const intentJson = JSON.stringify({
              num_rows: numRows,
              model_preference: 'gaussian_copula'
            })
            const genResult = await apiService.generateData({
              intent_json: intentJson,
              dataset_id: datasetId
            })
            
            // Poll for job completion
            if (genResult?.job_id) {
              const jobResult = await apiService.pollJobStatus(genResult.job_id, {
                interval: 2000,
                maxAttempts: 150,
                onProgress: (status) => {
                  console.log('Job progress:', status)
                }
              })
              
              if (jobResult?.job?.result_url) {
                // Fetch the result data
                const response = await fetch(jobResult.job.result_url)
                const csvText = await response.text()
                const parsed = Papa.parse(csvText, { header: true, skipEmptyLines: true })
                const synthetic = {
                  data: parsed.data,
                  metadata: {
                    rows_generated: parsed.data.length,
                    columns: parsed.meta?.fields || [],
                    model_used: jobResult.job.model_used || 'SDV'
                  }
                }
                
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
              }
            }
          }
        }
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
          errorMessage = `Backend server timeout. The server may be processing your request.`
        } else {
          errorMessage = fallbackErr.message || 'Network error occurred'
        }
        setMessages(prev => prev.map(msg => 
          msg.id === loadingMsgId 
            ? { ...msg, content: `❌ Error: ${errorMessage}` }
            : msg
        ))
        toast.error(errorMessage)
=======
      if (error.name === 'AbortError') {
        setMessages(prev => prev.filter(msg => msg.id !== loadingMsgId))
        return
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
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
    }
  }

  const downloadCSV = (data: any) => {
    // Handle synthetic_csv from chat response
    if (data?.synthetic_csv) {
      const blob = new Blob([data.synthetic_csv], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'synthetic_data.csv'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Downloaded synthetic data')
      return
    }
    
    // Handle download_url from chat response
    if (data?.download_url) {
      const a = document.createElement('a')
      a.href = data.download_url
      a.download = 'synthetic_data.csv'
      a.click()
      toast.success('Downloaded synthetic data')
      return
    }
    
    // Legacy: handle data.data array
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
                      onChange={(e) => { 
                        const f = e.target.files?.[0]; 
                        if (f && f instanceof File) {
                          handleFileUpload(f);
                        } else if (f) {
                          console.error('File input error: Not a File instance', f);
                          toast.error('Invalid file selection');
                        }
                        if (heroFileInputRef.current) heroFileInputRef.current.value = '' 
                      }}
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
<<<<<<< HEAD
          <div className="flex-1 overflow-y-auto" onDragOver={(e) => { e.preventDefault() }} onDrop={(e) => { 
            e.preventDefault(); 
            const f = e.dataTransfer.files?.[0]; 
            if (f && f instanceof File) {
              handleFileUpload(f);
            } else if (f) {
              console.error('Drag and drop error: Not a File instance', f);
              toast.error('Invalid file selection');
            }
          }}>
=======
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
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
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
<<<<<<< HEAD
                                {(msg.data?.synthetic_csv || msg.data?.download_url || msg.data?.data) && (
                                  <div className="mt-4">
                                    {msg.data?.data && (
                                      <DataTable data={msg.data.data?.slice(0, 5) || []} />
                                    )}
                                    <Button onClick={() => downloadCSV(msg.data)} className="mt-4 rounded-full" size="sm">
                                      <Download className="w-4 h-4 mr-2" />
                                      Download CSV
=======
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
>>>>>>> c7c9f303f6ae11f833f76cd3ea1e3e64e928015d
                                    </Button>
                                  </div>
                                )}
                                {/* Render Validation and Bias Panels for assistant messages */}
                                {msg.type === 'assistant' && (
                                  <>
                                    {(msg.data?.validation || msg.data?.job_status?.validation) && (
                                      <ValidationPanel validation={(msg.data?.validation || msg.data?.job_status?.validation) as ValidationReport} />
                                    )}
                                    {(msg.data?.bias_report || msg.data?.job_status?.bias_report) && (
                                      <BiasPanel bias={(msg.data?.bias_report || msg.data?.job_status?.bias_report) as BiasReport} />
                                    )}
                                  </>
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
                  <input id="chat-file-input" ref={fileInputRef} type="file" accept=".csv,.tsv,.txt,.json,.xls,.xlsx,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" className="hidden" onChange={(e) => { 
                    const f = e.target.files?.[0]; 
                    if (f && f instanceof File) {
                      handleFileUpload(f);
                    } else if (f) {
                      console.error('File input error: Not a File instance', f);
                      toast.error('Invalid file selection');
                    }
                    if (fileInputRef.current) fileInputRef.current.value = '' 
                  }} />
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
