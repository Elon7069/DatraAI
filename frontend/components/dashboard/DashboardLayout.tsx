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
  const [sidebarOpen, setSidebarOpen] = useState(true)

  return (
    <div className="flex h-screen bg-[#000000] overflow-hidden">
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

      <div className="flex-1 flex flex-col overflow-hidden">
        <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} showMenuButton />

        {/* Page Heading (optional) */}
        {(title || subtitle) && (
          <div className="border-b border-[#1A1A1A] bg-[#0A0A0A]">
            <div className="max-w-6xl mx-auto px-6 py-6">
              {title && <h1 className="text-2xl font-bold text-[#EDEDED]">{title}</h1>}
              {subtitle && (
                <p className="text-[#A1A1A1] mt-1">{subtitle}</p>
              )}
            </div>
          </div>
        )}

        {/* Main */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
