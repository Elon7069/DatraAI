'use client'

import { Sparkles } from 'lucide-react'
import { motion } from 'framer-motion'
import { PromptBox } from '@/components/ui/chatgpt-prompt-input'

interface EmptyStateProps {
  inputText: string
  setInputText: (text: string) => void
  onSubmit: () => void
  onFileClick: () => void
  isGenerating: boolean
  onFileSelect?: (file: File) => void
  uploadedFile?: File | null
  onRemoveUploadedFile?: () => void
  onFileError?: (error: string) => void
}

export default function EmptyState({ 
  inputText, 
  setInputText, 
  onSubmit, 
  onFileClick,
  isGenerating,
  onFileSelect,
  uploadedFile,
  onRemoveUploadedFile,
  onFileError
}: EmptyStateProps) {
  const quickActions = [
    { 
      label: 'Generate customer data', 
      prompt: 'Generate 500 rows of customer data with name, email, age, and location',
      icon: 'data'
    },
    { 
      label: 'Upload and enhance', 
      prompt: 'Upload your file to generate similar synthetic data',
      isUpload: true,
      icon: 'upload'
    },
    { 
      label: 'Create financial records', 
      prompt: 'Generate 1000 rows of transaction data with amount, date, and merchant',
      icon: 'finance'
    },
    { 
      label: 'Build healthcare dataset', 
      prompt: 'Generate 300 patient records with demographics and medical history',
      icon: 'health'
    },
  ]

  return (
    <div className="flex-1 flex items-center justify-center p-4 md:p-8 bg-[#000000]">
      <div className="w-full max-w-3xl">
        {/* Hero Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8 md:mb-12"
        >
          <h1 className="text-2xl md:text-4xl lg:text-5xl font-bold text-[#EDEDED] mb-3 md:mb-4 tracking-tight">
            What type of synthetic data you want to generate?
          </h1>
          <p className="text-sm md:text-lg text-[#A1A1A1] leading-relaxed px-2">
            Generate privacy-safe synthetic data with AI-powered precision
          </p>
        </motion.div>

        {/* PromptBox Component */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-6 md:mb-8"
        >
          <form onSubmit={(e) => {
            e.preventDefault()
            if (!isGenerating) onSubmit()
          }}>
            <PromptBox 
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isGenerating}
              onFileSelect={onFileSelect}
              uploadedFile={uploadedFile}
              onRemoveUploadedFile={onRemoveUploadedFile}
              onFileError={onFileError}
            />
          </form>
        </motion.div>

        {/* Help Text */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-center text-xs text-[#6B6B6B] mt-6 md:mt-8 px-2"
        >
          Powered by advanced AI • GDPR & HIPAA compliant • Enterprise-grade security
        </motion.p>
      </div>
    </div>
  )
}


