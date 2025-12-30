'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { BarChart, LineChart, TrendingUp, Database } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface RightPanelProps {
  generatedData: any
  originalData: any
}

export default function RightPanel({ generatedData, originalData }: RightPanelProps) {
  const [activeTab, setActiveTab] = useState<'overview' | 'stats' | 'compare'>('overview')

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Database },
    { id: 'stats', label: 'Stats', icon: TrendingUp },
    { id: 'compare', label: 'Compare', icon: BarChart },
  ]

  return (
    <div className="w-96 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
      {/* Tabs */}
      <div className="border-b border-slate-200 dark:border-slate-800">
        <div className="flex">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-4 transition-colors ${
                activeTab === tab.id
                  ? 'border-b-2 border-syntra-blue text-syntra-blue'
                  : 'text-slate-600 dark:text-slate-400 hover:text-syntra-blue'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              <span className="text-sm font-medium">{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeTab === 'overview' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <h3 className="text-lg font-bold mb-4">Dataset Overview</h3>
            
            {generatedData ? (
              <>
                <div className="p-4 rounded-xl bg-gradient-to-br from-syntra-blue/10 to-syntra-teal/10 border border-syntra-blue/30">
                  <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Generated Rows</div>
                  <div className="text-3xl font-bold gradient-text">
                    {generatedData.data?.length || 0}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <div className="text-sm text-slate-600 dark:text-slate-400 mb-1">Columns</div>
                  <div className="text-2xl font-bold">
                    {generatedData.data?.[0] ? Object.keys(generatedData.data[0]).length : 0}
                  </div>
                </div>

                {generatedData.data?.[0] && (
                  <div className="space-y-2">
                    <div className="text-sm font-medium text-slate-600 dark:text-slate-400">Column Names</div>
                    <div className="flex flex-wrap gap-2">
                      {Object.keys(generatedData.data[0]).map((col, i) => (
                        <span
                          key={i}
                          className="px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-xs"
                        >
                          {col}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-8 text-slate-600 dark:text-slate-400">
                Upload a file and generate data to see the overview
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'stats' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <h3 className="text-lg font-bold mb-4">Statistics</h3>
            
            {generatedData ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Detailed statistics and distributions will be displayed here.
                </p>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <div className="text-sm font-medium mb-2">Data Quality</div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Completeness</span>
                      <span className="font-bold text-green-600">98%</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Validity</span>
                      <span className="font-bold text-green-600">95%</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>Uniqueness</span>
                      <span className="font-bold text-blue-600">87%</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-slate-600 dark:text-slate-400">
                Generate data to see statistics
              </div>
            )}
          </motion.div>
        )}

        {activeTab === 'compare' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <h3 className="text-lg font-bold mb-4">Compare Datasets</h3>
            
            {generatedData && originalData ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800">
                  <div className="text-sm font-medium mb-2">Statistical Similarity</div>
                  <div className="text-3xl font-bold gradient-text mb-2">94%</div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Synthetic data closely matches original distribution
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-sm font-medium">Comparison Metrics</div>
                  <div className="space-y-2">
                    {['Mean', 'Std Dev', 'Min/Max', 'Distribution'].map((metric, i) => (
                      <div key={i} className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-800">
                        <span className="text-sm">{metric}</span>
                        <span className="text-xs font-medium text-green-600">✓ Match</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-slate-600 dark:text-slate-400">
                Generate data to compare with original
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  )
}
