'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { LogOut, Settings, KeyRound, User, ChevronDown, FileText } from 'lucide-react'

export default function UserMenu() {
  const { user, signOut } = useAuth()
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  if (!user) return null

  const menuItems = [
    {
      icon: User,
      label: 'Profile',
      onClick: () => {
        router.push('/dashboard/profile')
        setIsOpen(false)
      }
    },
    {
      icon: Settings,
      label: 'Settings',
      onClick: () => {
        router.push('/dashboard/settings')
        setIsOpen(false)
      }
    },
    {
      icon: KeyRound,
      label: 'API Keys',
      onClick: () => {
        router.push('/dashboard/api-keys')
        setIsOpen(false)
      }
    },
    {
      icon: FileText,
      label: 'Docs',
      onClick: () => {
        router.push('/dashboard/docs')
        setIsOpen(false)
      }
    },
    {
      icon: LogOut,
      label: 'Sign Out',
      onClick: () => {
        signOut()
        setIsOpen(false)
      },
      danger: true
    }
  ]

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[#161616] transition-colors"
      >
        <Avatar className="w-8 h-8 border border-[#1A1A1A]">
          <AvatarFallback className="bg-[#0A0A0A] text-[#EDEDED] text-sm font-medium">
            {user.email?.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <ChevronDown className={`w-4 h-4 text-[#A1A1A1] transition-transform ${isOpen ? 'rotate-180' : ''}`} strokeWidth={1.5} />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-56 bg-[#0A0A0A] border border-[#1A1A1A] rounded-lg shadow-lg z-50 overflow-hidden max-h-[calc(100vh-120px)] overflow-y-auto">
          <div className="p-2 border-b border-[#1A1A1A]">
            <div className="px-3 py-2">
              <p className="text-sm font-medium text-[#EDEDED] truncate">
                {user.email?.split('@')[0]}
              </p>
              <p className="text-xs text-[#6B6B6B] truncate">
                {user.email}
              </p>
            </div>
          </div>
          <div className="p-1">
            {menuItems.map((item, index) => (
              <button
                key={index}
                onClick={item.onClick}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  item.danger
                    ? 'text-[#FF3B30] hover:bg-[#FF3B30]/10'
                    : 'text-[#A1A1A1] hover:text-[#EDEDED] hover:bg-[#161616]'
                }`}
              >
                <item.icon className="w-4 h-4" strokeWidth={1.5} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}


