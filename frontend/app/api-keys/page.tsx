'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import { Key, Copy, Trash2, Plus, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '@/components/AuthProvider'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { createApiKey, getApiKeys, deleteApiKey } from '@/lib/database'
import DashboardLayout from '@/components/dashboard/DashboardLayout'
import { toast } from 'sonner'

export default function ApiKeysPage() {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [keys, setKeys] = useState<any[]>([])
  const [name, setName] = useState('')
  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(new Set())

  useEffect(() => {
    if (!loading && !user) router.push('/')
  }, [user, loading, router])

  useEffect(() => {
    (async () => {
      try {
        const data = await getApiKeys()
        setKeys(data || [])
      } catch (error) {
        console.error('Failed to load API keys:', error)
      }
    })()
  }, [])

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
    toast.success('Copied to clipboard!')
  }

  const toggleKeyVisibility = (keyId: string) => {
    setVisibleKeys(prev => {
      const newSet = new Set(prev)
      if (newSet.has(keyId)) {
        newSet.delete(keyId)
      } else {
        newSet.add(keyId)
      }
      return newSet
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-syntra-blue mx-auto mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user) return null

  return (
    <DashboardLayout 
      title="API Keys" 
      subtitle="Manage your API keys to integrate Datra with your applications"
    >
      <div className="max-w-5xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            

            {/* Create New Key Card */}
            <Card className="border-slate-200 dark:border-slate-800 mb-6">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Plus className="w-5 h-5 text-syntra-blue" />
                  Create a New API Key
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-3">
                  <Input 
                    placeholder="Enter key name (e.g., Production, Development)" 
                    value={name} 
                    onChange={(e) => setName(e.target.value)}
                    className="flex-1"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && name.trim()) {
                        (async () => {
                          try {
                            const key = await createApiKey(name || 'Default Key')
                            setKeys([key, ...keys])
                            setName('')
                            toast.success('API key created successfully!')
                          } catch (error) {
                            toast.error('Failed to create API key')
                          }
                        })()
                      }
                    }}
                  />
                  <Button 
                    onClick={async () => {
                      if (!name.trim()) {
                        toast.error('Please enter a key name')
                        return
                      }
                      try {
                        const key = await createApiKey(name || 'Default Key')
                        setKeys([key, ...keys])
                        setName('')
                        toast.success('API key created successfully!')
                      } catch (error) {
                        toast.error('Failed to create API key')
                      }
                    }} 
                    className="bg-gradient-syntra hover:bg-gradient-syntra-hover"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Generate Key
                  </Button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-3">
                  Keep your API keys secure and never share them publicly.
                </p>
              </CardContent>
            </Card>

            {/* Keys List */}
            <div className="space-y-4">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                Your API Keys ({keys.length})
              </h2>
              
              {keys.length === 0 ? (
                <Card className="border-slate-200 dark:border-slate-800">
                  <CardContent className="py-12 text-center">
                    <Key className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-slate-900 dark:text-slate-100 mb-2">
                      No API keys yet
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Create your first API key to start integrating with Datra
                    </p>
                  </CardContent>
                </Card>
              ) : (
                keys.map((k, index) => (
                  <motion.div
                    key={k.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <Card className="border-slate-200 dark:border-slate-800 hover:border-syntra-blue transition-colors">
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <Key className="w-4 h-4 text-syntra-blue flex-shrink-0" />
                              <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                                {k.key_name}
                              </h3>
                            </div>
                            <div className="flex items-center gap-2 mb-2">
                              <code className="text-sm bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded font-mono break-all">
                                {visibleKeys.has(k.id) ? (k.key || k.key_preview) : '••••••••••••••••••••••••••••••••'}
                              </code>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleKeyVisibility(k.id)}
                                className="flex-shrink-0"
                              >
                                {visibleKeys.has(k.id) ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </Button>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Created {new Date(k.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex gap-2 flex-shrink-0">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => copyToClipboard(k.key || k.key_preview)}
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                if (confirm('Are you sure you want to delete this API key? This action cannot be undone.')) {
                                  try {
                                    await deleteApiKey(k.id)
                                    setKeys(keys.filter(x => x.id !== k.id))
                                    toast.success('API key deleted')
                                  } catch (error) {
                                    toast.error('Failed to delete API key')
                                  }
                                }
                              }}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))
              )}
            </div>

            {/* Info Section */}
            <Card className="border-slate-200 dark:border-slate-800 bg-gradient-to-br from-syntra-blue/5 to-syntra-teal/5 mt-8">
              <CardContent className="p-6">
                <h3 className="font-semibold mb-3 text-slate-900 dark:text-slate-100">
                  API Usage
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                  Use your API key to authenticate requests to the Datra API:
                </p>
                <pre className="bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto text-xs">
{`curl -X POST https://api.syntra.ai/generate \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"rows": 100, "model": "ctgan"}'`}
                </pre>
              </CardContent>
            </Card>
          </motion.div>
      </div>
    </DashboardLayout>
  )
}
