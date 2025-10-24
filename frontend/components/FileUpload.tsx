'use client'

import { useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, File as FileIcon } from 'lucide-react'
import { motion } from 'framer-motion'

interface FileUploadProps {
  onFileSelect: (file: File) => void
}

export default function FileUpload({ onFileSelect }: FileUploadProps) {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      onFileSelect(acceptedFiles[0])
    }
  }, [onFileSelect])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'text/tab-separated-values': ['.tsv'],
      'text/plain': ['.txt'],
      'application/json': ['.json'],
      'application/pdf': ['.pdf'],
      'application/vnd.ms-excel': ['.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']
    },
    maxFiles: 1
  })

  return (
    <div {...getRootProps()}>
      <input {...getInputProps()} />
      <motion.div
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        className={`
          relative p-8 rounded-2xl border-2 border-dashed cursor-pointer
          transition-all duration-300
          ${isDragActive 
            ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/20' 
            : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400'
          }
        `}
      >
        <div className="flex flex-col items-center text-center">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-indigo-100 to-blue-100 dark:from-indigo-900 dark:to-blue-900 flex items-center justify-center mb-4">
            {isDragActive ? (
              <FileIcon className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
            ) : (
              <Upload className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
            )}
          </div>
          <p className="text-lg font-medium mb-2">
            {isDragActive ? 'Drop your file here' : 'Upload file (CSV, Excel, JSON, PDF, TXT)'}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Drag and drop or click to browse
          </p>
        </div>
      </motion.div>
    </div>
  )
}
