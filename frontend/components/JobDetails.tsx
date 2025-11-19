'use client'

import { useState, useEffect } from 'react'
import { Download, X, Loader2, AlertCircle, ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiService, ApiError } from '@/lib/api'
import { toast } from 'sonner'
import ValidationPanel, { ValidationReport } from '@/components/ValidationPanel'
import BiasPanel, { BiasReport } from '@/components/BiasPanel'

export interface JobDetailsData {
  job_id: string
  status: string
  model_used?: string | null
  rows?: number | null
  created_at?: string
  started_at?: string | null
  finished_at?: string | null
  download_url?: string | null
  tables?: Array<{
    table_name: string
    download_url: string | null
    rows?: number
  }>
  validation?: ValidationReport
  bias_report?: BiasReport
  error_text?: string
}

interface JobDetailsProps {
  jobId: string
  onClose?: () => void
}

export default function JobDetails({ jobId, onClose }: JobDetailsProps) {
  const [jobDetails, setJobDetails] = useState<JobDetailsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadJobDetails()
  }, [jobId])

  const loadJobDetails = async () => {
    try {
      setLoading(true)
      setError(null)
      
      // Call GET /api/job-status/{job_id}
      const response = await apiService.getJobStatus(jobId)
      
      // Backend returns flat structure: { job_id, status, validation, bias_report, download_url, tables, ... }
      // Handle both nested (response.job) and flat (response) structures
      const jobData = response.job || response
      
      // Ensure job_id is set if missing
      if (!jobData.job_id && response.job_id) {
        jobData.job_id = response.job_id
      }
      
      setJobDetails(jobData)
    } catch (err) {
      console.error('Failed to load job details:', err)
      const errorMessage = err instanceof ApiError ? err.message : 'Failed to load job details'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string | null | undefined) => {
    if (!dateString) return 'N/A'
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

  const formatDuration = (started?: string | null, finished?: string | null) => {
    if (!started || !finished) return 'N/A'
    try {
      const start = new Date(started)
      const end = new Date(finished)
      const seconds = Math.round((end.getTime() - start.getTime()) / 1000)
      if (seconds < 60) return `${seconds}s`
      const minutes = Math.floor(seconds / 60)
      const remainingSeconds = seconds % 60
      return `${minutes}m ${remainingSeconds}s`
    } catch {
      return 'N/A'
    }
  }

  const handleDownload = (url: string | null | undefined, filename?: string) => {
    if (!url) {
      toast.error('Download URL not available')
      return
    }
    window.open(url, '_blank')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
        <span className="ml-2 text-slate-600 dark:text-slate-400">Loading job details...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <AlertCircle className="w-8 h-8 text-red-500 mb-2" />
        <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
        <Button onClick={loadJobDetails} variant="outline" size="sm">
          Retry
        </Button>
      </div>
    )
  }

  if (!jobDetails) {
    return (
      <div className="text-center py-12 text-slate-600 dark:text-slate-400">
        Job details not found
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2">
            Job Details
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 font-mono">
            {jobId}
          </p>
        </div>
        {onClose && (
          <Button onClick={onClose} variant="ghost" size="sm">
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>

      {/* Job Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Status</p>
          <p className="font-semibold text-slate-900 dark:text-slate-100 capitalize">
            {jobDetails.status}
          </p>
        </div>
        {jobDetails.model_used && (
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Model Used</p>
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              {jobDetails.model_used}
            </p>
          </div>
        )}
        {jobDetails.rows !== null && jobDetails.rows !== undefined && (
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Rows Generated</p>
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              {jobDetails.rows.toLocaleString()}
            </p>
          </div>
        )}
        <div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Created</p>
          <p className="font-semibold text-slate-900 dark:text-slate-100">
            {formatDate(jobDetails.created_at)}
          </p>
        </div>
        {jobDetails.started_at && (
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Started</p>
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              {formatDate(jobDetails.started_at)}
            </p>
          </div>
        )}
        {jobDetails.finished_at && (
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Finished</p>
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              {formatDate(jobDetails.finished_at)}
            </p>
          </div>
        )}
        {jobDetails.started_at && jobDetails.finished_at && (
          <div>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Duration</p>
            <p className="font-semibold text-slate-900 dark:text-slate-100">
              {formatDuration(jobDetails.started_at, jobDetails.finished_at)}
            </p>
          </div>
        )}
      </div>

      {/* Error Message */}
      {jobDetails.status === 'failed' && jobDetails.error_text && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <p className="text-sm font-semibold text-red-900 dark:text-red-100 mb-1">Error</p>
          <p className="text-sm text-red-700 dark:text-red-300">{jobDetails.error_text}</p>
        </div>
      )}

      {/* Download Section */}
      {jobDetails.status === 'success' && (
        <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
          <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-100 mb-3">
            Download Results
          </h3>
          {jobDetails.tables && jobDetails.tables.length > 0 ? (
            <div className="space-y-2">
              {jobDetails.tables.map((table, index) => (
                <div key={index} className="flex items-center justify-between p-2 bg-white dark:bg-slate-800 rounded">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-slate-100">
                      {table.table_name || `Table ${index + 1}`}
                    </p>
                    {table.rows && (
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {table.rows.toLocaleString()} rows
                      </p>
                    )}
                  </div>
                  <Button
                    onClick={() => handleDownload(table.download_url, table.table_name)}
                    size="sm"
                    variant="outline"
                    disabled={!table.download_url}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download
                  </Button>
                </div>
              ))}
            </div>
          ) : jobDetails.download_url ? (
            <Button
              onClick={() => handleDownload(jobDetails.download_url)}
              className="w-full"
              size="lg"
            >
              <Download className="w-4 h-4 mr-2" />
              Download Synthetic Data
              <ExternalLink className="w-4 h-4 ml-2" />
            </Button>
          ) : (
            <p className="text-sm text-blue-700 dark:text-blue-300">
              Download URL not available. Please try refreshing.
            </p>
          )}
        </div>
      )}

      {/* Validation Panel */}
      {jobDetails.validation && (
        <ValidationPanel validation={jobDetails.validation} />
      )}

      {/* Bias Panel */}
      {jobDetails.bias_report && (
        <BiasPanel bias={jobDetails.bias_report} />
      )}
    </div>
  )
}

