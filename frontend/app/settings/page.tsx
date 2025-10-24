'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Settings as SettingsIcon, Bell, Lock, Palette, Globe, Save } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import Sidebar from '@/components/dashboard/Sidebar'
import ThemeToggle from '@/components/ThemeToggle'
import { toast } from 'sonner'

export default function SettingsPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(true)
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
      <div className="flex items-center justify-center h-screen bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-syntra-blue mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="flex h-screen bg-slate-50 dark:bg-slate-950">
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

      <div className="flex-1 overflow-auto">
        <div className="max-w-5xl mx-auto p-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="mb-8">
              <h1 className="text-3xl font-bold mb-2 gradient-text">Settings</h1>
              <p className="text-slate-600 dark:text-slate-400">
                Manage your account preferences and application settings
              </p>
            </div>

            <div className="space-y-6">
              {/* Account Settings */}
              <Card className="border-slate-200 dark:border-slate-800">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <SettingsIcon className="w-5 h-5 text-syntra-blue" />
                    Account Settings
                  </CardTitle>
                  <CardDescription>
                    Update your account information
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-2">
                      Display Name
                    </label>
                    <Input 
                      value={name} 
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your name"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-slate-700 dark:text-slate-300 block mb-2">
                      Email Address
                    </label>
                    <Input 
                      value={user.email || ''} 
                      disabled
                      className="bg-slate-100 dark:bg-slate-800"
                    />
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Contact support to change your email address
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Appearance */}
              <Card className="border-slate-200 dark:border-slate-800">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Palette className="w-5 h-5 text-syntra-teal" />
                    Appearance
                  </CardTitle>
                  <CardDescription>
                    Customize how Datra looks for you
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Theme
                      </label>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Choose between light and dark mode
                      </p>
                    </div>
                    <ThemeToggle />
                  </div>
                </CardContent>
              </Card>

              {/* Notifications */}
              <Card className="border-slate-200 dark:border-slate-800">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="w-5 h-5 text-syntra-blue" />
                    Notifications
                  </CardTitle>
                  <CardDescription>
                    Manage your notification preferences
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Email Notifications
                      </label>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Receive updates about your generations
                      </p>
                    </div>
                    <button
                      onClick={() => setEmailNotifications(!emailNotifications)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        emailNotifications ? 'bg-gradient-syntra' : 'bg-slate-300 dark:bg-slate-700'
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
                      <label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                        Auto-save Projects
                      </label>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Automatically save your work
                      </p>
                    </div>
                    <button
                      onClick={() => setAutoSave(!autoSave)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        autoSave ? 'bg-gradient-syntra' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          autoSave ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </CardContent>
              </Card>

              {/* Privacy & Security */}
              <Card className="border-slate-200 dark:border-slate-800">
        <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Lock className="w-5 h-5 text-syntra-teal" />
                    Privacy & Security
                  </CardTitle>
                  <CardDescription>
                    Manage your data and security settings
                  </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
                    <Button variant="outline" className="w-full justify-start">
                      Change Password
                    </Button>
                  </div>
                  <div>
                    <Button variant="outline" className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950">
                      Delete Account
                    </Button>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Permanently delete your account and all associated data
                    </p>
          </div>
        </CardContent>
      </Card>

              {/* Save Button */}
              <div className="flex justify-end">
                <Button 
                  onClick={handleSave}
                  className="bg-gradient-syntra hover:bg-gradient-syntra-hover px-8"
                >
                  <Save className="w-4 h-4 mr-2" />
                  Save Changes
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
