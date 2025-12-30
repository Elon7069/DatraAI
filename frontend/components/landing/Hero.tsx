'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#000000] px-4 sm:px-6 lg:px-8 pt-20 sm:pt-28 md:pt-36 lg:pt-44 pb-12 sm:pb-20 md:pb-28 lg:pb-36">
      {/* Optional subtle grid pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1A1A1A_1px,transparent_1px),linear-gradient(to_bottom,#1A1A1A_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-[0.02]" />
      
      <div className="relative max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-10 sm:gap-12 lg:gap-20 items-center">
          {/* Left Column - Text */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-full border border-[#252525] bg-[#0A0A0A] text-xs sm:text-sm font-medium mb-6 sm:mb-8">
              <Sparkles className="w-4 h-4 text-[white]" />
              <span className="text-[#999999]">AI-Powered Synthetic Data</span>
            </div>

            {/* Heading - Optimized for mobile readability */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-light tracking-tight text-white mb-4 sm:mb-5 lg:mb-7 leading-[1.1] sm:leading-[1.15]">
              Generate synthetic data that protects privacy
            </h1>

            {/* Subheading */}
            <p className="text-sm sm:text-base lg:text-lg text-[#999999] mb-8 sm:mb-10 lg:mb-12 max-w-[600px] leading-relaxed">
              Enterprise-grade synthetic data for testing, analytics, and compliance. GDPR & HIPAA compliant.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4 mb-10 sm:mb-14 lg:mb-20">
              <a href="https://cal.com/datraai/30min" target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
                <Button variant="primary" size="yc-sm" className="text-sm sm:text-base w-full sm:w-auto h-11 sm:h-auto">
                  Book a Demo →
                </Button>
              </a>
            </div>

            {/* Stats - Mobile optimized */}
            <div className="grid grid-cols-3 gap-3 sm:gap-6 lg:gap-12 pt-6 sm:pt-10 lg:pt-12 border-t border-[#1A1A1A]">
              {[
                { value: '10M+', label: 'Rows Generated' },
                { value: '99.9%', label: 'Accuracy' },
                { value: '< 1min', label: 'Avg Time' },
              ].map((stat, i) => (
                <div key={i}>
                  <div className="text-xl sm:text-2xl lg:text-3xl xl:text-4xl font-light text-white mb-1">{stat.value}</div>
                  <div className="text-[10px] sm:text-xs lg:text-sm text-[#666666] leading-tight">{stat.label}</div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right Column - Visual Demo */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative mt-8 lg:mt-0"
          >
            <div className="relative bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl p-4 sm:p-6 lg:p-8 overflow-x-auto">
              {/* Terminal-style header */}
              <div className="flex items-center gap-2 mb-4 sm:mb-6 pb-3 sm:pb-4 border-b border-[#1A1A1A]">
                <div className="w-2 h-2 sm:w-3 sm:h-3 rounded-full bg-[#666666]" />
                <div className="w-2 h-2 sm:w-3 sm:h-3 rounded-full bg-[#666666]" />
                <div className="w-2 h-2 sm:w-3 sm:h-3 rounded-full bg-[#666666]" />
                <span className="ml-2 text-xs sm:text-sm text-[#666666] font-mono">synthetic_data.csv</span>
              </div>

              {/* Data table preview */}
              <div className="space-y-2 sm:space-y-3 font-mono text-xs sm:text-sm min-w-[300px]">
                {/* Header row */}
                <div className="flex gap-3 sm:gap-6 text-[white] font-semibold">
                  <span className="w-8 sm:w-12">ID</span>
                  <span className="w-20 sm:w-32">Name</span>
                  <span className="w-24 sm:w-32 hidden sm:inline">Email</span>
                  <span className="w-12 sm:w-24">Age</span>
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
                    className="flex gap-3 sm:gap-6 text-[#999999]"
                  >
                    <span className="w-8 sm:w-12">{row.id}</span>
                    <span className="w-20 sm:w-32 truncate">{row.name}</span>
                    <span className="w-24 sm:w-32 hidden sm:inline truncate">{row.email}</span>
                    <span className="w-12 sm:w-24">{row.age}</span>
                  </motion.div>
                ))}
              </div>

              {/* Status indicator */}
              <div className="mt-4 sm:mt-6 pt-3 sm:pt-4 border-t border-[#1A1A1A] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-[#00C853] animate-pulse" />
                  <span className="text-xs text-[#666666]">Generated in 0.8s</span>
                </div>
                <span className="text-xs text-[#666666]">4 rows · 100% privacy</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  )
}


