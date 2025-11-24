'use client'

import { useState, useRef, useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import Papa from 'papaparse'
import { toast } from 'sonner'
import { useAuth } from '@/components/AuthProvider'
import { useSearchParams } from 'next/navigation'
import { apiService, ApiError } from '@/lib/api'
import { useJobPolling } from '@/hooks/useJobPolling'
import { supabase } from '@/lib/supabase'
import { createProject, recordUsage, getOrCreateActiveChat, listMessages, createMessage, updateMessage } from '@/lib/database'

// Import new sub-components
import EmptyState from './chat/EmptyState'
import MessageComponent, { Message } from './chat/Message'
import InputBar from './chat/InputBar'
import LoadingDots from './chat/LoadingDots'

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
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  
  const { poll: pollJob, stopPolling, jobStatus, jobData } = useJobPolling()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const searchParams = useSearchParams()
  const { user } = useAuth()

  // Load chat history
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
        const jobParam = searchParams?.get('job') || null
        
        if (chatParam) {
          setChatId(chatParam)
          const { isSupabaseConfigured } = await import('@/lib/supabase')
          const dbMessages = isSupabaseConfigured ? await listMessages(chatParam) : []
          if (dbMessages.length > 0) {
            setMessages(dbMessages as unknown as Message[])
          }
        }
        
        if (jobParam) {
          try {
            const jobStatus = await apiService.getJobStatus(jobParam)
            const completionMessage = formatJobCompletionMessage(jobStatus)
            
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
      id: `${Date.now()}-${Math.random()}`,
      timestamp: Date.now()
    }
    setMessages(prev => [...prev, newMessage])
    setTimeout(scrollToBottom, 100)
    try {
      const { isSupabaseConfigured } = await import('@/lib/supabase')
      const cid = isSupabaseConfigured ? (chatId || await ensureChatId()) : null
      if (isSupabaseConfigured && cid) {
        await createMessage(cid, newMessage as any)
        
        if (message.type === 'user') {
          const { upsertChatMeta } = await import('@/lib/database')
          const title = message.content.substring(0, 50).trim() + (message.content.length > 50 ? '...' : '')
          await upsertChatMeta(cid, { title })
        }
        
        window.dispatchEvent(new CustomEvent('chatUpdated'))
      }
    } catch (_) {}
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
    if (!(file instanceof File)) {
      console.error('handleFileUpload Error: Expected File instance')
      toast.error('Upload Error: Invalid file type. Please select a file from your device.')
      return
    }

    setUploadedFile(file)
    
    await addMessage({
      id: `${Date.now()}-${Math.random()}`,
      type: 'user',
      content: `📎 Uploaded: ${file.name}`
    })

    try {
      setIsGenerating(true)
      
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()
      if (sessionError || !session?.user) {
        throw new Error('Please sign in to upload files')
      }
      
      const user = session.user
      const filePath = `${user.id}/${crypto.randomUUID()}/${file.name}`
      
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('datasets')
        .upload(filePath, file, {
          upsert: true,
          contentType: file.type,
        })
      
      if (uploadError) {
        throw new Error(`Storage upload failed: ${uploadError.message}`)
      }
      
      const registerResponse = await apiService.registerDataset(file.name, filePath)
      
      if (registerResponse?.dataset_id) {
        setActiveDatasetId(registerResponse.dataset_id)
        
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
  }

  const formatJobCompletionMessage = (jobStatus: any): string => {
    if (jobStatus.status !== 'success') {
      return `❌ Generation failed: ${jobStatus.error_text || 'Unknown error'}\n\nPlease try again or contact support if the issue persists.`
    }

    const validation = jobStatus.validation || {}
    const biasReport = jobStatus.bias_report || {}
    const downloadUrl = jobStatus.download_url || jobStatus.tables?.[0]?.download_url

    const ksDrift = validation.ks_drift || {}
    const tvdDrift = validation.tvd_drift || {}
    const correlationDrift = validation.correlation_drift || {}
    const overallQuality = validation.overall_quality_score || 0.0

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

  const startJobPolling = (jobId: string, messageId: string) => {
    setActiveJobId(jobId)
    setIsGenerating(true)

    pollJob(
      jobId,
      async (status) => {
        const completionMessage = formatJobCompletionMessage(status)
        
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

  useEffect(() => {
    if (jobStatus && activeJobId) {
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

  useEffect(() => {
    return () => {
      stopPolling()
    }
  }, [stopPolling])

  const handleChatResponse = async (response: any, loadingMsgId: string) => {
    try {
      const assistantMessage = response?.response || response?.reply || response?.message || response?.output || null
      const route = response?.route
      const ready_for_tool = response?.ready_for_tool
      const intent = response?.intent
      const next_step = response?.next_step
      const metadata = response?.metadata || {}
      const synthetic_csv = response?.synthetic_csv
      let downloadUrl: string | null = null
      
      if (synthetic_csv) {
        const blob = new Blob([synthetic_csv], { type: 'text/csv' })
        downloadUrl = URL.createObjectURL(blob)
      }

      if (!assistantMessage || assistantMessage.trim() === '') {
        console.warn('No assistant message found in response:', response)
        setMessages(prev => prev.map(msg => 
          msg.id === loadingMsgId 
            ? { ...msg, content: 'Sorry, I received a response but couldn\'t extract the message. Please try again.' }
            : msg
        ))
        return
      }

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
      
      if (synthetic_csv) {
        try {
          const parsed = Papa.parse(synthetic_csv, { header: true, skipEmptyLines: true })
          const syntheticData = (parsed.data as any[]) || []
          onDataGenerated(syntheticData)
          toast.success('Synthetic data generated successfully!')
        } catch (parseError) {
          console.error('Failed to parse synthetic CSV:', parseError)
          toast.success('Synthetic data generated! Download available.')
        }
      }

      if (ready_for_tool && route === 'generate' && intent) {
        try {
          const genMsgId = `${Date.now()}-${Math.random()}`
          await addMessage({
            id: genMsgId,
            type: 'assistant',
            content: '🚀 Generation started… This may take a few seconds.',
            dataset_id: activeDatasetId || intent.dataset_reference || undefined
          })

          const intentJson = JSON.stringify(intent)

          const generateResponse = await apiService.generateData({
            intent_json: intentJson,
            dataset_id: activeDatasetId || intent.dataset_reference || undefined
          })

          if (generateResponse?.job_id) {
            setMessages(prev => prev.map(msg => 
              msg.id === genMsgId 
                ? { ...msg, job_id: generateResponse.job_id }
                : msg
            ))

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
      console.error('Error parsing chat response:', parseError)
      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? { ...msg, content: 'Sorry, I couldn\'t understand that response. Please try again.' }
          : msg
      ))
      toast.error('Failed to parse chat response')
    }
  }

  const handleTextSubmit = async () => {
    const userMessage = inputText.trim()
    if (!userMessage && !uploadedFile) return

    if (userMessage) {
      await addMessage({
        id: `${Date.now()}-${Math.random()}`,
        type: 'user',
        content: userMessage
      })
      setInputText('')
    }

    setIsGenerating(true)
    const loadingMsgId = `${Date.now()}-${Math.random()}`
    
    await addMessage({
      id: loadingMsgId,
      type: 'assistant',
      content: '💭 Thinking...'
    })

    try {
      const cid = chatId || await ensureChatId()
      const chatResponse = await apiService.sendChatMessage(userMessage, cid || undefined)

      if (!chatResponse) {
        throw new Error('Empty response from chat endpoint')
      }

      await handleChatResponse(chatResponse, loadingMsgId)
    } catch (error: any) {
      console.error('Chat error:', error)
      
      let errorMsg = 'Chat request failed'
      if (error instanceof ApiError) {
        errorMsg = error.message || `Server error: ${error.status || 'Unknown'}`
      } else if (error.message) {
        errorMsg = error.message
      } else if (typeof error === 'string') {
        errorMsg = error
      }

      setMessages(prev => prev.map(msg => 
        msg.id === loadingMsgId 
          ? { 
              ...msg, 
              content: `❌ Error: ${errorMsg}\n\nPlease try again or contact support if the issue persists.` 
            }
          : msg
      ))
      toast.error('Chat request failed')
    } finally {
      setIsGenerating(false)
    }
  }

  const downloadCSV = (data: any) => {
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
    
    if (data?.download_url) {
      const a = document.createElement('a')
      a.href = data.download_url
      a.download = 'synthetic_data.csv'
      a.click()
      toast.success('Downloaded synthetic data')
      return
    }
    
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
    <div className="flex-1 flex flex-col h-full bg-[#000000]">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.tsv,.txt,.json,.xls,.xlsx,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f && f instanceof File) {
            handleFileUpload(f)
          } else if (f) {
            console.error('File input error: Not a File instance', f)
            toast.error('Invalid file selection')
          }
          if (fileInputRef.current) fileInputRef.current.value = ''
        }}
      />

      {!hasUserMessages ? (
        <EmptyState
          inputText={inputText}
          setInputText={setInputText}
          onSubmit={handleTextSubmit}
          onFileClick={() => fileInputRef.current?.click()}
          isGenerating={isGenerating}
        />
      ) : (
        <>
          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto">
            <div className="max-w-4xl mx-auto px-4 py-6">
              <AnimatePresence>
                {messages.map((msg) => (
                  <MessageComponent
                    key={msg.id}
                    message={msg}
                    onEdit={startEditing}
                    onDownload={downloadCSV}
                    isEditing={editingMessageId === msg.id}
                    editContent={editContent}
                    onEditChange={setEditContent}
                    onSaveEdit={saveEdit}
                    onCancelEdit={cancelEdit}
                  />
                ))}
              </AnimatePresence>

              {isGenerating && (
                <LoadingDots onStop={stopGeneration} showStopButton />
              )}

              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Input Bar */}
          <InputBar
            inputText={inputText}
            setInputText={setInputText}
            onSubmit={handleTextSubmit}
            onFileClick={() => fileInputRef.current?.click()}
            uploadedFile={uploadedFile}
            onRemoveFile={() => setUploadedFile(null)}
            isGenerating={isGenerating}
          />
        </>
      )}
    </div>
  )
}
