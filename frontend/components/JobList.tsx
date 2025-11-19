'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, AlertCircle, Clock, CheckCircle, XCircle, RefreshCw, MessageSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiService, ApiError } from '@/lib/api'
import { toast } from 'sonner'

export interface Job {
  id: string
  dataset_id: string | null
  status: string
  model_used: string | null
  created_at: string
  started_at?: string | null
  finished_at?: string | null
  rows?: number | null
  [key: string]: any
}

interface JobListProps {
  onSelectJob?: (job: Job) => void
  selectedJobId?: string | null
}

export default function JobList({ onSelectJob, selectedJobId }: JobListProps) {
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    loadJobs()
  }, [])

  const loadJobs = async () => {
    try {
      setLoading(true)
      setError(null)
      
      // Call GET /api/jobs
      const response = await apiService.listJobs(50)
      
      // Handle response structure: { status, count, jobs }
      const jobsList = response.jobs || response.data || []
      setJobs(jobsList)
    } catch (err) {
      console.error('Failed to load jobs:', err)
      const errorMessage = err instanceof ApiError ? err.message : 'Failed to load jobs'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectJob = (job: Job) => {
    if (onSelectJob) {
      onSelectJob(job)
    }
  }

  const handleViewInChat = (job: Job, e: React.MouseEvent) => {
    e.stopPropagation()
    router.push(`/dashboard?job=${job.id}`)
  }

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString)
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    } catch {
      return dateString
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'success':
      case 'completed':
        return <CheckCircle className="w-4 h-4 text-green-500" />
      case 'failed':
        return <XCircle className="w-4 h-4 text-red-500" />
      case 'running':
      case 'processing':
        return <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />
      case 'queued':
      case 'pending':
        return <Clock className="w-4 h-4 text-yellow-500" />
      default:
        return <Clock className="w-4 h-4 text-slate-400" />
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'success':
      case 'completed':
        return 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-300 dark:border-green-700'
      case 'failed':
        return 'bg-red-100 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-300 dark:border-red-700'
      case 'running':
      case 'processing':
        return 'bg-blue-100 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-300 dark:border-blue-700'
      case 'queued':
      case 'pending':
        return 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400 border-yellow-300 dark:border-yellow-700'
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-400 border-slate-300 dark:border-slate-700'
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
        <span className="ml-2 text-slate-600 dark:text-slate-400">Loading jobs...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <AlertCircle className="w-8 h-8 text-red-500 mb-2" />
        <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
        <Button onClick={loadJobs} variant="outline" size="sm">
          Retry
        </Button>
      </div>
    )
  }

  if (jobs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Clock className="w-12 h-12 text-slate-400 mb-4" />
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">
          No jobs found
        </h3>
        <p className="text-slate-600 dark:text-slate-400 mb-4">
          Start generating synthetic data to see your jobs here
        </p>
        <Button onClick={() => window.location.href = '/dashboard'} variant="outline">
          Go to Dashboard
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
          Your Jobs ({jobs.length})
        </h2>
        <Button onClick={loadJobs} variant="outline" size="sm">
          Refresh
        </Button>
      </div>

      <div className="grid gap-4">
        {jobs.map((job) => {
          const isSelected = selectedJobId === job.id
          
          return (
            <div
              key={job.id}
              className={`p-4 rounded-lg border-2 transition-all cursor-pointer ${
                isSelected
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
              onClick={() => handleSelectJob(job)}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  <div className="mt-1">
                    {getStatusIcon(job.status)}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100 font-mono text-sm">
                        {job.id.substring(0, 8)}...
                      </h3>
                      <span className={`px-2 py-1 text-xs font-medium rounded border ${getStatusColor(job.status)}`}>
                        {job.status}
                      </span>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                      {job.model_used && (
                        <span>
                          Model: <span className="font-medium">{job.model_used}</span>
                        </span>
                      )}
                      {job.rows !== null && job.rows !== undefined && (
                        <span>
                          <span className="font-medium">{job.rows.toLocaleString()}</span> rows
                        </span>
                      )}
                      {job.dataset_id && (
                        <span className="text-xs font-mono">
                          Dataset: {job.dataset_id.substring(0, 8)}...
                        </span>
                      )}
                      {job.created_at && (
                        <span className="text-xs">
                          Created {formatDate(job.created_at)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  <Button
                    onClick={(e) => handleViewInChat(job, e)}
                    variant="ghost"
                    size="sm"
                    title="View in chat"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

