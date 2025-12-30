'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { apiService, ApiError } from '@/lib/api'
import { createMessage, getOrCreateActiveChat, listMessages, updateChatTitle, generateChatTitle } from '@/lib/database'

import EmptyState from './chat/EmptyState'
import MessageComponent, { Message } from './chat/Message'
import LoadingDots from './chat/LoadingDots'
import { PromptBox } from '@/components/ui/chatgpt-prompt-input'

export default function ChatWindow() {
  const [messages, setMessages] = useState<Message[]>([])
  const [chatId, setChatId] = useState<string | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [inputText, setInputText] = useState('')
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [activeDatasetId, setActiveDatasetId] = useState<string | null>(null)
  const [activeJobId, setActiveJobId] = useState<string | null>(null)
  const [hasSetTitle, setHasSetTitle] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const endRef = useRef<HTMLDivElement | null>(null)
  const searchParams = useSearchParams()
  const urlChatId = searchParams?.get('chat')

  // Initialize chat: load from URL or create new
  useEffect(() => {
    (async () => {
      try {
        let targetChatId = urlChatId
        
        // If URL has chat ID, load that specific chat
        if (targetChatId) {
          setChatId(targetChatId)
          try {
            const dbMessages = await listMessages(targetChatId)
            if (dbMessages && dbMessages.length > 0) {
              setMessages((dbMessages as unknown as Message[]) || [])
              setHasSetTitle(true)
              return
            }
          } catch (e) {
            console.warn('Failed to load chat from URL:', e)
          }
        }
        
        // Otherwise get or create active chat
        const existing = await getOrCreateActiveChat()
        if (existing?.id) {
          setChatId(existing.id)
          // Update URL to reflect current chat
          if (!urlChatId) {
            window.history.replaceState({}, '', `/dashboard?chat=${existing.id}`)
          }
          // Dispatch event so sidebar knows about this chat
          window.dispatchEvent(new Event('chatUpdated'))
          
          try {
            const dbMessages = await listMessages(existing.id)
            if (dbMessages && dbMessages.length > 0) {
              setMessages((dbMessages as unknown as Message[]) || [])
              setHasSetTitle(true) // If messages exist, title was already set
              return
            }
          } catch (e) {
            console.warn('Failed to load messages from DB:', e)
          }
        }
      } catch (e) {
        console.warn('getOrCreateActiveChat failed, using temp session', e)
      }

      // fallback welcome - don't save to DB, just show in UI
      const welcome: Message = {
        id: `welcome-${Date.now()}`,
        type: 'assistant',
        content:
          "Hi! 👋 I'm Datra AI — your synthetic data assistant. Upload a file or ask me to generate synthetic data.",
        timestamp: Date.now()
      }
      setMessages([welcome])
    })()
  }, [urlChatId])

  // Scroll to bottom when messages change
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isProcessing])

  // Small helper: optimistic add & save to DB (best-effort)
  const pushMessage = async (m: Omit<Message, 'timestamp' | 'id'>) => {
    const msg: Message = { ...m, id: `${Date.now()}-${Math.random()}`, timestamp: Date.now() }
    setMessages(prev => [...prev, msg])
    try {
      const cid = chatId || (await ensureChatId())
      if (cid && !cid.startsWith('temp-')) {
        await createMessage(cid, msg as any)
      }
    } catch (e) {
      // ignore DB save errors
      console.debug('createMessage failed (non-critical):', e)
    }
    return msg
  }

  const ensureChatId = async (): Promise<string> => {
    if (chatId && !chatId.startsWith('temp-')) return chatId
    try {
      const c = await getOrCreateActiveChat()
      if (c?.id) {
        setChatId(c.id)
        // Notify sidebar about new chat
        window.dispatchEvent(new Event('chatUpdated'))
        return c.id
      }
    } catch (e) {
      console.warn('ensureChatId fallback', e)
    }
    const temp = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
    setChatId(temp)
    return temp
  }

  const handleFileSelect = (file: File) => {
    if (!file) return
    setUploadedFile(file)
  }

  const handleFileError = (error: string) => {
    toast.error(error)
    setUploadedFile(null)
  }

  // Download CSV helper (synthetic CSV returned inline)
  const downloadCSV = (payload: { synthetic_csv?: string; download_url?: string; file_url?: string } | null) => {
    if (!payload) {
      console.error('❌ No payload provided to downloadCSV')
      toast.error('Download failed: No data available')
      return
    }
    
    console.log('📥 Downloading with payload:', payload)
    
    // Handle inline CSV data
    if (payload.synthetic_csv) {
      const blob = new Blob([payload.synthetic_csv], { type: 'text/csv' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'synthetic_data.csv'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Downloaded synthetic CSV')
      return
    }
    
    // Handle file URL (from job result) - check both download_url and file_url
    const downloadUrl = payload.download_url || payload.file_url
    if (downloadUrl) {
      const a = document.createElement('a')
      a.href = downloadUrl
      a.download = 'synthetic_data.csv'
      a.target = '_blank'
      a.click()
      toast.success('Download started')
    } else {
      console.error('❌ No download URL available')
      toast.error('Download failed: No URL available')
    }
  }

  // Poll job status and update message when complete
  const pollJobStatus = async (jobId: string, messageId: string, numRows: number) => {
    const maxAttempts = 60 // 5 minutes (5s intervals)
    let attempts = 0
    
    const poll = async () => {
      try {
        attempts++
        const jobStatus = await apiService.getJobStatus(jobId)
        
        if (jobStatus.status === 'success') {
          // Job completed! Fetch the CSV
          const downloadUrl = jobStatus.download_url || jobStatus.result_url || jobStatus.file_url
          
          console.log('✅ Job complete! Download URL:', downloadUrl)
          
          setMessages(prev => prev.map(m => {
            if (m.id === messageId) {
              return {
                ...m,
                content: `📊 Your synthetic healthcare dataset (${numRows} rows) is ready for download!\n\n**Pro tips for next steps:**\n1. **Validate the data:** Run a quick check for drift or bias (I can help with this!).\n2. **Use cases:** This dataset is perfect for:\n   - Testing healthcare apps (e.g., EHR integrations).\n   - Training ML models (e.g., predictive diagnostics).\n   - Sharing with teams *without privacy risks*.\n3. **Need more?** Let me know if you'd like to:\n   - Generate additional rows (e.g., 1,000+).`,
                data: {
                  is_synthetic: true,
                  download_url: downloadUrl,
                  file_url: downloadUrl,
                  synthetic_csv: jobStatus.synthetic_csv,
                  rows: numRows,
                  validation: jobStatus.validation
                }
              }
            }
            return m
          }))
          
          setActiveJobId(null)
          setIsProcessing(false)
          toast.success('Synthetic data generation complete!')
          return
        } else if (jobStatus.status === 'failed') {
          setMessages(prev => prev.map(m => 
            m.id === messageId 
              ? { ...m, content: `❌ Generation failed: ${jobStatus.error_message || 'Unknown error'}` }
              : m
          ))
          setActiveJobId(null)
          setIsProcessing(false)
          toast.error('Generation failed')
          return
        }
        
        // Still processing, poll again
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000) // Poll every 5 seconds
        } else {
          setMessages(prev => prev.map(m => 
            m.id === messageId 
              ? { ...m, content: `⏱️ Generation is taking longer than expected. Please check back later.` }
              : m
          ))
          setActiveJobId(null)
          setIsProcessing(false)
        }
      } catch (error) {
        console.error('Job polling error:', error)
        if (attempts < maxAttempts) {
          setTimeout(poll, 5000)
        }
      }
    }
    
    poll()
  }

  const handleSend = async (text?: string) => {
    const messageText = (text ?? inputText ?? '').trim()
    if (!messageText && !uploadedFile) return

    // Update chat title based on first user message
    if (!hasSetTitle && chatId && !chatId.startsWith('temp-')) {
      try {
        const title = generateChatTitle(messageText || uploadedFile?.name || 'New Chat')
        await updateChatTitle(chatId, title)
        setHasSetTitle(true)
        // Trigger sidebar refresh
        window.dispatchEvent(new Event('chatUpdated'))
      } catch (e) {
        console.warn('Failed to update chat title:', e)
      }
    }

    await pushMessage({
      type: 'user',
      content: uploadedFile ? `${messageText || ''} 📎 ${uploadedFile.name}`.trim() : messageText,
      data: uploadedFile ? {
        file_name: uploadedFile.name,
        file_size: uploadedFile.size
      } : undefined
    })
    setInputText('')
    setIsProcessing(true)
    const loader = await pushMessage({ type: 'assistant', content: '💭 Thinking...' })

    try {
      const cid = await ensureChatId()
      let datasetId: string | undefined
      let fileUrl: string | undefined

      // Upload file if attached
      if (uploadedFile) {
        const isVisual = uploadedFile.type?.startsWith('image/') || uploadedFile.type?.startsWith('video/')
        try {
          const uploadResp = isVisual
            ? await apiService.uploadVisual(uploadedFile)
            : await apiService.uploadDataset(uploadedFile)

          if (uploadResp?.dataset_id) datasetId = uploadResp.dataset_id
          if (uploadResp?.public_url) fileUrl = uploadResp.public_url

          // Assistant confirmation bubble with better formatting
          const confirmMsg = uploadResp?.rows
            ? `✅ Successfully uploaded **${uploadedFile.name}**\n\n📊 Dataset contains **${uploadResp.rows} rows** and **${uploadResp.columns?.length || 0} columns**\n\nYou can now ask me to generate synthetic data based on this dataset!`
            : `✅ Successfully uploaded **${uploadedFile.name}**`
          
          await pushMessage({
            type: 'assistant',
            content: confirmMsg,
            data: {
              dataset_id: uploadResp?.dataset_id,
              columns: uploadResp?.columns,
              rows: uploadResp?.rows,
              file_url: uploadResp?.public_url,
              file_name: uploadedFile.name,
            },
          })

          setUploadedFile(null)
          setActiveDatasetId(datasetId || null)
        } catch (uploadErr: any) {
          const uploadMessage = uploadErr instanceof ApiError ? uploadErr.message : uploadErr?.message || 'File upload failed'
          setMessages(prev => prev.map(m => (m.id === loader.id ? { ...m, content: `❌ File upload failed: ${uploadMessage}` } : m)))
          toast.error(`Upload failed: ${uploadMessage}`)
          setUploadedFile(null)
          setIsProcessing(false)
          return
        }
      } else {
        datasetId = activeDatasetId || undefined
      }

      // Send chat with dataset context
      const resp = await apiService.sendChatMessage(messageText || '', cid, datasetId)
      const assistantMessage = resp?.response || 'Sorry — no response'
      const intent = resp?.intent || {}

      // Update loader message with assistant response
      setMessages(prev => prev.map(m => (m.id === loader.id ? { ...m, content: assistantMessage, timestamp: Date.now() } : m)))

      // Check if intent is to generate synthetic data
      // Two modes: 1) Dataset-based (requires datasetId) 2) Schema-based (requires intent.schema)
      if (intent.action === 'generate' && intent.num_rows && !intent.needs_clarification && (datasetId || intent.schema)) {
        try {
          // Add a generation progress message
          const genMessage = await pushMessage({
            type: 'assistant',
            content: `🔄 Generating ${intent.num_rows} synthetic rows...\n\nThis may take 1-3 minutes depending on dataset complexity.`,
            data: { is_synthetic: true }
          })

          // Trigger generation job (pass schema if no dataset)
          const genResp = await apiService.generateData(intent.num_rows, datasetId, intent.schema)
          
          if (genResp?.job_id) {
            setActiveJobId(genResp.job_id)
            // Start polling for job completion
            pollJobStatus(genResp.job_id, genMessage.id, intent.num_rows)
          }
        } catch (genErr: any) {
          const genErrMsg = genErr instanceof ApiError ? genErr.message : genErr?.message || 'Generation failed'
          await pushMessage({
            type: 'assistant',
            content: `❌ Generation failed: ${genErrMsg}`
          })
          toast.error(genErrMsg)
          setIsProcessing(false)
        }
      } else {
        setIsProcessing(false)
      }

      try {
        if (chatId && !chatId.startsWith('temp-')) {
          await createMessage(chatId, { ...loader, content: assistantMessage } as any)
        }
      } catch (e) {
        console.debug('Failed to save assistant message', e)
      }
    } catch (err: any) {
      console.error('Chat send error', err)
      const em = err instanceof ApiError ? err.message : err?.message || 'Request failed'
      setMessages(prev => prev.map(m => (m.content === '💭 Thinking...' ? { ...m, content: `❌ Error: ${em}` } : m)))
      toast.error(em)
      setIsProcessing(false)
    }
  }

  const triggerFilePicker = () => fileInputRef.current?.click()

  const hasUserMessages = messages.some(m => m.type === 'user')

  return (
    <div className="flex-1 flex flex-col h-full bg-[#212121] text-white">
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.tsv,.txt,.json,.xls,.xlsx,image/*,video/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleFileSelect(f)
          if (fileInputRef.current) fileInputRef.current.value = ''
        }}
      />

      {!hasUserMessages ? (
        <EmptyState
          inputText={inputText}
          setInputText={setInputText}
          onSubmit={() => handleSend()}
          onFileClick={triggerFilePicker}
          isGenerating={isProcessing}
          onFileSelect={handleFileSelect}
          uploadedFile={uploadedFile}
          onRemoveUploadedFile={() => setUploadedFile(null)}
          onFileError={handleFileError}
        />
      ) : (
        <>
          <div className="flex-1 overflow-auto">
            <div className="max-w-3xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6">
              {messages.map(m => (
                <MessageComponent key={m.id} message={m} onDownload={() => downloadCSV(m.data ?? null)} />
              ))}
              <div ref={endRef} />
            </div>
          </div>

          {isProcessing && <LoadingDots />}

          {/* ChatGPT-style input */}
          <div className="sticky bottom-0 p-3 sm:p-4 bg-[#212121]">
            <div className="max-w-3xl mx-auto">
              <form onSubmit={(e) => {
                e.preventDefault()
                if (!isProcessing) handleSend()
              }}>
                <PromptBox 
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  disabled={isProcessing}
                  onFileSelect={handleFileSelect}
                  uploadedFile={uploadedFile}
                  onRemoveUploadedFile={() => setUploadedFile(null)}
                  onFileError={handleFileError}
                />
              </form>
              <p className="text-center text-[10px] sm:text-[11px] text-gray-600 mt-2">
                Press Enter to send • Shift+Enter for new line
              </p>
            </div>
          </div>

          <div className="text-[10px] sm:text-xs text-gray-600 text-center py-2 px-3 sm:px-4">Powered by Mistral & SDV</div>
        </>
      )}
    </div>
  )
}

