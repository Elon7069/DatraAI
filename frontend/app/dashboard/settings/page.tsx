'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Settings as SettingsIcon, User, Bell, Lock, Palette, Save } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import { toast } from 'sonner'
import DashboardLayout from '@/components/dashboard/DashboardLayout'

export default function SettingsPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [name, setName] = useState('')
  const [emailNotifications, setEmailNotifications] = useState(true)
  const [autoSave, setAutoSave] = useState(true)

  useEffect(() => {
    if (!loading && !user) router.push('/')
  }, [user, loading, router])

  useEffect(() => {
    if (user) {
      setName(user.email?.split('@')[0] || '')
    }
  }, [user])

  const handleSave = () => {
    toast.success('Settings saved successfully!')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#000000]">
        <div className="text-center">
          <div className="w-12 h-12 border-2 border-[white] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[#A1A1A1]">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) return null

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto p-8">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-3xl font-bold text-[#EDEDED] mb-2">Settings</h1>
          <p className="text-[#A1A1A1]">
            Manage your account preferences and application settings
          </p>
        </div>

        <div className="space-y-8">
          {/* Account Settings */}
          <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <User className="w-5 h-5 text-[white]" strokeWidth={1.5} />
              <h2 className="text-xl font-semibold text-[#EDEDED]">Account Settings</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-[#A1A1A1] block mb-2">
                  Display Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  className="w-full px-4 py-2 rounded-lg bg-[#000000] border border-[#1A1A1A] text-[#EDEDED] placeholder:text-[#6B6B6B] focus:outline-none focus:border-[white] focus:ring-1 focus:ring-[white] transition-colors"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-[#A1A1A1] block mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  value={user.email || ''}
                  disabled
                  className="w-full px-4 py-2 rounded-lg bg-[#161616] border border-[#1A1A1A] text-[#6B6B6B] cursor-not-allowed"
                />
                <p className="text-xs text-[#6B6B6B] mt-1">
                  Contact support to change your email address
                </p>
              </div>
            </div>
          </div>

          {/* Notifications */}
          <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <Bell className="w-5 h-5 text-[white]" strokeWidth={1.5} />
              <h2 className="text-xl font-semibold text-[#EDEDED]">Notifications</h2>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium text-[#EDEDED]">
                    Email Notifications
                  </label>
                  <p className="text-xs text-[#6B6B6B]">
                    Receive updates about your generations
                  </p>
                </div>
                <button
                  onClick={() => setEmailNotifications(!emailNotifications)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    emailNotifications ? 'bg-[white]' : 'bg-[#161616]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      emailNotifications ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium text-[#EDEDED]">
                    Auto-save Projects
                  </label>
                  <p className="text-xs text-[#6B6B6B]">
                    Automatically save your work
                  </p>
                </div>
                <button
                  onClick={() => setAutoSave(!autoSave)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    autoSave ? 'bg-[white]' : 'bg-[#161616]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      autoSave ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Privacy & Security */}
          <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <Lock className="w-5 h-5 text-[white]" strokeWidth={1.5} />
              <h2 className="text-xl font-semibold text-[#EDEDED]">Privacy & Security</h2>
            </div>
            <div className="space-y-3">
              <button className="w-full px-4 py-3 rounded-lg bg-[#000000] border border-[#1A1A1A] text-[#EDEDED] text-left hover:bg-[#161616] hover:border-[#252525] transition-colors">
                Change Password
              </button>
              <button className="w-full px-4 py-3 rounded-lg bg-[#000000] border border-[#FF3B30] text-[#FF3B30] text-left hover:bg-[#FF3B30]/10 transition-colors">
                Delete Account
              </button>
              <p className="text-xs text-[#6B6B6B] px-4">
                Permanently delete your account and all associated data
              </p>
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-end">
            <button
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[white] text-black font-medium hover:bg-[white] transition-colors active:scale-95"
            >
              <Save className="w-4 h-4" strokeWidth={2} />
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
