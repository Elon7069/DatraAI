'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import DashboardLayout from '@/components/dashboard/DashboardLayout'
import JobList, { Job } from '@/components/JobList'
import JobDetails from '@/components/JobDetails'
import { useAuth } from '@/components/AuthProvider'

export default function JobsPage() {
  const [selectedJob, setSelectedJob] = useState<Job | null>(null)
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null)
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.push('/')
    }
  }, [user, loading, router])

  const handleSelectJob = (job: Job) => {
    setSelectedJob(job)
    setSelectedJobId(job.id)
  }

  const handleCloseDetails = () => {
    setSelectedJob(null)
    setSelectedJobId(null)
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
            <p className="text-slate-600">Loading...</p>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (!user) {
    return null
  }

  return (
    <DashboardLayout
      title="Synthetic Jobs"
      subtitle="View and manage your synthetic data generation jobs"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Job List */}
        <div>
          <JobList
            onSelectJob={handleSelectJob}
            selectedJobId={selectedJobId}
          />
        </div>

        {/* Job Details */}
        <div>
          {selectedJobId ? (
            <div className="sticky top-6">
              <JobDetails jobId={selectedJobId} onClose={handleCloseDetails} />
            </div>
          ) : (
            <div className="flex items-center justify-center h-full min-h-[400px] border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
              <div className="text-center text-slate-500 dark:text-slate-400">
                <p className="text-lg font-medium mb-2">Select a job to view details</p>
                <p className="text-sm">Click on any job from the list to see validation and bias reports</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}

