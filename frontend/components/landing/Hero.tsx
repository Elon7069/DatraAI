'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import { Button } from '@/components/yc/Button'

export default function Hero() {
  return (
    <section className="relative overflow-hidden bg-[#000000] px-6 pt-48 pb-40">
      {/* Optional subtle grid pattern */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1A1A1A_1px,transparent_1px),linear-gradient(to_bottom,#1A1A1A_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-[0.02]" />
      
      <div className="relative max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-20 items-center">
          {/* Left Column - Text */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#252525] bg-[#0A0A0A] text-sm font-medium mb-12">
              <Sparkles className="w-4 h-4 text-[white]" />
              <span className="text-[#999999]">AI-Powered Synthetic Data Platform</span>
            </div>

            {/* Heading - Larger and more spaced like Scale AI */}
            <h1 className="text-6xl lg:text-7xl font-light tracking-tight text-white mb-8 leading-[1.15]">
              Generate synthetic data that protects privacy
            </h1>

            {/* Subheading */}
            <p className="text-lg text-[#999999] mb-12 max-w-[600px] leading-relaxed">
              Enterprise-grade synthetic data for testing, analytics, and compliance. GDPR & HIPAA compliant.
            </p>

            {/* CTA Buttons */}
            <div className="flex items-start mb-20">
              <Link href="/dashboard">
                <Button variant="primary" size="sm">
                  Book a Demo →
                </Button>
              </Link>
            </div>

            {/* Stats - More spacing like Scale AI */}
            <div className="grid grid-cols-3 gap-12 pt-12 border-t border-[#1A1A1A]">
              {[
                { value: '10M+', label: 'Rows Generated' },
                { value: '99.9%', label: 'Accuracy' },
                { value: '< 1min', label: 'Avg Time' },
              ].map((stat, i) => (
                <div key={i}>
                  <div className="text-4xl font-light text-white mb-2">{stat.value}</div>
                  <div className="text-sm text-[#666666]">{stat.label}</div>
                </div>
              ))}
            </div>
          </motion.div>

          {/* Right Column - Visual Demo */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative"
          >
            <div className="relative bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl p-8">
              {/* Terminal-style header */}
              <div className="flex items-center gap-2 mb-6 pb-4 border-b border-[#1A1A1A]">
                <div className="w-3 h-3 rounded-full bg-[#666666]" />
                <div className="w-3 h-3 rounded-full bg-[#666666]" />
                <div className="w-3 h-3 rounded-full bg-[#666666]" />
                <span className="ml-2 text-sm text-[#666666] font-mono">synthetic_data.csv</span>
              </div>

              {/* Data table preview */}
              <div className="space-y-3 font-mono text-sm">
                {/* Header row */}
                <div className="flex gap-6 text-[white] font-semibold">
                  <span className="w-12">ID</span>
                  <span className="w-32">Name</span>
                  <span className="w-32">Email</span>
                  <span className="w-24">Age</span>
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
                    className="flex gap-6 text-[#999999]"
                  >
                    <span className="w-12">{row.id}</span>
                    <span className="w-32">{row.name}</span>
                    <span className="w-32">{row.email}</span>
                    <span className="w-24">{row.age}</span>
                  </motion.div>
                ))}
              </div>

              {/* Status indicator */}
              <div className="mt-6 pt-4 border-t border-[#1A1A1A] flex items-center justify-between">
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


