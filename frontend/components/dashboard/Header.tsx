'use client'

import { Search, Menu } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import UserMenu from './UserMenu'

interface HeaderProps {
  onMenuClick?: () => void
  showMenuButton?: boolean
}

export default function Header({ onMenuClick, showMenuButton = false }: HeaderProps) {
  const { user } = useAuth()

  return (
    <header className="sticky top-0 z-50 h-16 border-b border-[#1A1A1A] bg-[#0A0A0A]/80 backdrop-blur-xl">
      <div className="h-full px-6 flex items-center justify-between gap-6">
        {/* Left Section */}
        <div className="flex items-center gap-4 flex-1 min-w-0">
          {/* Menu Button (Mobile) */}
          {showMenuButton && (
            <button
              onClick={onMenuClick}
              className="p-2 rounded-lg text-[#A1A1A1] hover:text-[#EDEDED] hover:bg-[#161616] transition-colors md:hidden"
              title="Toggle menu"
            >
              <Menu className="w-5 h-5" strokeWidth={1.5} />
            </button>
          )}

          {/* Search Bar */}
          <div className="relative max-w-md w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6B6B6B]" strokeWidth={1.5} />
            <input
              type="text"
              placeholder="Search projects, datasets..."
              className="w-full h-10 pl-10 pr-16 rounded-lg bg-[#000000] border border-[#1A1A1A] text-[#EDEDED] text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-white focus:ring-1 focus:ring-white transition-colors"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <kbd className="px-2 py-0.5 rounded bg-[#161616] border border-[#1A1A1A] text-[#6B6B6B] text-xs font-mono">
                ⌘K
              </kbd>
            </div>
          </div>
        </div>

        {/* Right Section */}
        <div className="flex items-center gap-4">
          {/* User Menu */}
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

