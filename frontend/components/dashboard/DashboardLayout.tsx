'use client'

import { useState } from 'react'
import Sidebar from '@/components/dashboard/Sidebar'
import Header from '@/components/dashboard/Header'

interface DashboardLayoutProps {
  title?: string
  subtitle?: string
  children: React.ReactNode
  rightActions?: React.ReactNode
}

export default function DashboardLayout({ title, subtitle, children, rightActions }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false) // Start closed on mobile

  return (
    <div className="flex h-screen bg-[#212121] overflow-hidden">
      {/* Sidebar - Hidden on mobile, overlay on small screens */}
      <div className={`
        fixed lg:relative inset-0 z-50 lg:z-auto
        ${sidebarOpen ? 'block' : 'hidden lg:block'}
      `}>
        {/* Mobile overlay */}
        {sidebarOpen && (
          <div 
            className="fixed inset-0 bg-black/70 lg:hidden z-40 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <div className="relative h-full">
          <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden w-full">
        <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} showMenuButton />

        {/* Page Heading (optional) */}
        {(title || subtitle) && (
          <div className="border-b border-[#404040] bg-[#2A2A2A]">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4 lg:py-6">
              {title && <h1 className="text-lg sm:text-xl lg:text-2xl font-bold text-[#EDEDED]">{title}</h1>}
              {subtitle && (
                <p className="text-xs sm:text-sm lg:text-base text-[#A1A1A1] mt-1">{subtitle}</p>
              )}
            </div>
          </div>
        )}

        {/* Main */}
        <main className="flex-1 overflow-y-auto">
          <div className="h-full w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
