'use client'

import { motion } from 'framer-motion'

export default function LoadingDots() {
  return (
    <div className="flex items-center gap-1.5 py-1">
      <motion.span
        className="w-2 h-2 rounded-full bg-[white]"
        animate={{ y: ['0%', '-60%', '0%'] }}
        transition={{
          duration: 0.6,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 0,
        }}
      />
      <motion.span
        className="w-2 h-2 rounded-full bg-[white]"
        animate={{ y: ['0%', '-60%', '0%'] }}
        transition={{
          duration: 0.6,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 0.15,
        }}
      />
      <motion.span
        className="w-2 h-2 rounded-full bg-[white]"
        animate={{ y: ['0%', '-60%', '0%'] }}
        transition={{
          duration: 0.6,
          repeat: Infinity,
          ease: 'easeInOut',
          delay: 0.3,
        }}
      />
    </div>
  )
}






