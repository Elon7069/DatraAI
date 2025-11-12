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
            content: 'Hi! 👋 I\'m Datra AI, your synthetic data assistant.\n\nI can help you:\n• Generate privacy-safe synthetic data\n• Upload CSV files and create similar datasets\n• Create data from scratch based on your needs\n\nFeel free to start by saying "hi", asking "what can you do?", or uploading a file! 😊',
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
          content: 'Hi! 👋 I\'m Datra AI, your synthetic data assistant.\n\nI can help you:\n• Generate privacy-safe synthetic data\n• Upload CSV files and create similar datasets\n• Create data from scratch based on your needs\n\nFeel free to start by saying "hi", asking "what can you do?", or uploading a file! 😊',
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
        
        // Update chat title if this is the first user message
        if (message.type === 'user') {
          const { upsertChatMeta } = await import('@/lib/database')
          // Generate title from first user message
          const title = message.content.substring(0, 50).trim() + (message.content.length > 50 ? '...' : '')
          await upsertChatMeta(cid, { title })
          
          // Emit event to refresh sidebar
          window.dispatchEvent(new CustomEvent('chatUpdated'))
        }
      }
    } catch (_) {
      // Ignore persistence error for UX
    }
  }

  const clearChatHistory = () => {
    setMessages([{
      id: '1',
      type: 'assistant',
      content: 'Hi! 👋 I\'m Datra AI, your synthetic data assistant.\n\nI can help you:\n• Generate privacy-safe synthetic data\n• Upload CSV files and create similar datasets\n• Create data from scratch based on your needs\n\nFeel free to start by saying "hi", asking "what can you do?", or uploading a file! 😊',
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

  const handleTextSubmit = async () => {
    if (!inputText.trim() && !uploadedFile) return

    const userMessage = inputText.trim()
    let requestedRows: number | null = null

    if (userMessage) {
      // Add user message first
      addMessage({
        id: `${Date.now()}-${Math.random()}`,
        type: 'user',
        content: userMessage
      })
      setInputText('')

      // Check if it's a casual conversation
      if (isCasualConversation(userMessage)) {
        // Respond to casual conversation
        await addMessage({
          id: `${Date.now()}-${Math.random()}`,
          type: 'assistant',
          content: getCasualResponse(userMessage)
        })
        return
      }

      // Check if user wants to generate data but missing information
      const missingInfo = askForMissingInfo(userMessage, uploadedFile !== null)
      if (missingInfo.needsInfo) {
        await addMessage({
          id: `${Date.now()}-${Math.random()}`,
          type: 'assistant',
          content: missingInfo.question
        })
        return
      }

      // Extract requested rows for data generation
      requestedRows = extractRequestedRows(userMessage) || null
    }

    // If user just uploaded a file without a message
    if (uploadedFile && !userMessage) {
      // File was just uploaded, wait for user to specify what to do
      return
    }

    if (uploadedFile) {
      if (!requestedRows) {
        await addMessage({ 
          id: `${Date.now()}-${Math.random()}`, 
          type: 'assistant', 
          content: "I see you've uploaded a file! How many synthetic rows would you like me to generate?\n\nFor example, say: 'generate 500 rows' or '1000 records please'" 
        })
        return
      }
      // Has file and rows - proceed with generation
      await handleGenerate(requestedRows, userMessage || (messages.filter(m=>m.type==='user').slice(-1)[0]?.content || ''))
    } else if (requestedRows) {
      // Check if we have enough information to generate from scratch
      const dataType = extractDataType(userMessage)
      
      if (!dataType && requestedRows) {
        // Has rows but no clear data type - ask for clarification
        await addMessage({
          id: `${Date.now()}-${Math.random()}`,
          type: 'assistant',
          content: `Great! I'll generate ${requestedRows} rows. What type of data would you like? 🎯\n\nFor example:\n• Customer records (name, email, age, phone)\n• Employee data (name, department, salary, hire_date)\n• Sales transactions (date, product, amount, customer)\n• Healthcare patients (patient_id, age, diagnosis, treatment)\n\nOr describe the columns you need!`
        })
        return
      }

      // Has both rows and data type - proceed with generation from scratch
      setIsGenerating(true)
      const loadingMsgId = `${Date.now()}-${Math.random()}`
      addMessage({ id: loadingMsgId, type: 'assistant', content: `Generating ${requestedRows} ${dataType || 'synthetic'} records...` })
      try {
        // Create more realistic column structure based on data type
        let cols = ['id', 'name', 'value']
        if (dataType === 'customer') {
          cols = ['customer_id', 'name', 'email', 'age', 'phone', 'city']
        } else if (dataType === 'employee') {
          cols = ['employee_id', 'name', 'email', 'department', 'salary', 'hire_date']
        } else if (dataType === 'financial') {
          cols = ['transaction_id', 'date', 'amount', 'customer', 'type', 'status']
        } else if (dataType === 'healthcare') {
          cols = ['patient_id', 'name', 'age', 'gender', 'diagnosis', 'admission_date']
        } else if (dataType === 'ecommerce') {
          cols = ['order_id', 'customer', 'product', 'quantity', 'price', 'date']
        }

        const data = Array.from({ length: requestedRows }).map((_, i) => {
          const row: any = { id: i + 1 }
          if (dataType === 'customer') {
            row.customer_id = `CUST-${String(i + 1).padStart(5, '0')}`
            row.name = `Customer ${i + 1}`
            row.email = `customer${i + 1}@example.com`
            row.age = Math.floor(Math.random() * 50) + 20
            row.phone = `+1-${Math.floor(Math.random() * 900) + 100}-${Math.floor(Math.random() * 900) + 100}-${Math.floor(Math.random() * 9000) + 1000}`
            row.city = ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix'][Math.floor(Math.random() * 5)]
          } else if (dataType === 'employee') {
            row.employee_id = `EMP-${String(i + 1).padStart(5, '0')}`
            row.name = `Employee ${i + 1}`
            row.email = `emp${i + 1}@company.com`
            row.department = ['Engineering', 'Sales', 'Marketing', 'HR', 'Finance'][Math.floor(Math.random() * 5)]
            row.salary = Math.floor(Math.random() * 100000) + 50000
            row.hire_date = new Date(2020 + Math.floor(Math.random() * 5), Math.floor(Math.random() * 12), Math.floor(Math.random() * 28) + 1).toISOString().split('T')[0]
          } else {
            row.name = `item_${i + 1}`
            row.value = Math.floor(Math.random() * 1000)
          }
          return row
        })
        onDataGenerated({ data })
        setMessages(prev => prev.map(msg => msg.id === loadingMsgId ? { 
          ...msg, 
          content: `✅ Successfully generated ${requestedRows} ${dataType || 'synthetic'} records!\n\nYou can preview the data below and download it as CSV. 📊`, 
          data: { data } 
        } : msg))
      } catch (e: any) {
        setMessages(prev => prev.map(msg => msg.id === loadingMsgId ? { ...msg, content: '❌ Failed to generate data from prompt.' } : msg))
      } finally {
        setIsGenerating(false)
      }
    } else if (userMessage && hasDataGenerationIntent(userMessage)) {
      // User wants to generate data but we don't have enough info
      await addMessage({
        id: `${Date.now()}-${Math.random()}`,
        type: 'assistant',
        content: "I'd love to help you generate data! To get started, I need:\n\n1️⃣ **Number of rows** (e.g., 500, 1000, 5000)\n2️⃣ **Type of data** (e.g., customer records, transactions, employee data)\n\nFor example, try: 'Generate 1000 customer records' or 'Create 500 sales transactions'\n\nOr you can upload a CSV file and I'll create similar synthetic data! 📁"
      })
    } else if (userMessage) {
      // If there's a message but no clear data generation intent, provide helpful guidance
      await addMessage({
        id: `${Date.now()}-${Math.random()}`,
        type: 'assistant',
        content: "I can help you generate synthetic data! Here are some things you can try:\n\n• Upload a CSV file and tell me how many rows to generate\n• Say something like 'generate 1000 customer records with name, email, age'\n• Ask me 'what can you do?' to learn more\n\nWhat would you like to do? 🎲"
      })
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
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000').replace(/\/$/, '')

    try {
      // Check if backend is reachable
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
