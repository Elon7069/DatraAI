'use client'

import { useEffect } from 'react'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { User, Mail, Calendar, Shield, Award } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import Sidebar from '@/components/dashboard/Sidebar'

export default function ProfilePage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(true)

  useEffect(() => {
    if (!loading && !user) router.push('/')
  }, [user, loading, router])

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

  const memberSince = user.created_at ? new Date(user.created_at).toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  }) : 'Unknown'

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
              <h1 className="text-3xl font-bold mb-2 gradient-text">Profile</h1>
              <p className="text-slate-600 dark:text-slate-400">
                View and manage your profile information
              </p>
            </div>

            <div className="space-y-6">
              {/* Profile Header */}
              <Card className="border-slate-200 dark:border-slate-800">
                <CardContent className="p-8">
                  <div className="flex items-start gap-6">
                    <Avatar className="w-24 h-24 bg-gradient-syntra">
                      <AvatarFallback className="text-3xl font-bold text-white">
                        {user.email?.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                          {user.email?.split('@')[0]}
                        </h2>
                        <Badge className="bg-gradient-syntra text-white border-none">
                          Free Plan
                        </Badge>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400 mb-4">
                        {user.email}
                      </p>
                      <div className="flex items-center gap-6 text-sm">
                        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                          <Calendar className="w-4 h-4" />
                          <span>Joined {memberSince}</span>
                        </div>
                        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                          <Shield className="w-4 h-4 text-green-600" />
                          <span>Verified</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Account Details */}
              <Card className="border-slate-200 dark:border-slate-800">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="w-5 h-5 text-syntra-blue" />
                    Account Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="text-sm font-medium text-slate-500 dark:text-slate-400 block mb-1">
                        Email Address
                      </label>
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 text-slate-400" />
                        <span className="text-slate-900 dark:text-slate-100">{user.email}</span>
                      </div>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-slate-500 dark:text-slate-400 block mb-1">
                        User ID
                      </label>
                      <code className="text-sm bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded font-mono text-slate-900 dark:text-slate-100">
                        {user.id.substring(0, 20)}...
                      </code>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-slate-500 dark:text-slate-400 block mb-1">
                        Account Status
                      </label>
                      <Badge variant="secondary" className="bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300">
                        Active
                      </Badge>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-slate-500 dark:text-slate-400 block mb-1">
                        Member Since
                      </label>
                      <span className="text-slate-900 dark:text-slate-100">{memberSince}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Usage Stats */}
              <Card className="border-slate-200 dark:border-slate-800">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-syntra-teal" />
                    Usage Statistics
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="p-4 rounded-xl bg-gradient-to-br from-syntra-blue/10 to-syntra-teal/10 border border-syntra-blue/20">
                      <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                        Rows Generated
                      </div>
                      <div className="text-3xl font-bold gradient-text">0</div>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800">
                      <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                        Total Projects
                      </div>
                      <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">0</div>
                    </div>
                    <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800">
                      <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                        API Calls
                      </div>
                      <div className="text-3xl font-bold text-slate-900 dark:text-slate-100">0</div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Plan & Billing */}
              <Card className="border-slate-200 dark:border-slate-800 bg-gradient-to-br from-syntra-blue/5 to-syntra-teal/5">
                <CardHeader>
                  <CardTitle>Upgrade Your Plan</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-slate-600 dark:text-slate-400 mb-4">
                    You're currently on the Free plan. Upgrade to Pro for unlimited generations, advanced models, and priority support.
                  </p>
                  <div className="flex gap-3">
                    <button className="px-6 py-2 bg-gradient-syntra hover:bg-gradient-syntra-hover text-white rounded-xl font-medium transition-all">
                      Upgrade to Pro
                    </button>
                    <button className="px-6 py-2 border border-slate-300 dark:border-slate-700 rounded-xl font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-all">
                      View Plans
                    </button>
                  </div>
                </CardContent>
              </Card>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
