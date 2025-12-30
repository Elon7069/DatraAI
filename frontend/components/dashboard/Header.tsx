'use client'

import { Search, Menu, ArrowLeft } from 'lucide-react'
import { useRouter, usePathname } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import UserMenu from './UserMenu'

interface HeaderProps {
  onMenuClick?: () => void
  showMenuButton?: boolean
}

export default function Header({ onMenuClick, showMenuButton = false }: HeaderProps) {
  const { user } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  return (
    <header className="sticky top-0 z-50 h-14 md:h-16 border-b border-[#2A2A2A] bg-[#171717]/95 backdrop-blur-xl">
      <div className="h-full px-3 md:px-6 flex items-center justify-between gap-3 md:gap-6">
        {/* Left Section */}
        <div className="flex items-center gap-2 md:gap-4 flex-1 min-w-0">
          {/* Back Button - Always visible */}
          <button
            onClick={() => router.back()}
            className="p-2 rounded-lg text-[#A1A1A1] hover:text-[#EDEDED] hover:bg-[#2A2A2A] transition-colors flex-shrink-0"
            title="Go back"
          >
            <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
          </button>

          {/* Menu Button (Mobile) */}
          {showMenuButton && (
            <button
              onClick={onMenuClick}
              className="p-2 rounded-lg text-[#A1A1A1] hover:text-[#EDEDED] hover:bg-[#2A2A2A] transition-colors md:hidden flex-shrink-0"
              title="Toggle menu"
            >
              <Menu className="w-5 h-5" strokeWidth={1.5} />
            </button>
          )}

          {/* Search Bar - Hidden on very small screens */}
          <div className="relative max-w-md w-full hidden sm:block">
            {/* Logo */}
            <div className="absolute left-3 top-1/2 -translate-y-1/2 flex items-center gap-2.5">
              <img
                src="/logo.svg"
                alt="DatraAI Logo"
                width={22}
                height={22}
                className="flex-shrink-0"
              />
              <Search className="w-4 h-4 text-[#6B6B6B]" strokeWidth={1.5} />
            </div>
            <input
              type="text"
              placeholder="Search projects, datasets..."
              className="w-full h-9 md:h-10 pl-16 pr-16 rounded-lg bg-[#2A2A2A] border border-[#404040] text-[#EDEDED] text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:border-[#565656] focus:ring-1 focus:ring-[#565656] transition-colors"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 hidden md:block">
              <kbd className="px-2 py-0.5 rounded bg-[#212121] border border-[#404040] text-[#6B6B6B] text-xs font-mono">
                ⌘K
              </kbd>
            </div>
          </div>
        </div>

        {/* Right Section */}
        <div className="flex items-center gap-2 md:gap-4 flex-shrink-0">
          {/* User Menu */}
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

