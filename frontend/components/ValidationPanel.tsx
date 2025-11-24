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

  const ksValues = Object.values(ksDrift)
  const tvdValues = Object.values(tvdDrift)
  const avgKs = ksValues.length > 0 ? ksValues.reduce((a, b) => a + b, 0) / ksValues.length : 0
  const avgTvd = tvdValues.length > 0 ? tvdValues.reduce((a, b) => a + b, 0) / tvdValues.length : 0

  const getQualityColor = (score: number) => {
    if (score >= 0.8) return 'text-[#00C853]'
    if (score >= 0.6) return 'text-[#FFB020]'
    return 'text-[#FF3B30]'
  }

  const getDriftColor = (value: number) => {
    if (value <= 0.1) return 'text-[#00C853]'
    if (value <= 0.3) return 'text-[#FFB020]'
    return 'text-[#FF3B30]'
  }

  const getProgressColor = (value: number) => {
    if (value <= 0.1) return 'bg-[#00C853]'
    if (value <= 0.3) return 'bg-[#FFB020]'
    return 'bg-[#FF3B30]'
  }

  return (
    <div className="mt-4 border border-[#1A1A1A] rounded-xl overflow-hidden bg-[#0A0A0A]">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 bg-[#161616] hover:bg-[#1A1A1A] transition-colors flex items-center justify-between"
      >
        <div className="flex items-center gap-3">
          <BarChart3 className="w-5 h-5 text-[white]" strokeWidth={1.5} />
          <span className="font-semibold text-[#EDEDED]">Validation Report</span>
          <span className={`text-sm font-medium ${getQualityColor(overallQuality)}`}>
            Quality: {(overallQuality * 100).toFixed(1)}%
          </span>
        </div>
        {isExpanded ? (
          <ChevronUp className="w-4 h-4 text-[#A1A1A1]" strokeWidth={2} />
        ) : (
          <ChevronDown className="w-4 h-4 text-[#A1A1A1]" strokeWidth={2} />
        )}
      </button>

      {isExpanded && (
        <div className="p-6 bg-[#000000] space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-[#0A0A0A] border border-[#1A1A1A] rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-4 h-4 text-[#6B6B6B]" strokeWidth={1.5} />
                <span className="text-xs uppercase tracking-wider text-[#6B6B6B] font-medium">KS Drift (Avg)</span>
              </div>
              <p className={`text-2xl font-bold ${getDriftColor(avgKs)}`}>
                {avgKs.toFixed(3)}
              </p>
            </div>
            <div className="p-4 bg-[#0A0A0A] border border-[#1A1A1A] rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-4 h-4 text-[#6B6B6B]" strokeWidth={1.5} />
                <span className="text-xs uppercase tracking-wider text-[#6B6B6B] font-medium">TVD Drift (Avg)</span>
              </div>
              <p className={`text-2xl font-bold ${getDriftColor(avgTvd)}`}>
                {avgTvd.toFixed(3)}
              </p>
            </div>
            <div className="p-4 bg-[#0A0A0A] border border-[#1A1A1A] rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <TrendingUp className="w-4 h-4 text-[#6B6B6B]" strokeWidth={1.5} />
                <span className="text-xs uppercase tracking-wider text-[#6B6B6B] font-medium">Correlation Drift</span>
              </div>
              <p className={`text-2xl font-bold ${getDriftColor(correlationDrift)}`}>
                {correlationDrift.toFixed(3)}
              </p>
            </div>
          </div>

          {/* KS Drift Table */}
          {Object.keys(ksDrift).length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-[#EDEDED] mb-3 uppercase tracking-wider">KS Drift by Column</h3>
              <div className="overflow-x-auto rounded-lg border border-[#1A1A1A]">
                <table className="w-full text-sm">
                  <thead className="bg-[#161616]">
                    <tr>
                      <th className="text-left py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">Column</th>
                      <th className="text-right py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">KS Statistic</th>
                      <th className="text-right py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">Visual</th>
                    </tr>
                  </thead>
                  <tbody className="bg-[#0A0A0A]">
                    {Object.entries(ksDrift)
                      .sort(([, a], [, b]) => b - a)
                      .map(([column, value]) => (
                        <tr key={column} className="border-b border-[#1A1A1A] last:border-b-0">
                          <td className="py-2 px-3 text-[#EDEDED] font-mono text-xs">
                            {column}
                          </td>
                          <td className={`py-2 px-3 text-right font-medium ${getDriftColor(value)}`}>
                            {value.toFixed(3)}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-24 h-2 bg-[#161616] rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${getProgressColor(value)}`}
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
              <h3 className="text-sm font-semibold text-[#EDEDED] mb-3 uppercase tracking-wider">TVD Drift by Column</h3>
              <div className="overflow-x-auto rounded-lg border border-[#1A1A1A]">
                <table className="w-full text-sm">
                  <thead className="bg-[#161616]">
                    <tr>
                      <th className="text-left py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">Column</th>
                      <th className="text-right py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">TVD</th>
                      <th className="text-right py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">Visual</th>
                    </tr>
                  </thead>
                  <tbody className="bg-[#0A0A0A]">
                    {Object.entries(tvdDrift)
                      .sort(([, a], [, b]) => b - a)
                      .map(([column, value]) => (
                        <tr key={column} className="border-b border-[#1A1A1A] last:border-b-0">
                          <td className="py-2 px-3 text-[#EDEDED] font-mono text-xs">
                            {column}
                          </td>
                          <td className={`py-2 px-3 text-right font-medium ${getDriftColor(value)}`}>
                            {value.toFixed(3)}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-24 h-2 bg-[#161616] rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${getProgressColor(value)}`}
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
          <div className="p-4 bg-[#0A0A0A] border border-[#1A1A1A] rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#EDEDED] mb-1 uppercase tracking-wider">
                  Correlation Drift Score
                </h3>
                <p className="text-xs text-[#6B6B6B]">
                  Measures how well the correlation structure is preserved
                </p>
              </div>
              <div className="text-right">
                <p className={`text-3xl font-bold ${getDriftColor(correlationDrift)}`}>
                  {correlationDrift.toFixed(3)}
                </p>
                <p className="text-xs text-[#6B6B6B] mt-1">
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
