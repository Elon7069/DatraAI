'use client'

import { useRef } from 'react'
import { Send, Paperclip, X } from 'lucide-react'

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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (inputText.trim() || uploadedFile) {
        onSubmit()
      }
    }
  }

  const handleInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const ta = e.currentTarget
    ta.style.height = 'auto'
    ta.style.height = Math.min(200, ta.scrollHeight) + 'px'
  }

  return (
    <div className="sticky bottom-0 border-t border-[#1A1A1A] bg-[#000000] p-4">
      <div className="max-w-4xl mx-auto">
        {/* File Preview */}
        {uploadedFile && (
          <div className="mb-3 flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-2 bg-[#0A0A0A] border border-[#1A1A1A] rounded-lg">
              <span className="text-sm text-[#EDEDED]">
                📎 {uploadedFile.name}
              </span>
              <button
                onClick={onRemoveFile}
                className="p-1 rounded hover:bg-[#161616] transition-colors"
                title="Remove file"
              >
                <X className="w-3 h-3 text-[#A1A1A1]" strokeWidth={2} />
              </button>
            </div>
            <span className="text-sm text-[#6B6B6B]">
              Type e.g. "generate 200 rows" and press Enter
            </span>
          </div>
        )}

        {/* Input Container */}
        <div className="flex items-end gap-2 p-3 border border-[#1A1A1A] rounded-xl bg-[#0A0A0A] hover:border-[#252525] focus-within:border-white focus-within:ring-1 focus-within:ring-white transition-all">
          <div className="flex-1">
            <textarea
              ref={textAreaRef}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              onInput={handleInput}
              placeholder="Ask me to generate synthetic data or upload a CSV file..."
              disabled={isGenerating}
              className="w-full resize-none border-none outline-none bg-transparent text-[#EDEDED] placeholder:text-[#6B6B6B] disabled:opacity-50 disabled:cursor-not-allowed"
              rows={1}
              style={{ maxHeight: '200px' }}
            />
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {/* Paperclip Button */}
            <button
              onClick={onFileClick}
              disabled={isGenerating}
              className="p-2 rounded-lg text-[#A1A1A1] hover:text-white hover:bg-[#161616] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Attach file"
            >
              <Paperclip className="w-4 h-4" strokeWidth={1.5} />
            </button>

            {/* Send Button */}
            <button
              onClick={onSubmit}
              disabled={(!inputText.trim() && !uploadedFile) || isGenerating}
              className="p-2 rounded-lg bg-white text-black hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
              title="Send message"
            >
              <Send className="w-4 h-4" strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Help Text */}
        <p className="text-xs text-[#6B6B6B] text-center mt-3">
          Press Enter to send • Shift + Enter for new line
        </p>
      </div>
    </div>
  )
}


