'use client'

import { useState, useEffect } from 'react'
import { Database, Check, Loader2, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiService, ApiError } from '@/lib/api'
import { toast } from 'sonner'

export interface Dataset {
  id: string
  name: string
  rows: number | null
  cols: number | null
  created_at: string
  [key: string]: any
}

interface DatasetListProps {
  onSelectDataset?: (dataset: Dataset | null) => void
  selectedDatasetId?: string | null
}

export default function DatasetList({ onSelectDataset, selectedDatasetId }: DatasetListProps) {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadDatasets()
  }, [])

  const loadDatasets = async () => {
    try {
      setLoading(true)
      setError(null)
      
      // Call GET /api/datasets
      const response = await apiService.listDatasets(50)
      
      // Handle response structure: { status, count, datasets }
      const datasetsList = response.datasets || response.data || []
      setDatasets(datasetsList)
    } catch (err) {
      console.error('Failed to load datasets:', err)
      const errorMessage = err instanceof ApiError ? err.message : 'Failed to load datasets'
      setError(errorMessage)
      toast.error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectDataset = (dataset: Dataset) => {
    // Store in localStorage for persistence
    if (dataset) {
      localStorage.setItem('activeDatasetId', dataset.id)
      localStorage.setItem('activeDataset', JSON.stringify(dataset))
    } else {
      localStorage.removeItem('activeDatasetId')
      localStorage.removeItem('activeDataset')
    }
    
    // Call callback if provided
    if (onSelectDataset) {
      onSelectDataset(dataset)
    }
    
    toast.success(`Selected dataset: ${dataset.name}`)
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
        <span className="ml-2 text-slate-600 dark:text-slate-400">Loading datasets...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <AlertCircle className="w-8 h-8 text-red-500 mb-2" />
        <p className="text-red-600 dark:text-red-400 mb-4">{error}</p>
        <Button onClick={loadDatasets} variant="outline" size="sm">
          Retry
        </Button>
      </div>
    )
  }

  if (datasets.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Database className="w-12 h-12 text-slate-400 mb-4" />
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">
          No datasets found
        </h3>
        <p className="text-slate-600 dark:text-slate-400 mb-4">
          Upload a file to create your first dataset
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
          Your Datasets ({datasets.length})
        </h2>
        <Button onClick={loadDatasets} variant="outline" size="sm">
          Refresh
        </Button>
      </div>

      <div className="grid gap-4">
        {datasets.map((dataset) => {
          const isSelected = selectedDatasetId === dataset.id
          
          return (
            <div
              key={dataset.id}
              className={`p-4 rounded-lg border-2 transition-all cursor-pointer ${
                isSelected
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-600'
              }`}
              onClick={() => handleSelectDataset(dataset)}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    isSelected
                      ? 'bg-blue-500 text-white'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
                  }`}>
                    <Database className="w-5 h-5" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {dataset.name}
                      </h3>
                      {isSelected && (
                        <Check className="w-4 h-4 text-blue-500 flex-shrink-0" />
                      )}
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                      {dataset.rows !== null && dataset.rows !== undefined && (
                        <span>
                          <span className="font-medium">{dataset.rows.toLocaleString()}</span> rows
                        </span>
                      )}
                      {dataset.cols !== null && dataset.cols !== undefined && (
                        <span>
                          <span className="font-medium">{dataset.cols}</span> columns
                        </span>
                      )}
                      {dataset.created_at && (
                        <span className="text-xs">
                          Created {formatDate(dataset.created_at)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                
                {isSelected && (
                  <div className="ml-4">
                    <div className="px-3 py-1 bg-blue-500 text-white text-xs font-medium rounded-full">
                      Active
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

