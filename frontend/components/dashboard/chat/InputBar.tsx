'use client'

import { useRef, useState, useCallback } from 'react'
import { Paperclip, Send, X, Image as ImageIcon, FileSpreadsheet, FileText } from 'lucide-react'
import clsx from 'clsx'

interface InputBarProps {
  inputText: string
  setInputText: (text: string) => void
  onSubmit: () => void
  onFileClick: () => void
  uploadedFile: File | null
  onRemoveFile: () => void
  isGenerating: boolean
}

export default function InputBar({
  inputText,
  setInputText,
  onSubmit,
  onFileClick,
  uploadedFile,
  onRemoveFile,
  isGenerating,
}: InputBarProps) {
  const textAreaRef = useRef<HTMLTextAreaElement>(null)
  const [isDragging, setIsDragging] = useState(false)

  /** Auto-grow textarea */
  const resizeTextarea = (ta: HTMLTextAreaElement) => {
    ta.style.height = 'auto'
    ta.style.height = `${Math.min(200, ta.scrollHeight)}px`
  }

  /** ENTER handler */
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (inputText.trim() || uploadedFile) onSubmit()
    }
  }

  /** DRAG + DROP UPLOAD */
  const handleDragOver = useCallback((e: any) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback(() => {
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback(
    (e: any) => {
      e.preventDefault()
      setIsDragging(false)

      const file = e.dataTransfer.files?.[0]
      if (file) onFileClick() // Will open file input
    },
    [onFileClick]
  )

  /** Dynamic file icon for preview */
  const fileIcon = (() => {
    if (!uploadedFile) return null
    const type = uploadedFile.type

    if (type.includes('image')) return <ImageIcon className="w-5 h-5 text-blue-400" />
    if (type.includes('csv') || type.includes('sheet') || uploadedFile.name.endsWith('.xlsx'))
      return <FileSpreadsheet className="w-5 h-5 text-green-400" />
    return <FileText className="w-5 h-5 text-gray-300" />
  })()

  const isImageFile = uploadedFile?.type.includes('image')

  return (
    <div
      className={clsx(
        'sticky bottom-0 p-3 sm:p-4 md:p-5 bg-black transition',
        isDragging && 'bg-[#111111]'
      )}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className="max-w-3xl mx-auto">

        {/* FILE PREVIEW (Compact) */}
        {uploadedFile && (
          <div className="mb-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#404040] bg-[#2A2A2A] max-w-xs">
            <div className="w-6 h-6 rounded flex items-center justify-center flex-shrink-0">
              {fileIcon}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-gray-200 truncate">{uploadedFile.name}</p>
            </div>
            <button
              onClick={onRemoveFile}
              className="p-1 rounded hover:bg-[#404040] transition flex-shrink-0"
              aria-label="Remove file"
            >
              <X className="w-3 h-3 text-gray-400" />
            </button>
          </div>
        )}

        {/* INPUT WRAPPER (ChatGPT style) */}
        <div
          className={clsx(
            'flex items-end gap-2 p-3 rounded-3xl bg-[#2f2f2f] border border-[#404040]',
            'shadow-sm transition-all',
            'focus-within:border-[#565656]'
          )}
        >
          {/* Textarea */}
          <textarea
            ref={textAreaRef}
            value={inputText}
            rows={1}
            maxLength={5000}
            disabled={isGenerating}
            onChange={(e) => {
              setInputText(e.target.value)
              resizeTextarea(e.currentTarget)
            }}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-transparent text-gray-100 resize-none outline-none placeholder:text-gray-500"
            placeholder="Message Datra AI"
            style={{ maxHeight: '200px' }}
          />

          {/* Upload Button (GPT icon style) */}
          <button
            onClick={onFileClick}
            disabled={isGenerating}
            className="p-2 rounded-lg hover:bg-[#222] text-gray-400 hover:text-white transition disabled:opacity-40"
          >
            <Paperclip className="w-5 h-5" />
          </button>

          {/* Send Button */}
          <button
            onClick={onSubmit}
            disabled={(!inputText.trim() && !uploadedFile) || isGenerating}
            className={clsx(
              'p-2 rounded-lg bg-white text-black transition active:scale-95',
              'disabled:opacity-40 disabled:cursor-not-allowed disabled:bg-[#565656]'
            )}
          >
            <Send className="w-5 h-5" strokeWidth={2} />
          </button>
        </div>

        <p className="text-center text-[11px] text-gray-600 mt-2">
          Press Enter to send • Shift+Enter for new line
        </p>
      </div>
    </div>
  )
}

