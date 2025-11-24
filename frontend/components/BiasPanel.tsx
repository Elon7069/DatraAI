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

  const getRiskColor = (score: number) => {
    if (score < 0.2) return 'text-[#00C853]'
    if (score < 0.4) return 'text-[#FFB020]'
    return 'text-[#FF3B30]'
  }

  const getRiskLabel = (score: number) => {
    if (score < 0.2) return 'Low Risk'
    if (score < 0.4) return 'Moderate Risk'
    return 'High Risk'
  }

  const getRiskBgColor = (score: number) => {
    if (score < 0.2) return 'bg-[#00C853]/10 border-[#00C853]'
    if (score < 0.4) return 'bg-[#FFB020]/10 border-[#FFB020]'
    return 'bg-[#FF3B30]/10 border-[#FF3B30]'
  }

  const getDriftColor = (drift: number) => {
    const driftPercent = drift * 100
    if (driftPercent <= 5) return 'text-[#00C853]'
    if (driftPercent <= 15) return 'text-[#FFB020]'
    return 'text-[#FF3B30]'
  }

  const getDriftBgColor = (drift: number) => {
    const driftPercent = drift * 100
    if (driftPercent <= 5) return 'bg-[#00C853]/10'
    if (driftPercent <= 15) return 'bg-[#FFB020]/10'
    return 'bg-[#FF3B30]/10'
  }

  if (sensitiveColumns.length === 0) {
    return (
      <div className="mt-4 border border-[#1A1A1A] rounded-lg p-4 bg-[#0A0A0A]">
        <div className="flex items-center gap-2 text-[#6B6B6B]">
          <Shield className="w-4 h-4" strokeWidth={1.5} />
          <span className="text-sm">No sensitive columns detected</span>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-4 border border-[#1A1A1A] rounded-xl overflow-hidden bg-[#0A0A0A]">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-4 py-3 bg-[#161616] hover:bg-[#1A1A1A] transition-colors flex items-center justify-between"
      >
        <div className="flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-[#FFB020]" strokeWidth={1.5} />
          <span className="font-semibold text-[#EDEDED]">Bias Analysis</span>
          <span className={`text-xs font-medium px-2 py-1 rounded border ${getRiskBgColor(overallRisk)} ${getRiskColor(overallRisk)}`}>
            {getRiskLabel(overallRisk)}: {(overallRisk * 100).toFixed(1)}%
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
          {/* Sensitive Columns Summary */}
          <div>
            <h3 className="text-sm font-semibold text-[#EDEDED] mb-3 uppercase tracking-wider">
              Sensitive Columns Found
            </h3>
            <div className="flex flex-wrap gap-2">
              {sensitiveColumns.map((col) => (
                <span
                  key={col}
                  className="px-3 py-1 bg-[#FFB020]/10 border border-[#FFB020] text-[#FFB020] rounded-full text-xs font-medium"
                >
                  {col}
                </span>
              ))}
            </div>
          </div>

          {/* Overall Risk Score */}
          <div className={`p-4 rounded-lg border ${getRiskBgColor(overallRisk)}`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-[#EDEDED] mb-1 uppercase tracking-wider">
                  Overall Bias Risk Score
                </h3>
                <p className="text-xs text-[#6B6B6B]">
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
                className="border border-[#1A1A1A] rounded-lg overflow-hidden"
              >
                <button
                  onClick={() => setExpandedColumn(isColumnExpanded ? null : detail.column)}
                  className="w-full px-4 py-3 bg-[#0A0A0A] hover:bg-[#161616] transition-colors flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-[#EDEDED] font-mono text-sm">
                      {detail.column}
                    </span>
                    <span className={`text-xs font-medium px-2 py-1 rounded ${getDriftBgColor(detail.max_drift)} ${getDriftColor(detail.max_drift)}`}>
                      Max Drift: {(detail.max_drift * 100).toFixed(1)}%
                    </span>
                  </div>
                  {isColumnExpanded ? (
                    <ChevronUp className="w-4 h-4 text-[#A1A1A1]" strokeWidth={2} />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#A1A1A1]" strokeWidth={2} />
                  )}
                </button>

                {isColumnExpanded && (
                  <div className="p-4 bg-[#000000]">
                    <div className="overflow-x-auto rounded-lg border border-[#1A1A1A]">
                      <table className="w-full text-sm">
                        <thead className="bg-[#161616]">
                          <tr>
                            <th className="text-left py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">
                              Value
                            </th>
                            <th className="text-right py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">
                              Real %
                            </th>
                            <th className="text-right py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">
                              Synthetic %
                            </th>
                            <th className="text-right py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">
                              Drift %
                            </th>
                            <th className="text-right py-2 px-3 font-medium text-[#6B6B6B] text-xs uppercase tracking-wider">
                              Visual
                            </th>
                          </tr>
                        </thead>
                        <tbody className="bg-[#0A0A0A]">
                          {Array.from(allValues)
                            .sort((a, b) => (drift[b] || 0) - (drift[a] || 0))
                            .map((value) => {
                              const realPct = (realDist[value] || 0) * 100
                              const syntheticPct = (syntheticDist[value] || 0) * 100
                              const driftPct = (drift[value] || 0) * 100

                              return (
                                <tr
                                  key={value}
                                  className="border-b border-[#1A1A1A] last:border-b-0"
                                >
                                  <td className="py-2 px-3 text-[#EDEDED] font-mono text-xs">
                                    {value}
                                  </td>
                                  <td className="py-2 px-3 text-right text-[#A1A1A1]">
                                    {realPct.toFixed(1)}%
                                  </td>
                                  <td className="py-2 px-3 text-right text-[#A1A1A1]">
                                    {syntheticPct.toFixed(1)}%
                                  </td>
                                  <td className={`py-2 px-3 text-right font-medium ${getDriftColor(drift[value] || 0)}`}>
                                    {driftPct.toFixed(1)}%
                                  </td>
                                  <td className="py-2 px-3">
                                    <div className="flex items-center justify-end gap-4">
                                      {/* Real Distribution Bar */}
                                      <div className="flex items-center gap-1">
                                        <span className="text-xs text-[#6B6B6B] w-8 text-right">Real</span>
                                        <div className="w-16 h-3 bg-[#161616] rounded overflow-hidden">
                                          <div
                                            className="h-full bg-[white]"
                                            style={{ width: `${realPct}%` }}
                                          />
                                        </div>
                                      </div>
                                      {/* Synthetic Distribution Bar */}
                                      <div className="flex items-center gap-1">
                                        <span className="text-xs text-[#6B6B6B] w-8 text-right">Syn</span>
                                        <div className="w-16 h-3 bg-[#161616] rounded overflow-hidden">
                                          <div
                                            className="h-full bg-[#A1A1A1]"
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
