'use client'

import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { Upload, File as FileIcon, X, CheckCircle } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

interface FileUploadProps {
  onFileSelect: (file: File) => void
}

export default function FileUpload({ onFileSelect }: FileUploadProps) {
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      const file = acceptedFiles[0]
      
      if (!(file instanceof File)) {
        console.error('FileUpload Error: Expected File instance, got:', typeof file, file)
        throw new Error('Upload Error: Expected File instance.')
      }

      setSelectedFile(file)
      onFileSelect(file)
    }
  }, [onFileSelect])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
      'text/tab-separated-values': ['.tsv'],
      'text/plain': ['.txt'],
      'application/json': ['.json'],
      'application/vnd.ms-excel': ['.xls'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx']
    },
    maxFiles: 1,
    maxSize: 100 * 1024 * 1024, // 100MB
  })

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }

  const removeFile = () => {
    setSelectedFile(null)
    setUploadProgress(null)
  }

  return (
    <div className="w-full">
      <AnimatePresence mode="wait">
        {!selectedFile ? (
          <motion.div
            key="dropzone"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            {...getRootProps()}
          >
            <input {...getInputProps()} />
            <div
              className={`
                relative p-12 rounded-xl border-2 border-dashed cursor-pointer
                transition-all duration-300
                ${isDragActive 
                  ? 'border-white bg-white/5' 
                  : 'border-[#1A1A1A] bg-[#000000] hover:border-[#252525]'
                }
              `}
            >
              <div className="flex flex-col items-center text-center">
                <div className={`
                  w-16 h-16 rounded-xl flex items-center justify-center mb-4 transition-colors
                  ${isDragActive 
                    ? 'bg-white/10 border-2 border-white' 
                    : 'bg-[#0A0A0A] border-2 border-[#1A1A1A]'
                  }
                `}>
                  {isDragActive ? (
                    <FileIcon className="w-8 h-8 text-white" strokeWidth={1.5} />
                  ) : (
                    <Upload className="w-8 h-8 text-white" strokeWidth={1.5} />
                  )}
                </div>
                <p className="text-lg font-medium text-[#EDEDED] mb-2">
                  {isDragActive ? 'Drop your file here' : 'Drop CSV, Excel, or JSON'}
                </p>
                <p className="text-sm text-[#A1A1A1] mb-4">
                  or click to browse
                </p>
                <p className="text-xs text-[#6B6B6B]">
                  Max file size: 100MB • Supported: .csv, .xlsx, .xls, .json, .txt, .tsv
                </p>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="preview"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 rounded-xl bg-[#0A0A0A] border border-[#1A1A1A]"
          >
            <div className="flex items-center gap-4">
              {/* File Icon */}
              <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-[#000000] border border-[#1A1A1A] flex items-center justify-center">
                <FileIcon className="w-6 h-6 text-white" strokeWidth={1.5} />
              </div>

              {/* File Info */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#EDEDED] truncate">
                  {selectedFile.name}
                </p>
                <p className="text-xs text-[#6B6B6B] mt-0.5">
                  {formatFileSize(selectedFile.size)}
                </p>

                {/* Progress Bar */}
                {uploadProgress !== null && uploadProgress < 100 && (
                  <div className="mt-2 h-1 bg-[#161616] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${uploadProgress}%` }}
                      transition={{ duration: 0.3 }}
                      className="h-full bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Status/Action */}
              <div className="flex-shrink-0">
                {uploadProgress === 100 ? (
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-[#00C853]" strokeWidth={2} />
                    <button
                      onClick={removeFile}
                      className="p-1.5 rounded-lg text-[#A1A1A1] hover:text-[#FF3B30] hover:bg-[#161616] transition-colors"
                      title="Remove file"
                    >
                      <X className="w-4 h-4" strokeWidth={2} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={removeFile}
                    className="p-1.5 rounded-lg text-[#A1A1A1] hover:text-[#FF3B30] hover:bg-[#161616] transition-colors"
                    title="Remove file"
                  >
                    <X className="w-4 h-4" strokeWidth={2} />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
