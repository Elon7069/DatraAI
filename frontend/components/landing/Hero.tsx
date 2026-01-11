'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#000000] px-5 sm:px-6 lg:px-8 pt-24 sm:pt-28 md:pt-36 lg:pt-44 pb-16 sm:pb-20 md:pb-28 lg:pb-36">
      {/* Optional subtle grid pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1A1A1A_1px,transparent_1px),linear-gradient(to_bottom,#1A1A1A_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-[0.02]" />
      
      <div className="relative max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-10 sm:gap-12 lg:gap-20 items-center">
          {/* Left Column - Text */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center lg:text-left"
          >
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-full border border-[#252525] bg-[#0A0A0A] text-sm sm:text-sm font-medium mb-7 sm:mb-8">
              <Sparkles className="w-4 h-4 text-[white]" />
              <span className="text-[#999999]">AI-Powered Synthetic Data</span>
            </div>

            {/* Heading - Optimized for mobile readability */}
            <h1 className="text-[2rem] sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-light tracking-wide text-white mb-5 sm:mb-5 lg:mb-7 leading-[1.3] sm:leading-[1.15]">
              Powering Physical AI with Realistic Synthetic Data
            </h1>

            {/* Subheading */}
            <p className="text-base sm:text-base lg:text-lg text-[#999999] mb-8 sm:mb-10 lg:mb-12 mx-auto lg:mx-0 max-w-[600px] leading-[1.7]">
              DatraAI generates scalable, realistic simulation and synthetic data to train, test, and validate robots without costly real-world collection.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-row items-center justify-center lg:justify-start gap-3 sm:gap-4 mb-12 sm:mb-14 lg:mb-20">
              <a href="https://cal.com/datraai/30min" target="_blank" rel="noopener noreferrer">
                <Button variant="primary" size="yc-sm" className="text-sm sm:text-base h-11 sm:h-auto px-5 sm:px-6 whitespace-nowrap">
                  Book Demo
                </Button>
              </a>
            </div>

            {/* Stats - Mobile optimized */}
            <div className="grid grid-cols-3 gap-4 sm:gap-6 lg:gap-12 pt-8 sm:pt-10 lg:pt-12 border-t border-[#1A1A1A]">
              {[
                { value: '10M+', label: 'Rows Generated' },
                { value: '99.9%', label: 'Accuracy' },
                { value: '< 1min', label: 'Avg Time' },
              ].map((stat, i) => (
                <div key={i}>
                  <div className="text-2xl sm:text-2xl lg:text-3xl xl:text-4xl font-light text-white mb-1.5">{stat.value}</div>
                  <div className="text-xs sm:text-xs lg:text-sm text-[#666666] leading-tight">{stat.label}</div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right Column - Visual Demo */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative mt-12 lg:mt-0"
          >
            <div className="relative bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl p-5 sm:p-6 lg:p-8 overflow-x-auto">
              {/* Terminal-style header */}
              <div className="flex items-center gap-2 mb-5 sm:mb-6 pb-4 sm:pb-4 border-b border-[#1A1A1A]">
                <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#666666]" />
                <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#666666]" />
                <div className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-[#666666]" />
                <span className="ml-2 text-sm sm:text-sm text-[#666666] font-mono">synthetic_data.csv</span>
              </div>

              {/* Data table preview */}
              <div className="space-y-3 sm:space-y-3 font-mono text-sm sm:text-sm min-w-[280px]">
                {/* Header row */}
                <div className="flex gap-4 sm:gap-6 text-[white] font-semibold">
                  <span className="w-10 sm:w-12">ID</span>
                  <span className="w-24 sm:w-32">Name</span>
                  <span className="w-24 sm:w-32 hidden sm:inline">Email</span>
                  <span className="w-14 sm:w-24">Age</span>
                </div>
                
                {/* Data rows */}
                {[
                  { id: '001', name: 'Alice Chen', email: 'a.chen@example.com', age: '32' },
                  { id: '002', name: 'Bob Smith', email: 'b.smith@example.com', age: '28' },
                  { id: '003', name: 'Carol Wang', email: 'c.wang@example.com', age: '45' },
                  { id: '004', name: 'David Lee', email: 'd.lee@example.com', age: '37' },
                ].map((row, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.5 + i * 0.1 }}
                    className="flex gap-4 sm:gap-6 text-[#999999]"
                  >
                    <span className="w-10 sm:w-12">{row.id}</span>
                    <span className="w-24 sm:w-32 truncate">{row.name}</span>
                    <span className="w-24 sm:w-32 hidden sm:inline truncate">{row.email}</span>
                    <span className="w-14 sm:w-24">{row.age}</span>
                  </motion.div>
                ))}
              </div>

              {/* Status indicator */}
              <div className="mt-5 sm:mt-6 pt-4 sm:pt-4 border-t border-[#1A1A1A] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#00C853] animate-pulse" />
                  <span className="text-sm text-[#666666]">Generated in 0.8s</span>
                </div>
                <span className="text-sm text-[#666666]">4 rows · 100% privacy</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}


