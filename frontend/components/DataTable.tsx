'use client'

import { useState } from 'react'
import { Download, Copy, Check } from 'lucide-react'
import { toast } from 'sonner'

interface DataTableProps {
  data: any[]
}

export default function DataTable({ data }: DataTableProps) {
  const [copiedCell, setCopiedCell] = useState<string | null>(null)

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-12 text-[#6B6B6B] bg-[#0A0A0A] rounded-xl border border-[#1A1A1A]">
        No data to display
      </div>
    )
  }

  const headers = Object.keys(data[0])

  const copyToClipboard = (value: any, cellId: string) => {
    navigator.clipboard.writeText(String(value))
    setCopiedCell(cellId)
    setTimeout(() => setCopiedCell(null), 2000)
    toast.success('Copied to clipboard')
  }

  const exportToCSV = () => {
    const csv = [
      headers.join(','),
      ...data.map((row) => headers.map((h) => row[h]).join(','))
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'data.csv'
    a.click()
    URL.revokeObjectURL(url)
    toast.success('CSV exported successfully')
  }

  return (
    <div className="w-full">
      {/* Header with Export Button */}
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs uppercase tracking-wider text-[#6B6B6B] font-medium">
          Data Preview ({data.length} rows)
        </p>
        <button
          onClick={exportToCSV}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[white] text-black text-xs font-medium hover:bg-[white] transition-colors active:scale-95"
        >
          <Download className="w-3 h-3" strokeWidth={2} />
          Export CSV
        </button>
      </div>

      {/* Table Container */}
      <div className="overflow-x-auto rounded-xl border border-[#1A1A1A] bg-[#0A0A0A]">
        <table className="w-full text-sm">
          <thead className="bg-[#161616] sticky top-0">
            <tr>
              {headers.map((header, i) => (
                <th
                  key={i}
                  className="px-4 py-3 text-left font-medium text-[#6B6B6B] uppercase text-xs tracking-wider border-b border-[#1A1A1A]"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr
                key={i}
                className="hover:bg-[#161616] transition-colors group"
              >
                {headers.map((header, j) => {
                  const cellId = `${i}-${j}`
                  const value = row[header]
                  const isCopied = copiedCell === cellId

                  return (
                    <td
                      key={j}
                      className="px-4 py-3 border-b border-[#1A1A1A] text-[#EDEDED] relative"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate max-w-xs">
                          {value !== null && value !== undefined
                            ? String(value)
                            : '—'}
                        </span>
                        <button
                          onClick={() => copyToClipboard(value, cellId)}
                          className="flex-shrink-0 opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-[#0A0A0A] transition-all"
                          title="Copy value"
                        >
                          {isCopied ? (
                            <Check className="w-3 h-3 text-[#00C853]" strokeWidth={2} />
                          ) : (
                            <Copy className="w-3 h-3 text-[#6B6B6B]" strokeWidth={1.5} />
                          )}
                        </button>
                      </div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
