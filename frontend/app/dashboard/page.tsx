'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import ChatWindow from '@/components/dashboard/ChatWindow'
import DashboardLayout from '@/components/dashboard/DashboardLayout'
import Spinner from '@/components/dashboard/Spinner'

export default function DashboardPage() {
  const [syntheticData, setSyntheticData] = useState<any>(null)
  const [originalData, setOriginalData] = useState<any[]>([])
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.push('/')
    }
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

  if (!user) {
    return null
  }

  return (
    <DashboardLayout>
      <ChatWindow
        onDataGenerated={(data) => setSyntheticData(data)}
        onOriginalData={(data) => setOriginalData(data)}
      />
    </DashboardLayout>
  )
}
