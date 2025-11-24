'use client'

import type { FileAttachment } from './ChatInterface'
import { X, FileText } from 'lucide-react'

interface FilePreviewCardProps {
  file: FileAttachment
  onRemove?: () => void
  onAnalyze?: () => void
}

function formatFileSize(size: number) {
  if (size >= 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`
  }
  if (size >= 1024) {
    return `${(size / 1024).toFixed(1)} KB`
  }
  return `${size} B`
}

export default function FilePreviewCard({ file, onRemove, onAnalyze }: FilePreviewCardProps) {
  const { name, size, rows, columns } = file
  const columnPreview = columns?.slice(0, 5).join(', ')

  return (
    <div className="mt-2 rounded-lg bg-[#161616] border border-[#1A1A1A] p-4 text-xs text-[#EDEDED]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <div className="mt-0.5">
            <FileText className="w-5 h-5 text-[white]" strokeWidth={1.5} />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-medium text-[#EDEDED] line-clamp-1">
              {name}
            </div>
            <div className="text-[11px] text-[#A1A1A1]">
              {formatFileSize(size)}
              {rows !== undefined && (
                <> • {rows.toLocaleString()} rows</>
              )}
              {columns && columns.length > 0 && (
                <> • {columns.length} columns</>
              )}
            </div>
          </div>
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove file"
            className="p-1 rounded-md hover:bg-[#1F1F1F] text-[#A1A1A1] transition-colors duration-200"
          >
            <X className="w-3 h-3" strokeWidth={1.5} />
          </button>
        )}
      </div>

      {columns && columns.length > 0 && (
        <div className="mt-3 border-t border-[#1A1A1A] pt-2">
          <div className="text-[11px] text-[#6B6B6B] mb-1">Columns</div>
          <div className="text-[11px] text-[#EDEDED] truncate">
            {columnPreview}
            {columns.length > 5 && '…'}
          </div>
        </div>
      )}

      <div className="mt-3">
        <button
          type="button"
          onClick={onAnalyze}
          className="inline-flex items-center justify-center px-3 py-1.5 rounded-md bg-[white] text-black text-[11px] font-medium transition-colors duration-200"
          aria-label="Analyze file"
        >
          Analyze File
        </button>
      </div>
    </div>
  )
}






