'use client'

import { Sparkles, Paperclip, Plus } from 'lucide-react'
import { motion } from 'framer-motion'

interface EmptyStateProps {
  inputText: string
  setInputText: (text: string) => void
  onSubmit: () => void
  onFileClick: () => void
  isGenerating: boolean
}

export default function EmptyState({ 
  inputText, 
  setInputText, 
  onSubmit, 
  onFileClick,
  isGenerating 
}: EmptyStateProps) {
  const quickActions = [
    { 
      label: 'Generate customer data', 
      prompt: 'Generate 500 rows of customer data with name, email, age, and location' 
    },
    { 
      label: 'Upload and enhance', 
      prompt: 'Upload your file to generate similar synthetic data',
      isUpload: true
    },
    { 
      label: 'Create financial records', 
      prompt: 'Generate 1000 rows of transaction data with amount, date, and merchant' 
    },
    { 
      label: 'Build healthcare dataset', 
      prompt: 'Generate 300 patient records with demographics and medical history' 
    },
  ]

  return (
    <div className="flex-1 flex items-center justify-center p-8 bg-[#000000]">
      <div className="w-full max-w-3xl">
        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#0A0A0A] border border-[#1A1A1A] mb-6">
            <Sparkles className="w-8 h-8 text-[white]" strokeWidth={1.5} />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-[#EDEDED] mb-4 tracking-tight">
            Data for Everyone
          </h1>
          <p className="text-lg text-[#A1A1A1] leading-relaxed">
            Generate privacy-safe synthetic data with AI-powered precision
          </p>
        </motion.div>

        {/* Large Input */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8"
        >
          <div className="relative">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && inputText.trim()) {
                  e.preventDefault()
                  onSubmit()
                }
              }}
              placeholder="Describe the data you need, or upload a file..."
              disabled={isGenerating}
              className="w-full px-6 py-4 pr-24 rounded-xl bg-[#0A0A0A] border-2 border-[#1A1A1A] text-[#EDEDED] placeholder:text-[#6B6B6B] focus:outline-none focus:border-[white] focus:ring-1 focus:ring-[white] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-2">
              <button
                onClick={onFileClick}
                disabled={isGenerating}
                className="p-2 rounded-lg bg-[#000000] border border-[#1A1A1A] text-[#A1A1A1] hover:text-[white] hover:border-[#252525] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title="Attach file"
              >
                <Paperclip className="w-4 h-4" strokeWidth={1.5} />
              </button>
              <button
                onClick={onSubmit}
                disabled={!inputText.trim() || isGenerating}
                className="p-2 rounded-lg bg-[white] text-black hover:bg-[white] transition-colors disabled:opacity-50 disabled:cursor-not-allowed active:scale-95"
                title="Send"
              >
                <Plus className="w-4 h-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        </motion.div>

        {/* Quick Actions Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-3"
        >
          {quickActions.map((action, index) => (
            <button
              key={index}
              onClick={() => {
                if (action.isUpload) {
                  onFileClick()
                } else {
                  setInputText(action.prompt)
                }
              }}
              disabled={isGenerating}
              className="p-4 rounded-xl bg-[#0A0A0A] border border-[#1A1A1A] text-left hover:border-[#252525] hover:bg-[#161616] transition-colors disabled:opacity-50 disabled:cursor-not-allowed group"
            >
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-[#000000] border border-[#1A1A1A] flex items-center justify-center group-hover:border-[white] transition-colors">
                  {action.isUpload ? (
                    <Paperclip className="w-4 h-4 text-[#A1A1A1] group-hover:text-[white]" strokeWidth={1.5} />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#A1A1A1] group-hover:text-[white]" strokeWidth={1.5} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#EDEDED] mb-1">
                    {action.label}
                  </p>
                  <p className="text-xs text-[#6B6B6B] line-clamp-2">
                    {action.prompt}
                  </p>
                </div>
              </div>
            </button>
          ))}
        </motion.div>

        {/* Help Text */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-center text-xs text-[#6B6B6B] mt-8"
        >
          Powered by advanced AI • GDPR & HIPAA compliant • Enterprise-grade security
        </motion.p>
      </div>
    </div>
  )
}


