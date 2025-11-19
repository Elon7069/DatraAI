'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { 
  Database, 
  Calendar, 
  Download, 
  Trash2, 
  Eye, 
  FileText, 
  Clock,
  Search,
  Filter,
  Plus
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import DashboardLayout from '@/components/dashboard/DashboardLayout'
import { useAuth } from '@/components/AuthProvider'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'

interface ChatProject {
  id: string
  title: string
  description: string
  lastMessage: string
  messageCount: number
  createdAt: number
  updatedAt: number
  fileUploaded?: string
  syntheticRows?: number
  messages: any[]
}

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ChatProject[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filteredProjects, setFilteredProjects] = useState<ChatProject[]>([])
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && !user) {
      router.push('/')
    }
  }, [user, loading, router])

  // Load projects from Supabase chats (fallback: previous behavior remains via parse if needed)
  useEffect(() => {
    loadProjects()
  }, [])

  const loadProjects = async () => {
    try {
      const { listChats } = await import('@/lib/database')
      const chats = await listChats()
      const projectsList: ChatProject[] = (chats || []).map((c: any, idx: number) => ({
        id: c.id,
        title: c.title || `Chat ${idx + 1}`,
        description: c.preview || 'Chat session',
        lastMessage: c.preview || '',
        messageCount: 0,
        createdAt: new Date(c.created_at || Date.now()).getTime(),
        updatedAt: new Date(c.updated_at || Date.now()).getTime(),
        messages: []
      }))
      setProjects(projectsList)
      setFilteredProjects(projectsList)
    } catch (error) {
      if (process.env.NODE_ENV === 'development') {
        console.error('Failed to load projects:', error)
      }
      toast.error('Failed to load projects. Please try again.')
    }
  }

  const parseChatHistoryToProjects = (messages: any[]): ChatProject[] => {
    const projects: ChatProject[] = []
    let currentProject: any = null
    let projectId = 1

    messages.forEach((message, index) => {
      // Start new project when user uploads a file
      if (message.type === 'user' && message.content.includes('📎 Uploaded:')) {
        if (currentProject) {
          projects.push(currentProject)
        }
        
        const fileName = message.content.replace('📎 Uploaded: ', '')
        currentProject = {
          id: `project-${projectId++}`,
          title: fileName.replace('.csv', ''),
          description: `Chat conversation with ${fileName}`,
          lastMessage: message.content,
          messageCount: 1,
          createdAt: message.timestamp,
          updatedAt: message.timestamp,
          fileUploaded: fileName,
          messages: [message]
        }
      } else if (currentProject) {
        // Add messages to current project
        currentProject.messages.push(message)
        currentProject.messageCount++
        currentProject.updatedAt = message.timestamp
        currentProject.lastMessage = message.content
        
        // Update project title if we have generation results
        if (message.type === 'assistant' && message.content.includes('Successfully generated')) {
          const match = message.content.match(/generated (\d+) synthetic rows/)
          if (match) {
            currentProject.syntheticRows = parseInt(match[1])
            currentProject.description = `Generated ${match[1]} synthetic rows from ${currentProject.fileUploaded}`
          }
        }
      }
    })

    // Add the last project if it exists
    if (currentProject) {
      projects.push(currentProject)
    }

    // If no file uploads found, create a single project from all messages
    if (projects.length === 0 && messages.length > 1) {
      projects.push({
        id: 'general-chat',
        title: 'General Chat',
        description: 'General conversation',
        lastMessage: messages[messages.length - 1].content,
        messageCount: messages.length,
        createdAt: messages[0].timestamp,
        updatedAt: messages[messages.length - 1].timestamp,
        messages
      })
    }

    return projects.sort((a, b) => b.updatedAt - a.updatedAt)
  }

  const handleSearch = (term: string) => {
    setSearchTerm(term)
    const filtered = projects.filter(project =>
      project.title.toLowerCase().includes(term.toLowerCase()) ||
      project.description.toLowerCase().includes(term.toLowerCase()) ||
      project.fileUploaded?.toLowerCase().includes(term.toLowerCase())
    )
    setFilteredProjects(filtered)
  }

  const deleteProject = (projectId: string) => {
    if (confirm('Are you sure you want to delete this project?')) {
      try {
        const updatedProjects = projects.filter(p => p.id !== projectId)
        setProjects(updatedProjects)
        setFilteredProjects(filteredProjects.filter(p => p.id !== projectId))
        
        // If this was the last project, clear localStorage
        if (updatedProjects.length === 0) {
          localStorage.removeItem('syntra-chat-history')
        }
        
        toast.success('Project deleted successfully')
      } catch (error) {
        toast.error('Failed to delete project')
      }
    }
  }

  const viewProject = (project: ChatProject) => {
    // Save the project messages to localStorage and navigate to dashboard
    localStorage.setItem('syntra-chat-history', JSON.stringify(project.messages))
    router.push('/dashboard')
  }

  const exportProject = (project: ChatProject) => {
    try {
      const dataStr = JSON.stringify(project, null, 2)
      const dataBlob = new Blob([dataStr], { type: 'application/json' })
      const url = URL.createObjectURL(dataBlob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${project.title}-project.json`
      link.click()
      URL.revokeObjectURL(url)
      toast.success('Project exported successfully')
    } catch (error) {
      toast.error('Failed to export project')
    }
  }

  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp)
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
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

  if (!user) {
    return null
  }

  return (
    <DashboardLayout 
      title="My Projects" 
      subtitle="Manage your chat conversations and synthetic data projects"
      rightActions={(
        <Button onClick={() => router.push('/dashboard')} className="rounded-full bg-gradient-syntra hover:bg-gradient-syntra-hover">
          <Plus className="w-4 h-4 mr-2" />
          New Project
        </Button>
      )}
    >
      {/* Search and Filters */}
      <div className="mb-4">
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search projects..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-500"
              />
            </div>
            <div className="text-sm text-slate-600 dark:text-slate-400">
              {filteredProjects.length} project{filteredProjects.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>

        {/* Projects Grid */}
        <div className="">
          {filteredProjects.length === 0 ? (
            <div className="text-center py-12">
              <Database className="w-16 h-16 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 dark:text-slate-100 mb-2">
                {searchTerm ? 'No projects found' : 'No projects yet'}
              </h3>
              <p className="text-slate-600 dark:text-slate-400 mb-6">
                {searchTerm 
                  ? 'Try adjusting your search terms'
                  : 'Start a new conversation to create your first project'
                }
              </p>
              {!searchTerm && (
                <Button
                  onClick={() => router.push('/dashboard')}
                  className="rounded-full bg-gradient-syntra hover:bg-gradient-syntra-hover"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Start New Project
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredProjects.map((project) => (
                <motion.div
                  key={project.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-6 hover:shadow-lg transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-1 truncate">
                        {project.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                        {project.description}
                      </p>
                    </div>
                    <Button
                      onClick={() => deleteProject(project.id)}
                      size="sm"
                      variant="ghost"
                      className="text-red-500 hover:text-red-600 hover:bg-red-50 p-2"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="flex items-center text-sm text-slate-500 dark:text-slate-400">
                      <FileText className="w-4 h-4 mr-2" />
                      {project.messageCount} messages
                    </div>
                    {project.fileUploaded && (
                      <div className="flex items-center text-sm text-slate-500 dark:text-slate-400">
                        <Database className="w-4 h-4 mr-2" />
                        {project.fileUploaded}
                      </div>
                    )}
                    {project.syntheticRows && (
                      <div className="flex items-center text-sm text-slate-500 dark:text-slate-400">
                        <Download className="w-4 h-4 mr-2" />
                        {project.syntheticRows} synthetic rows
                      </div>
                    )}
                    <div className="flex items-center text-sm text-slate-500 dark:text-slate-400">
                      <Clock className="w-4 h-4 mr-2" />
                      {formatDate(project.updatedAt)}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => viewProject(project)}
                      size="sm"
                      className="flex-1 rounded-lg bg-gradient-syntra hover:bg-gradient-syntra-hover"
                    >
                      <Eye className="w-4 h-4 mr-2" />
                      View
                    </Button>
                    <Button
                      onClick={() => exportProject(project)}
                      size="sm"
                      variant="outline"
                      className="rounded-lg"
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
    </DashboardLayout>
  )
}
