'use client'

import { motion } from 'framer-motion'
import { Square } from 'lucide-react'

interface LoadingDotsProps {
  onStop?: () => void
  showStopButton?: boolean
}

export default function LoadingDots({ onStop, showStopButton = false }: LoadingDotsProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="flex items-center justify-center gap-3 py-6"
    >
      {/* Bouncing Dots */}
      <div className="flex gap-1.5">
        <motion.div
          className="w-2 h-2 rounded-full bg-white"
          animate={{
            y: ['0%', '-50%', '0%'],
          }}
          transition={{
            duration: 0.6,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: 0,
          }}
        />
        <motion.div
          className="w-2 h-2 rounded-full bg-white"
          animate={{
            y: ['0%', '-50%', '0%'],
          }}
          transition={{
            duration: 0.6,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: 0.15,
          }}
        />
        <motion.div
          className="w-2 h-2 rounded-full bg-white"
          animate={{
            y: ['0%', '-50%', '0%'],
          }}
          transition={{
            duration: 0.6,
            repeat: Infinity,
            ease: 'easeInOut',
            delay: 0.3,
          }}
        />
      </div>

      {/* Status Text */}
      <span className="text-sm text-[#A1A1A1]">AI is generating...</span>

      {/* Stop Button */}
      {showStopButton && onStop && (
        <button
          onClick={onStop}
          className="ml-2 px-3 py-1.5 rounded-lg bg-[#0A0A0A] border border-[#1A1A1A] text-[#A1A1A1] text-sm hover:bg-[#161616] hover:text-[#EDEDED] transition-colors flex items-center gap-1.5"
        >
          <Square className="w-3 h-3" strokeWidth={2} />
          Stop
        </button>
      )}
    </motion.div>
  )
}


