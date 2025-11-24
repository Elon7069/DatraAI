'use client'

import type { Message as ChatMessage, GenerationResult } from './ChatInterface'
import { Sparkles } from '@/components/yc/icons/Sparkles'
import LoadingDots from './LoadingDots'
import FilePreviewCard from './FilePreviewCard'
import ResultCard from './ResultCard'

interface MessageProps {
  message: ChatMessage
  onRemoveAttachment?: () => void
  onDownloadResult?: (result: GenerationResult) => void
  onViewDetails?: (result: GenerationResult) => void
}

export default function Message({
  message,
  onRemoveAttachment,
  onDownloadResult,
  onViewDetails,
}: MessageProps) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div className="flex max-w-3xl w-full items-end gap-3">
        {!isUser && (
          <div className="flex-shrink-0">
            <div className="w-8 h-8 rounded-full bg-[#0A0A0A] border border-[#1A1A1A] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[white]" />
            </div>
          </div>
        )}

        <div
          className={`flex-1 flex ${isUser ? 'justify-end' : 'justify-start'}`}
        >
          <div
            className={`rounded-xl px-6 py-4 max-w-[80%] text-sm leading-relaxed ${
              isUser
                ? 'bg-[white] text-black'
                : 'bg-[#0A0A0A] border border-[#1A1A1A] text-[#EDEDED]'
            }`}
          >
            {message.isLoading ? (
              <div className="flex items-center gap-2">
                <LoadingDots />
                <span className="text-xs text-[#A1A1A1]">Generating...</span>
              </div>
            ) : (
              <div className="space-y-4">
                {message.content && (
                  <p className={isUser ? '' : 'whitespace-pre-wrap'}>
                    {message.content}
                  </p>
                )}

                {!isUser && message.fileAttachment && (
                  <FilePreviewCard
                    file={message.fileAttachment}
                    onRemove={onRemoveAttachment}
                    onAnalyze={() => {
                      // Placeholder: analysis flow will be added in a later iteration
                      window.alert('File analysis will be available in a future update.')
                    }}
                  />
                )}

                {!isUser && message.resultCard && (
                  <ResultCard
                    result={message.resultCard}
                    onDownload={() => onDownloadResult?.(message.resultCard as GenerationResult)}
                    onViewDetails={() => onViewDetails?.(message.resultCard as GenerationResult)}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {isUser && (
          <div className="flex-shrink-0">
            <div className="w-8 h-8 rounded-full bg-[#0A0A0A] border border-[#1A1A1A] flex items-center justify-center text-xs font-medium text-[#EDEDED]">
              You
            </div>
          </div>
        )}
      </div>
    </div>
  )
}






