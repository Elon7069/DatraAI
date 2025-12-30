'use client'

import { motion } from 'framer-motion'
import { Download, FileSpreadsheet, Image as ImageIcon, FileText, File as FileIcon } from 'lucide-react'
import clsx from 'clsx'
import { useState } from 'react'

export interface Message {
  id: string
  type: 'user' | 'assistant'
  content: string
  data?: {
    dataset_id?: string
    columns?: string[]
    rows?: number
    file_url?: string
    synthetic_csv?: string
    file_name?: string
    file_size?: number
  }
  timestamp: number
}

interface MessageProps {
  message: Message
  onDownload?: (data: any) => void
}

function FilePreviewCard({ fileName, fileUrl, rows, columns }: { fileName?: string, fileUrl?: string, rows?: number, columns?: string[] }) {
  const getFileIcon = () => {
    if (!fileName) return <FileIcon className="w-4 h-4 sm:w-5 sm:h-5" />
    const ext = fileName.split('.').pop()?.toLowerCase()
    if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext || '')) return <ImageIcon className="w-4 h-4 sm:w-5 sm:h-5" />
    if (['csv', 'xlsx', 'xls'].includes(ext || '')) return <FileSpreadsheet className="w-4 h-4 sm:w-5 sm:h-5" />
    if (['pdf'].includes(ext || '')) return <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
    return <FileIcon className="w-4 h-4 sm:w-5 sm:h-5" />
  }

  const isImage = fileName && ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(fileName.split('.').pop()?.toLowerCase() || '')
  const isPdf = fileName && fileName.toLowerCase().endsWith('.pdf')

  return (
    <div className="mt-2 rounded-xl overflow-hidden border border-[#404040] bg-[#1F1F1F] max-w-xs sm:max-w-sm hover:border-[#565656] transition-colors">
      {/* Image Preview */}
      {isImage && fileUrl ? (
        <div className="w-full aspect-video bg-[#2A2A2A] flex items-center justify-center overflow-hidden">
          <img src={fileUrl} alt={fileName} className="w-full h-full object-cover" />
        </div>
      ) : (
        /* File Icon Header */
        <div className="p-2.5 sm:p-3 flex items-center gap-2 sm:gap-3">
          <div className={clsx(
            "w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center",
            isPdf ? "bg-red-500/10 text-red-400" : "bg-[#2A2A2A] text-gray-400"
          )}>
            {getFileIcon()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs sm:text-sm font-medium text-gray-200 truncate">{fileName || 'Uploaded file'}</p>
            {rows !== undefined ? (
              <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5">{rows.toLocaleString()} rows × {columns?.length || 0} columns</p>
            ) : isPdf ? (
              <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5">PDF Document</p>
            ) : null}
          </div>
        </div>
      )}
      
      {/* Dataset Info for Images */}
      {(rows !== undefined || columns) && isImage && (
        <div className="px-2.5 sm:px-3 py-2 border-t border-[#404040] bg-[#1A1A1A]">
          <div className="flex items-center gap-2 text-[10px] sm:text-xs text-gray-400">
            <FileSpreadsheet className="w-3 h-3 sm:w-4 sm:h-4" />
            <span>{rows?.toLocaleString()} rows × {columns?.length || 0} columns</span>
          </div>
        </div>
      )}
    </div>
  )
}

export default function MessageComponent({ message, onDownload }: MessageProps) {
  const isUser = message.type === 'user'
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }

  // Extract file name from content if present (e.g., "📎 users_data.csv")
  const extractedFileName = message.content.match(/📎\s*(.+?)$/)?.[1] || message.data?.file_name

  const renderDatasetInfo = () => {
    const isSyntheticData = message.data?.is_synthetic === true
    const hasUploadData = (message.data?.columns || message.data?.rows || extractedFileName) && !isSyntheticData
    
    // Check if we have synthetic data to download - check all possible URL fields
    const hasSyntheticDownload = isSyntheticData && (message.data?.synthetic_csv || message.data?.download_url || message.data?.file_url)
    
    // Debug logging
    console.log('🔍 Message renderDatasetInfo:', {
      messageId: message.id,
      isSyntheticData,
      hasUploadData,
      hasSyntheticDownload,
      data: message.data,
      hasOnDownload: !!onDownload,
      synthetic_csv: !!message.data?.synthetic_csv,
      download_url: message.data?.download_url,
      file_url: message.data?.file_url
    })
    
    if (!hasSyntheticDownload && !hasUploadData) return null

    return (
      <div className="space-y-3">
        {/* File Preview Card - Only for uploaded files */}
        {hasUploadData && (
          <FilePreviewCard 
            fileName={extractedFileName}
            fileUrl={message.data?.file_url}
            rows={message.data?.rows}
            columns={message.data?.columns}
          />
        )}

        {/* Download Button - ONLY for synthetic data */}
        {isSyntheticData && hasSyntheticDownload && (
          <button
            onClick={() => onDownload && onDownload(message.data)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-black text-sm font-semibold hover:bg-gray-200 transition-colors active:scale-95 shadow-sm"
          >
            <Download className="w-4 h-4" strokeWidth={2.5} />
            Download Synthetic Data CSV
          </button>
        )}
      </div>
    )
  }

  // Clean the message content (remove file attachment indicator for display)
  const cleanContent = message.content.replace(/📎\s*.+?$/g, '').trim()
  const hasFileAttachment = extractedFileName && message.type === 'user'

  // Simple markdown-like formatting
  const formatContent = (text: string) => {
    return text
      .split('\n')
      .map((line, i) => {
        // Bold text **text**
        const formatted = line.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold">$1</strong>')
        return <span key={i} dangerouslySetInnerHTML={{ __html: formatted }} />
      })
      .reduce((acc: any[], curr, i) => (i === 0 ? [curr] : [...acc, <br key={`br-${i}`} />, curr]), [])
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.2 }}
      className={clsx('flex mb-4 group', isUser ? 'justify-end' : 'justify-start')}
    >
      <div className={clsx('max-w-[46rem] w-full', isUser ? 'ml-auto' : 'mr-auto')}>
        <div
          className={clsx(
            'relative rounded-3xl px-5 py-3 shadow-sm',
            isUser ? 'bg-[#2f2f2f] text-gray-100' : 'bg-transparent text-gray-100'
          )}
        >
          <div className="space-y-2">
            {cleanContent && <div className="whitespace-pre-wrap leading-relaxed text-[15px]">{formatContent(cleanContent)}</div>}
            {renderDatasetInfo()}
          </div>
        </div>
      </div>
    </motion.div>
  )
}

