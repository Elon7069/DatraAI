'use client'

import { useState } from 'react'
import { ChevronDown, ChevronUp, AlertTriangle, Shield } from 'lucide-react'

export interface BiasDetail {
  column: string
  real_distribution: Record<string, number>
  synthetic_distribution: Record<string, number>
  drift: Record<string, number>
  max_drift: number
}

export interface BiasReport {
  sensitive_columns_found?: string[]
  bias_details?: BiasDetail[]
  overall_bias_risk_score?: number
}

interface BiasPanelProps {
  bias: BiasReport | null
}

export default function BiasPanel({ bias }: BiasPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [expandedColumn, setExpandedColumn] = useState<string | null>(null)

  if (!bias) return null

  const sensitiveColumns = bias.sensitive_columns_found || []
  const biasDetails = bias.bias_details || []
  const overallRisk = bias.overall_bias_risk_score || 0

  // Get risk color and label
  const getRiskColor = (score: number) => {
    if (score < 0.2) return 'text-green-600 dark:text-green-400'
    if (score < 0.4) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-red-600 dark:text-red-400'
  }

  const getRiskLabel = (score: number) => {
    if (score < 0.2) return 'Low Risk'
    if (score < 0.4) return 'Moderate Risk'
    return 'High Risk'
  }

  const getRiskBgColor = (score: number) => {
    if (score < 0.2) return 'bg-green-100 dark:bg-green-900/20 border-green-300 dark:border-green-700'
    if (score < 0.4) return 'bg-yellow-100 dark:bg-yellow-900/20 border-yellow-300 dark:border-yellow-700'
    return 'bg-red-100 dark:bg-red-900/20 border-red-300 dark:border-red-700'
  }

  const getDriftColor = (drift: number) => {
    const driftPercent = drift * 100
    if (driftPercent <= 5) return 'text-green-600 dark:text-green-400'
    if (driftPercent <= 15) return 'text-yellow-600 dark:text-yellow-400'
    return 'text-red-600 dark:text-red-400'
  }

  const getDriftBgColor = (drift: number) => {
    const driftPercent = drift * 100
    if (driftPercent <= 5) return 'bg-green-50 dark:bg-green-900/10'
    if (driftPercent <= 15) return 'bg-yellow-50 dark:bg-yellow-900/10'
    return 'bg-red-50 dark:bg-red-900/10'
  }

  if (sensitiveColumns.length === 0) {
    return (
      <div className="mt-4 border border-slate-200 dark:border-slate-700 rounded-lg p-4 bg-slate-50 dark:bg-slate-800">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
          <Shield className="w-4 h-4" />
          <span className="text-sm">No sensitive columns detected</span>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-4 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center justify-between"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-orange-500" />
          <span className="font-semibold text-slate-900 dark:text-slate-100">Bias Analysis</span>
          <span className={`text-sm font-medium px-2 py-1 rounded ${getRiskBgColor(overallRisk)} ${getRiskColor(overallRisk)} border`}>
            {getRiskLabel(overallRisk)}: {(overallRisk * 100).toFixed(1)}%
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
          {/* Sensitive Columns Summary */}
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-2">
              Sensitive Columns Found
            </h3>
            <div className="flex flex-wrap gap-2">
              {sensitiveColumns.map((col) => (
                <span
                  key={col}
                  className="px-3 py-1 bg-orange-100 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 rounded-full text-xs font-medium"
                >
                  {col}
                </span>
              ))}
            </div>
          </div>

          {/* Overall Risk Score */}
          <div className={`p-4 rounded-lg border-2 ${getRiskBgColor(overallRisk)}`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  Overall Bias Risk Score
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Average representation drift across all sensitive columns
                </p>
              </div>
              <div className="text-right">
                <p className={`text-3xl font-bold ${getRiskColor(overallRisk)}`}>
                  {(overallRisk * 100).toFixed(1)}%
                </p>
                <p className={`text-sm font-medium mt-1 ${getRiskColor(overallRisk)}`}>
                  {getRiskLabel(overallRisk)}
                </p>
              </div>
            </div>
          </div>

          {/* Bias Details for Each Column */}
          {biasDetails.map((detail) => {
            const isColumnExpanded = expandedColumn === detail.column
            const realDist = detail.real_distribution || {}
            const syntheticDist = detail.synthetic_distribution || {}
            const drift = detail.drift || {}
            const allValues = new Set([
              ...Object.keys(realDist),
              ...Object.keys(syntheticDist),
            ])

            return (
              <div
                key={detail.column}
                className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden"
              >
                <button
                  onClick={() => setExpandedColumn(isColumnExpanded ? null : detail.column)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-slate-900 dark:text-slate-100 font-mono text-sm">
                      {detail.column}
                    </span>
                    <span className={`text-xs font-medium px-2 py-1 rounded ${getDriftBgColor(detail.max_drift)} ${getDriftColor(detail.max_drift)}`}>
                      Max Drift: {(detail.max_drift * 100).toFixed(1)}%
                    </span>
                  </div>
                  {isColumnExpanded ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </button>

                {isColumnExpanded && (
                  <div className="p-4 bg-white dark:bg-slate-900">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-700">
                            <th className="text-left py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">
                              Value
                            </th>
                            <th className="text-right py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">
                              Real %
                            </th>
                            <th className="text-right py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">
                              Synthetic %
                            </th>
                            <th className="text-right py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">
                              Drift %
                            </th>
                            <th className="text-right py-2 px-3 font-semibold text-slate-700 dark:text-slate-300">
                              Visual
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {Array.from(allValues)
                            .sort((a, b) => (drift[b] || 0) - (drift[a] || 0))
                            .map((value) => {
                              const realPct = (realDist[value] || 0) * 100
                              const syntheticPct = (syntheticDist[value] || 0) * 100
                              const driftPct = (drift[value] || 0) * 100

                              return (
                                <tr
                                  key={value}
                                  className="border-b border-slate-100 dark:border-slate-800"
                                >
                                  <td className="py-2 px-3 text-slate-900 dark:text-slate-100 font-mono text-xs">
                                    {value}
                                  </td>
                                  <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">
                                    {realPct.toFixed(1)}%
                                  </td>
                                  <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">
                                    {syntheticPct.toFixed(1)}%
                                  </td>
                                  <td className={`py-2 px-3 text-right font-medium ${getDriftColor(drift[value] || 0)}`}>
                                    {driftPct.toFixed(1)}%
                                  </td>
                                  <td className="py-2 px-3">
                                    <div className="flex items-center justify-end gap-4">
                                      {/* Real Distribution Bar */}
                                      <div className="flex items-center gap-1">
                                        <span className="text-xs text-slate-500 w-8 text-right">Real</span>
                                        <div className="w-16 h-3 bg-slate-200 dark:bg-slate-700 rounded overflow-hidden">
                                          <div
                                            className="h-full bg-blue-500"
                                            style={{ width: `${realPct}%` }}
                                          />
                                        </div>
                                      </div>
                                      {/* Synthetic Distribution Bar */}
                                      <div className="flex items-center gap-1">
                                        <span className="text-xs text-slate-500 w-8 text-right">Syn</span>
                                        <div className="w-16 h-3 bg-slate-200 dark:bg-slate-700 rounded overflow-hidden">
                                          <div
                                            className="h-full bg-purple-500"
                                            style={{ width: `${syntheticPct}%` }}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )
                            })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

