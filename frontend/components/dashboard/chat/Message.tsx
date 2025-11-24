'use client'

import { Sparkles, Download, Edit3, Trash2 } from 'lucide-react'
import { motion } from 'framer-motion'
import DataTable from '@/components/DataTable'
import ValidationPanel, { ValidationReport } from '@/components/ValidationPanel'
import BiasPanel, { BiasReport } from '@/components/BiasPanel'

export interface Message {
  id: string
  type: 'user' | 'assistant'
  content: string
  data?: any
  timestamp: number
  isEditing?: boolean
  job_id?: string
  dataset_id?: string
}

interface MessageProps {
  message: Message
  onEdit?: (id: string, content: string) => void
  onDelete?: (id: string) => void
  onDownload?: (data: any) => void
  isEditing?: boolean
  editContent?: string
  onEditChange?: (content: string) => void
  onSaveEdit?: () => void
  onCancelEdit?: () => void
}

export default function MessageComponent({
  message,
  onEdit,
  onDelete,
  onDownload,
  isEditing,
  editContent,
  onEditChange,
  onSaveEdit,
  onCancelEdit,
}: MessageProps) {
  const isUser = message.type === 'user'

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-6`}
    >
      <div className={`max-w-3xl ${isUser ? 'ml-auto' : 'mr-auto'} w-full`}>
        <div
          className={`rounded-xl p-4 ${
            isUser
              ? 'bg-white text-black'
              : 'bg-[#0A0A0A] border border-[#1A1A1A] text-[#EDEDED]'
          }`}
        >
          <div className="flex items-start gap-3">
            {/* AI Icon */}
            {!isUser && (
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-white flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-black" strokeWidth={2} />
              </div>
            )}

            {/* Message Content */}
            <div className="flex-1 min-w-0">
              {isEditing ? (
                <div className="space-y-3">
                  <textarea
                    value={editContent}
                    onChange={(e) => onEditChange?.(e.target.value)}
                    className="w-full p-3 rounded-lg bg-[#000000] border border-[#1A1A1A] text-[#EDEDED] focus:outline-none focus:border-white focus:ring-1 focus:ring-white resize-none"
                    rows={3}
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={onSaveEdit}
                      className="px-4 py-2 rounded-lg bg-white text-black text-sm font-medium hover:bg-gray-200 transition-colors active:scale-95"
                    >
                      Save
                    </button>
                    <button
                      onClick={onCancelEdit}
                      className="px-4 py-2 rounded-lg bg-[#161616] border border-[#1A1A1A] text-[#A1A1A1] text-sm font-medium hover:bg-[#0A0A0A] transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="whitespace-pre-wrap leading-relaxed">
                    {message.content}
                  </p>

                  {/* Data Display */}
                  {(message.data?.synthetic_csv ||
                    message.data?.download_url ||
                    message.data?.data) && (
                    <div className="mt-4 space-y-4">
                      {message.data?.data && Array.isArray(message.data.data) && (
                        <div className="bg-[#000000] rounded-lg p-4 border border-[#1A1A1A]">
                          <DataTable data={message.data.data.slice(0, 5)} />
                        </div>
                      )}
                      {onDownload && (
                        <button
                          onClick={() => onDownload(message.data)}
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white text-black text-sm font-medium hover:bg-gray-200 transition-colors active:scale-95"
                        >
                          <Download className="w-4 h-4" strokeWidth={2} />
                          Download CSV
                        </button>
                      )}
                    </div>
                  )}

                  {/* Validation Panel */}
                  {!isUser &&
                    (message.data?.validation ||
                      message.data?.job_status?.validation) && (
                      <div className="mt-4">
                        <ValidationPanel
                          validation={
                            (message.data?.validation ||
                              message.data?.job_status
                                ?.validation) as ValidationReport
                          }
                        />
                      </div>
                    )}

                  {/* Bias Panel */}
                  {!isUser &&
                    (message.data?.bias_report ||
                      message.data?.job_status?.bias_report) && (
                      <div className="mt-4">
                        <BiasPanel
                          bias={
                            (message.data?.bias_report ||
                              message.data?.job_status?.bias_report) as BiasReport
                          }
                        />
                      </div>
                    )}

                  {/* Edit/Delete Actions for User Messages */}
                  {isUser && (onEdit || onDelete) && (
                    <div className="flex gap-2 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                      {onEdit && (
                        <button
                          onClick={() => onEdit(message.id, message.content)}
                          className="p-1 rounded hover:bg-black/20 transition-colors"
                          title="Edit message"
                        >
                          <Edit3 className="w-3 h-3" strokeWidth={2} />
                        </button>
                      )}
                      {onDelete && (
                        <button
                          onClick={() => onDelete(message.id)}
                          className="p-1 rounded hover:bg-black/20 transition-colors"
                          title="Delete message"
                        >
                          <Trash2 className="w-3 h-3" strokeWidth={2} />
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}


