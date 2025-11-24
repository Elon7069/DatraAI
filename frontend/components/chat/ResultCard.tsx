'use client'

import type { GenerationResult } from './ChatInterface'
import { Check, Download, Info } from 'lucide-react'

interface ResultCardProps {
  result: GenerationResult
  onDownload?: () => void
  onViewDetails?: () => void
}

export default function ResultCard({ result, onDownload, onViewDetails }: ResultCardProps) {
  const { filename, rows, columns, duration, stats } = result

  return (
    <div className="mt-2 rounded-lg bg-[#161616] border border-[#1A1A1A] p-4 text-xs text-[#EDEDED] space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm font-medium text-[#EDEDED] truncate">
          {filename}
        </div>
        <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#0A0A0A] border border-[#1A1A1A]">
          <Check className="w-3 h-3 text-[#00C853]" strokeWidth={1.5} />
          <span className="text-[11px] text-[#A1A1A1]">Ready</span>
        </div>
      </div>

      <div className="border-t border-[#1A1A1A] pt-2 space-y-1">
        <div className="text-[11px] text-[#EDEDED]">
          {rows.toLocaleString()} rows • {columns} columns
        </div>
        <div className="text-[11px] text-[#6B6B6B]">
          Generated in {duration}
        </div>
      </div>

      <div className="border-t border-[#1A1A1A] pt-2 space-y-1">
        <div className="text-[11px] text-[#A1A1A1]">Stats</div>
        <ul className="space-y-1">
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[white]" />
            <span className="text-[11px] text-[#EDEDED]">
              Drift: {stats.drift.toFixed(2)} (Excellent)
            </span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[white]" />
            <span className="text-[11px] text-[#EDEDED]">
              Privacy: {stats.privacy}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[white]" />
            <span className="text-[11px] text-[#EDEDED]">
              Bias: {stats.bias}
            </span>
          </li>
        </ul>
      </div>

      <div className="border-t border-[#1A1A1A] pt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onDownload}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[white] text-black text-[11px] font-medium transition-colors duration-200"
          aria-label="Download synthetic CSV"
        >
          <Download className="w-3 h-3" strokeWidth={1.5} />
          Download CSV
        </button>
        <button
          type="button"
          onClick={onViewDetails}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#1A1A1A] text-[11px] text-[#EDEDED] bg-transparent hover:bg-[#161616] transition-colors duration-200"
          aria-label="View generation details"
        >
          <Info className="w-3 h-3" strokeWidth={1.5} />
          View Details
        </button>
      </div>
    </div>
  )
}






