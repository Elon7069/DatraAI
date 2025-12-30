'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { User, Mail, Calendar, Shield, Award, Sparkles } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import DashboardLayout from '@/components/dashboard/DashboardLayout'
import Spinner from '@/components/dashboard/Spinner'

export default function ProfilePage() {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) router.push('/')
  }, [user, loading, router])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#000000]">
        <div className="text-center">
          <Spinner size="lg" className="text-[white] mx-auto mb-4" />
          <p className="text-[#A1A1A1]">Loading...</p>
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
    <DashboardLayout>
      <div className="max-w-5xl mx-auto p-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {/* Header */}
          <div className="mb-12">
            <h1 className="text-3xl font-bold text-[#EDEDED] mb-2">Profile</h1>
            <p className="text-[#A1A1A1]">
              View and manage your profile information
            </p>
          </div>

          <div className="space-y-8">
            {/* Profile Header */}
            <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl p-8">
              <div className="flex items-start gap-6">
                {/* Avatar */}
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[white] to-[white] flex items-center justify-center flex-shrink-0">
                  <span className="text-3xl font-bold text-black">
                    {user.email?.charAt(0).toUpperCase()}
                  </span>
                </div>
                
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h2 className="text-2xl font-bold text-[#EDEDED]">
                      {user.email?.split('@')[0]}
                    </h2>
                    <span className="px-3 py-1 rounded-full bg-[#161616] border border-[#1A1A1A] text-sm font-medium text-[#EDEDED]">
                      Free Plan
                    </span>
                  </div>
                  <p className="text-[#A1A1A1] mb-4">
                    {user.email}
                  </p>
                  <div className="flex items-center gap-6 text-sm">
                    <div className="flex items-center gap-2 text-[#A1A1A1]">
                      <Calendar className="w-4 h-4" strokeWidth={1.5} />
                      <span>Joined {memberSince}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#A1A1A1]">
                      <Shield className="w-4 h-4 text-[#00C853]" strokeWidth={1.5} />
                      <span>Verified</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Account Details */}
            <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <User className="w-5 h-5 text-[white]" strokeWidth={1.5} />
                <h2 className="text-xl font-semibold text-[#EDEDED]">Account Details</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-sm font-medium text-[#A1A1A1] block mb-2">
                    Email Address
                  </label>
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#6B6B6B]" strokeWidth={1.5} />
                    <span className="text-[#EDEDED]">{user.email}</span>
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-[#A1A1A1] block mb-2">
                    User ID
                  </label>
                  <code className="text-sm bg-[#000000] border border-[#1A1A1A] px-3 py-1.5 rounded-lg font-mono text-[#EDEDED] block">
                    {user.id.substring(0, 20)}...
                  </code>
                </div>
                <div>
                  <label className="text-sm font-medium text-[#A1A1A1] block mb-2">
                    Account Status
                  </label>
                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#00C853]/10 border border-[#00C853]/30 text-sm font-medium text-[#00C853]">
                    Active
                  </span>
                </div>
                <div>
                  <label className="text-sm font-medium text-[#A1A1A1] block mb-2">
                    Member Since
                  </label>
                  <span className="text-[#EDEDED]">{memberSince}</span>
                </div>
              </div>
            </div>

            {/* Usage Statistics */}
            <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <Award className="w-5 h-5 text-[white]" strokeWidth={1.5} />
                <h2 className="text-xl font-semibold text-[#EDEDED]">Usage Statistics</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-4 rounded-xl bg-[#000000] border border-[#1A1A1A]">
                  <div className="text-sm text-[#A1A1A1] mb-1">
                    Rows Generated
                  </div>
                  <div className="text-3xl font-bold text-[white]">0</div>
                </div>
                <div className="p-4 rounded-xl bg-[#000000] border border-[#1A1A1A]">
                  <div className="text-sm text-[#A1A1A1] mb-1">
                    Total Projects
                  </div>
                  <div className="text-3xl font-bold text-[#EDEDED]">0</div>
                </div>
                <div className="p-4 rounded-xl bg-[#000000] border border-[#1A1A1A]">
                  <div className="text-sm text-[#A1A1A1] mb-1">
                    API Calls
                  </div>
                  <div className="text-3xl font-bold text-[#EDEDED]">0</div>
                </div>
              </div>
            </div>

            {/* Plan & Billing */}
            <div className="bg-[#0A0A0A] border border-[#1A1A1A] rounded-xl p-6">
              <div className="flex items-center gap-3 mb-6">
                <Sparkles className="w-5 h-5 text-[white]" strokeWidth={1.5} />
                <h2 className="text-xl font-semibold text-[#EDEDED]">Upgrade Your Plan</h2>
              </div>
              <p className="text-[#A1A1A1] mb-6">
                You're currently on the Free plan. Upgrade to Pro for unlimited generations, advanced models, and priority support.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <button className="px-6 py-3 rounded-lg bg-[white] text-black font-medium hover:bg-[white] transition-colors active:scale-95">
                  Upgrade to Pro
                </button>
                <button className="px-6 py-3 rounded-lg bg-[#000000] border border-[#1A1A1A] text-[#EDEDED] font-medium hover:bg-[#161616] hover:border-[#252525] transition-colors">
                  View Plans
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </DashboardLayout>
  )
}
