'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import DashboardLayout from '@/components/dashboard/DashboardLayout'
import DatasetList, { Dataset } from '@/components/DatasetList'
import { useAuth } from '@/components/AuthProvider'

export default function DatasetsPage() {
  const [selectedDataset, setSelectedDataset] = useState<Dataset | null>(null)
  const [selectedDatasetId, setSelectedDatasetId] = useState<string | null>(null)
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.push('/')
    }
  }, [user, loading, router])

  useEffect(() => {
    // Load selected dataset from localStorage on mount
    const storedDatasetId = localStorage.getItem('activeDatasetId')
    const storedDataset = localStorage.getItem('activeDataset')
    
    if (storedDatasetId) {
      setSelectedDatasetId(storedDatasetId)
    }
    
    if (storedDataset) {
      try {
        setSelectedDataset(JSON.parse(storedDataset))
      } catch (e) {
        console.error('Failed to parse stored dataset:', e)
      }
    }
  }, [])

  const handleSelectDataset = (dataset: Dataset | null) => {
    setSelectedDataset(dataset)
    setSelectedDatasetId(dataset?.id || null)
    
    // Store in localStorage
    if (dataset) {
      localStorage.setItem('activeDatasetId', dataset.id)
      localStorage.setItem('activeDataset', JSON.stringify(dataset))
    } else {
      localStorage.removeItem('activeDatasetId')
      localStorage.removeItem('activeDataset')
    }
  }

  const handleClearSelection = () => {
    handleSelectDataset(null)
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
      title="Datasets"
      subtitle="Manage and select your datasets for synthetic data generation"
    >
      <div className="space-y-6">
        {selectedDataset && (
          <div className="p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">
                  Active Dataset
                </p>
                <p className="text-lg font-semibold text-blue-900 dark:text-blue-100">
                  {selectedDataset.name}
                </p>
                <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                  {selectedDataset.rows?.toLocaleString() || 'N/A'} rows • {selectedDataset.cols || 'N/A'} columns
                </p>
              </div>
              <button
                onClick={handleClearSelection}
                className="px-4 py-2 text-sm font-medium text-blue-700 dark:text-blue-300 hover:text-blue-900 dark:hover:text-blue-100 border border-blue-300 dark:border-blue-700 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/40 transition-colors"
              >
                Clear Selection
              </button>
            </div>
          </div>
        )}

        <DatasetList
          onSelectDataset={handleSelectDataset}
          selectedDatasetId={selectedDatasetId}
        />
      </div>
    </DashboardLayout>
  )
}

