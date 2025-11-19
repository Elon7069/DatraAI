'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp, BarChart3, TrendingUp } from 'lucide-react'

export interface ValidationReport {
  ks_drift?: Record<string, number>
  tvd_drift?: Record<string, number>
  correlation_drift?: {
    drift_score?: number
  }
  overall_quality_score?: number
}

interface ValidationPanelProps {
  validation: ValidationReport | null
}

export default function ValidationPanel({ validation }: ValidationPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!validation) return null

  const ksDrift = validation.ks_drift || {}
  const tvdDrift = validation.tvd_drift || {}
  const correlationDrift = validation.correlation_drift?.drift_score || 0
  const overallQuality = validation.overall_quality_score || 0

  // Calculate averages for summary
  const ksValues = Object.values(ksDrift)
  const tvdValues = Object.values(tvdDrift)
  const avgKs = ksValues.length > 0 ? ksValues.reduce((a, b) => a + b, 0) / ksValues.length : 0
  const avgTvd = tvdValues.length > 0 ? tvdValues.reduce((a, b) => a + b, 0) / tvdValues.length : 0

  // Get quality color
  const getQualityColor = (score: number) => {
    if (score >= 0.8) return 'text-green-600 dark:text-green-400'
    if (score >= 0.6) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-red-600 dark:text-red-400'
  }

  // Get drift color (lower is better)
  const getDriftColor = (value: number) => {
    if (value <= 0.1) return 'text-green-600 dark:text-green-400'
    if (value <= 0.3) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-red-600 dark:text-red-400'
  }

  return (
    <div className="mt-4 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center justify-between"
      >
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-syntra-blue" />
          <span className="font-semibold text-slate-900 dark:text-slate-100">Validation Report</span>
          <span className={`text-sm font-medium ${getQualityColor(overallQuality)}`}>
            Quality: {(overallQuality * 100).toFixed(1)}%
          </span>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-slate-500" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-500" />
        )}
      </button>

      {isExpanded && (
        <div className="p-4 bg-white dark:bg-slate-900 space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-4 h-4 text-slate-500" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">KS Drift (Avg)</span>
              </div>
              <p className={`text-2xl font-bold ${getDriftColor(avgKs)}`}>
                {avgKs.toFixed(3)}
              </p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-4 h-4 text-slate-500" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">TVD Drift (Avg)</span>
              </div>
              <p className={`text-2xl font-bold ${getDriftColor(avgTvd)}`}>
                {avgTvd.toFixed(3)}
              </p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-4 h-4 text-slate-500" />
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Correlation Drift</span>
              </div>
              <p className={`text-2xl font-bold ${getDriftColor(correlationDrift)}`}>
                {correlationDrift.toFixed(3)}
              </p>
            </div>
          </div>

          {/* KS Drift Table */}
          {Object.keys(ksDrift).length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">KS Drift by Column</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700">
                      <th className="text-left py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">Column</th>
                      <th className="text-right py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">KS Statistic</th>
                      <th className="text-right py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">Visual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(ksDrift)
                      .sort(([, a], [, b]) => b - a)
                      .map(([column, value]) => (
                        <tr key={column} className="border-b border-slate-100 dark:border-slate-800">
                          <td className="py-2 px-3 text-slate-900 dark:text-slate-100 font-mono text-xs">
                            {column}
                          </td>
                          <td className={`py-2 px-3 text-right font-medium ${getDriftColor(value)}`}>
                            {value.toFixed(3)}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-24 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${
                                    value <= 0.1
                                      ? 'bg-green-500'
                                      : value <= 0.3
                                      ? 'bg-yellow-500'
                                      : 'bg-red-500'
                                  }`}
                                  style={{ width: `${Math.min(value * 100, 100)}%` }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TVD Drift Table */}
          {Object.keys(tvdDrift).length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">TVD Drift by Column</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700">
                      <th className="text-left py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">Column</th>
                      <th className="text-right py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">TVD</th>
                      <th className="text-right py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">Visual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(tvdDrift)
                      .sort(([, a], [, b]) => b - a)
                      .map(([column, value]) => (
                        <tr key={column} className="border-b border-slate-100 dark:border-slate-800">
                          <td className="py-2 px-3 text-slate-900 dark:text-slate-100 font-mono text-xs">
                            {column}
                          </td>
                          <td className={`py-2 px-3 text-right font-medium ${getDriftColor(value)}`}>
                            {value.toFixed(3)}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-24 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${
                                    value <= 0.1
                                      ? 'bg-green-500'
                                      : value <= 0.3
                                      ? 'bg-yellow-500'
                                      : 'bg-red-500'
                                  }`}
                                  style={{ width: `${Math.min(value * 100, 100)}%` }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Correlation Drift Score */}
          <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  Correlation Drift Score
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Measures how well the correlation structure is preserved
                </p>
              </div>
              <div className="text-right">
                <p className={`text-3xl font-bold ${getDriftColor(correlationDrift)}`}>
                  {correlationDrift.toFixed(3)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {correlationDrift <= 0.1 ? 'Excellent' : correlationDrift <= 0.3 ? 'Good' : 'Needs Attention'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

