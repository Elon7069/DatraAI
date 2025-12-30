import { supabase } from './supabase'

export interface Project {
  id?: string
  user_id?: string
  name: string
  description?: string
  original_file_name?: string
  original_row_count?: number
  synthetic_row_count?: number
  status?: string
  created_at?: string
  updated_at?: string
}

export interface VisualItem {
  id?: string
  dataset_id: string
  storage_path: string
  filename?: string
  mime?: string
  labels?: Array<{
    label: string
    bbox?: [number, number, number, number]
    confidence?: number
    segment?: string
  }>
  width?: number
  height?: number
  created_at?: string
}

export interface ValidationReport {
  id?: string
  job_id: string
  report: {
    ks?: Record<string, number>
    tvd?: Record<string, number>
    corr_drift?: {
      score: number
      matrix_diff?: number[][]
    }
    overall?: number
    overall_quality_score?: number
  }
  overall_score?: number
  created_at?: string
}

export interface BiasReport {
  id?: string
  job_id: string
  report: {
    sensitive_columns?: string[]
    details?: Array<{
      column: string
      real: Record<string, number>
      synthetic: Record<string, number>
      max_drift: number
    }>
    overall_bias_score?: number
    overall_bias_risk_score?: number
  }
  overall_bias_score?: number
  created_at?: string
}

export interface Prompt {
  id?: string
  project_id?: string
  name: string
  description?: string
  prompt_text: string
  variables?: Record<string, any>
  created_by?: string
  created_at?: string
}

export interface UsageStat {
  user_id?: string
  project_id?: string
  rows_generated: number
  processing_time_ms?: number
}

// Chats & Messages (mapped to sessions and chat_messages)
export interface ChatMeta {
  id: string
  user_id: string
  title?: string
  created_at?: string
}

export interface ChatMessage {
  id: string
  chat_id: string
  user_id: string
  timestamp: number
  type: 'user' | 'assistant'
  content: string
  data?: any
}

export async function getOrCreateActiveChat(): Promise<ChatMeta> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Not authenticated')

  // Check for existing active chat (most recent one)
  const { data: existing, error: listError } = await supabase
    .from('sessions')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(1)

  if (listError) throw listError
  
  // If a recent chat exists (within last 24 hours), use it
  if (existing && existing.length > 0) {
    const lastChat = existing[0]
    const lastUpdate = new Date(lastChat.updated_at || lastChat.created_at).getTime()
    const now = Date.now()
    const hoursSinceUpdate = (now - lastUpdate) / (1000 * 60 * 60)
    
    // Reuse chat if updated within last 24 hours, otherwise create new
    if (hoursSinceUpdate < 24) {
      return lastChat as unknown as ChatMeta
    }
  }

  // Create new chat session
  const { data: created, error: createError } = await supabase
    .from('sessions')
    .insert([{ 
      user_id: userId, 
      title: 'New Chat',
      updated_at: new Date().toISOString()
    }])
    .select()
    .single()

  if (createError) throw createError
  return created as unknown as ChatMeta
}

export async function listChats(): Promise<ChatMeta[]> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Not authenticated')

  // Fetch sessions with the latest message timestamp for better sorting
  const { data, error } = await supabase
    .from('sessions')
    .select(`
      *,
      chat_messages (
        created_at
      )
    `)
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })

  if (error) throw error
  
  // Process and sort by most recent activity
  const sessions = (data || []).map((session: any) => {
    const messages = session.chat_messages || []
    const lastMessageTime = messages.length > 0 
      ? Math.max(...messages.map((m: any) => new Date(m.created_at).getTime()))
      : new Date(session.created_at).getTime()
    
    return {
      ...session,
      last_timestamp: lastMessageTime
    }
  })
  
  // Sort by most recent activity
  sessions.sort((a, b) => b.last_timestamp - a.last_timestamp)
  
  return sessions as unknown as ChatMeta[]
}

export async function listMessages(chatId: string): Promise<ChatMessage[]> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('session_id', chatId)
    .order('created_at', { ascending: true })

  if (error) throw error
  const rows = data || []
  // Expand each row into one or two ChatMessage entries based on which fields are present
  const expanded: ChatMessage[] = []
  for (const r of rows as any[]) {
    if (r.user_message) {
      expanded.push({
        id: r.id,
        chat_id: r.session_id,
        user_id: r.user_id,
        timestamp: new Date(r.created_at).getTime(),
        type: 'user',
        content: r.user_message,
      })
    }
    if (r.bot_response) {
      expanded.push({
        id: r.id + ':bot',
        chat_id: r.session_id,
        user_id: r.user_id,
        timestamp: new Date(r.created_at).getTime(),
        type: 'assistant',
        content: r.bot_response,
      })
    }
  }
  return expanded
}

export async function createMessage(chatId: string, msg: Omit<ChatMessage, 'id' | 'user_id'>): Promise<ChatMessage> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Not authenticated')

  const isUser = msg.type === 'user'
  const insertPayload: any = {
    session_id: chatId,
    user_id: userId,
    user_message: isUser ? msg.content : null,
    bot_response: !isUser ? msg.content : null,
    context_memory: msg.data ?? null,
  }

  const { data, error } = await supabase
    .from('chat_messages')
    .insert([insertPayload])
    .select()
    .single()

  if (error) throw error

  // Update session's updated_at timestamp to reflect latest activity
  await supabase
    .from('sessions')
    .update({ updated_at: new Date().toISOString() })
    .eq('id', chatId)

  return {
    id: data.id,
    chat_id: data.session_id,
    user_id: data.user_id,
    timestamp: msg.timestamp ?? Date.now(),
    type: msg.type,
    content: msg.content,
    data: msg.data,
  }
}

export async function updateMessage(messageId: string, updates: Partial<ChatMessage>) {
  if (!supabase) throw new Error('Supabase is not configured')
  const patch: any = {}
  if (updates.type === 'user' && updates.content) patch.user_message = updates.content
  if (updates.type === 'assistant' && updates.content) patch.bot_response = updates.content
  if (updates.data !== undefined) patch.context_memory = updates.data
  const { error } = await supabase
    .from('chat_messages')
    .update(patch)
    .eq('id', messageId)
  if (error) throw error
}

export async function deleteMessage(messageId: string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { error } = await supabase
    .from('chat_messages')
    .delete()
    .eq('id', messageId)
  if (error) throw error
}

export async function upsertChatMeta(chatId: string, meta: Partial<Pick<ChatMeta, 'title'>>) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { error } = await supabase
    .from('sessions')
    .update({ 
      title: meta.title,
      updated_at: new Date().toISOString()
    })
    .eq('id', chatId)
  if (error) throw error
}

export async function deleteChat(chatId: string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Not authenticated')

  // Delete all messages first (cascade should handle this, but being explicit)
  await supabase
    .from('chat_messages')
    .delete()
    .eq('session_id', chatId)

  // Delete the session
  const { error } = await supabase
    .from('sessions')
    .delete()
    .eq('id', chatId)
    .eq('user_id', userId)
  
  if (error) throw error
}

export async function updateChatTitle(chatId: string, title: string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: auth } = await supabase.auth.getUser()
  const userId = auth.user?.id
  if (!userId) throw new Error('Not authenticated')

  const { error } = await supabase
    .from('sessions')
    .update({ 
      title,
      updated_at: new Date().toISOString()
    })
    .eq('id', chatId)
    .eq('user_id', userId)
  
  if (error) throw error
}

// Generate chat title from first message
export function generateChatTitle(firstMessage: string): string {
  // Take first 50 characters and clean up
  let title = firstMessage.trim().slice(0, 50)
  
  // Remove newlines and extra spaces
  title = title.replace(/\s+/g, ' ')
  
  // If we cut mid-word, find last space and cut there
  if (firstMessage.length > 50) {
    const lastSpace = title.lastIndexOf(' ')
    if (lastSpace > 20) {
      title = title.slice(0, lastSpace) + '...'
    } else {
      title = title + '...'
    }
  }
  
  return title
}

// Datasets (map former Project helpers)
export async function createProject(project: Project) {
  if (!supabase) throw new Error('Supabase is not configured')
  
  // Get authenticated user
  const { data: userData, error: authError } = await supabase.auth.getUser()
  if (authError) {
    throw new Error(`Authentication error: ${authError.message}`)
  }
  
  const userId = userData?.user?.id
  if (!userId) {
    throw new Error('Not authenticated: No user ID found')
  }

  // Verify user exists in auth.users (this helps debug FK issues)
  // Note: If your FK references profiles table, ensure profile exists first
  try {
    // Try to ensure profile exists if using profiles table
    // Include email from userData to ensure profile is complete
    const { error: profileError } = await supabase
      .from('profiles')
      .upsert({ 
        id: userId,
        email: userData.user?.email || null
      }, { 
        onConflict: 'id',
        ignoreDuplicates: false
      })
    
    // If profiles table doesn't exist, that's okay - FK might reference auth.users directly
    if (profileError && !profileError.message.includes('relation') && !profileError.message.includes('does not exist')) {
      console.warn('Profile upsert warning:', profileError.message)
      // If upsert fails, try insert (in case profile doesn't exist)
      const { error: insertError } = await supabase
        .from('profiles')
        .insert({ 
          id: userId,
          email: userData.user?.email || null,
          plan: 'free'
        })
        .select()
        .single()
      
      if (insertError && !insertError.message.includes('duplicate') && !insertError.message.includes('unique')) {
        throw new Error(`Failed to create profile: ${insertError.message}`)
      }
    }
  } catch (e: any) {
    // Profiles table might not exist - that's fine if FK references auth.users
    // But if FK references profiles, we need to throw the error
    if (e?.message?.includes('foreign key') || e?.message?.includes('constraint')) {
      throw new Error(
        `Profile creation failed: ${e.message}. ` +
        `The foreign key constraint requires a profile record. ` +
        `Please ensure your database has a trigger to auto-create profiles, or create the profile manually.`
      )
    }
    console.debug('Profiles check skipped:', e)
  }

  // Insert dataset
  const { data, error } = await supabase
    .from('datasets')
    .insert([
      {
        user_id: userId,
        name: project.name,
        description: project.description,
        schema_info: null,
        sample_preview: null,
        file_url: null,
        kind: 'synthetic',
        row_count: project.synthetic_row_count ?? 0,
      },
    ])
    .select()
    .single()

  if (error) {
    // Provide more helpful error messages
    if (error.code === '23503') {
      // Foreign key violation
      throw new Error(
        `Foreign key constraint violation: The user_id "${userId}" does not exist in the referenced table. ` +
        `Please check:\n` +
        `1. Run the diagnostic queries in database_fix.sql\n` +
        `2. Ensure the foreign key references auth.users(id) or public.profiles(id)\n` +
        `3. Verify the user exists in the referenced table`
      )
    }
    throw new Error(`Database error: ${error.message} (Code: ${error.code || 'unknown'})`)
  }
  
  return data
}

export async function getProjects(limit = 10) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase
    .from('datasets')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return data
}

export async function getProjectById(id: string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase
    .from('datasets')
    .select('*')
    .eq('id', id)
    .single()

  if (error) throw error
  return data
}

export async function updateProject(id: string, updates: Partial<Project>) {
  if (!supabase) throw new Error('Supabase is not configured')
  const patch: any = {}
  if (updates.name !== undefined) patch.name = updates.name
  if (updates.description !== undefined) patch.description = updates.description
  if (updates.synthetic_row_count !== undefined) patch.row_count = updates.synthetic_row_count
  const { data, error } = await supabase
    .from('datasets')
    .update(patch)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteProject(id: string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { error } = await supabase
    .from('datasets')
    .delete()
    .eq('id', id)
  if (error) throw error
}

// Generation history (map former UsageStat)
export async function recordUsage(stats: UsageStat & { input_prompt?: string; model_used?: string; dataset_id?: string; parameters?: any }) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData, error: authError } = await supabase.auth.getUser()
  if (authError) throw authError
  const userId = userData?.user?.id
  if (!userId) throw new Error('Not authenticated')
  
  const { data, error } = await supabase
    .from('generation_history')
    .insert([
      {
        user_id: userId,
        dataset_id: stats.dataset_id || null,
        model_used: stats.model_used || 'GaussianCopula',
        input_prompt: stats.input_prompt || null,
        parameters: stats.parameters || null,
        generated_samples_count: stats.rows_generated,
        status: 'completed',
        duration_ms: stats.processing_time_ms || 0,
      },
    ])
    .select()
    .single()

  if (error) throw error
  return data
}

export async function getUserStats() {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from('generation_history')
    .select('*')
    .eq('user_id', userData.user?.id)
    .order('created_at', { ascending: false })

  if (error) throw error

  const totalRows = data?.reduce((sum, r) => sum + (r.generated_samples_count || 0), 0) || 0
  const avgProcessingTime = data?.length ? data.reduce((s, r) => s + (r.duration_ms || 0), 0) / data.length : 0

  return {
    records: data,
    totalRows,
    avgProcessingTime,
    totalGenerations: data?.length || 0,
  }
}

// User Profile (profiles)
export async function getUserProfile() {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userData.user?.id)
    .single()

  if (error && (error as any).code !== 'PGRST116') throw error
  return data
}

export async function updateUserProfile(updates: {
  name?: string
  plan?: 'free' | 'pro' | 'enterprise'
}) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from('profiles')
    .upsert([
      {
        id: userData.user?.id,
        name: updates.name,
        plan: updates.plan as any,
      },
    ])
    .select()
    .single()

  if (error) throw error
  return data
}

// API Keys (simple uuid keys)
export async function createApiKey() {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from('api_keys')
    .insert([
      { user_id: userData.user?.id },
    ])
    .select()
    .single()
  if (error) throw error
  return data // includes generated api_key uuid
}

export async function getApiKeys() {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase
    .from('api_keys')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function deleteApiKey(id: string) {
  if (!supabase) throw new Error('Supabase is not configured')
  const { error } = await supabase
    .from('api_keys')
    .delete()
    .eq('id', id)
  if (error) throw error
}

export async function updateApiKeyLastUsed(_key: string) {
  // Not implemented for simple uuid keys
  return
}

// ============================================================================
// PROJECTS (New Projects Table)
// ============================================================================

export async function createProjectRecord(name: string, description?: string): Promise<Project> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData } = await supabase.auth.getUser()
  const userId = userData.user?.id
  if (!userId) throw new Error('Not authenticated')

  const { data, error } = await supabase
    .from('projects')
    .insert([{ user_id: userId, name, description }])
    .select()
    .single()

  if (error) throw error
  return data as Project
}

export async function getProjectsList(limit = 50): Promise<Project[]> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData } = await supabase.auth.getUser()
  const userId = userData.user?.id
  if (!userId) throw new Error('Not authenticated')

  const { data, error } = await supabase
    .from('projects')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data || []) as Project[]
}

export async function deleteProjectRecord(id: string): Promise<void> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData } = await supabase.auth.getUser()
  const userId = userData.user?.id
  if (!userId) throw new Error('Not authenticated')

  const { error } = await supabase
    .from('projects')
    .delete()
    .eq('id', id)
    .eq('user_id', userId)

  if (error) throw error
}

// ============================================================================
// PROMPTS
// ============================================================================

export async function createPromptRecord(prompt: Omit<Prompt, 'id' | 'created_at'>): Promise<Prompt> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData } = await supabase.auth.getUser()
  const userId = userData.user?.id
  if (!userId) throw new Error('Not authenticated')

  const { data, error } = await supabase
    .from('prompts')
    .insert([{ ...prompt, created_by: userId }])
    .select()
    .single()

  if (error) throw error
  return data as Prompt
}

export async function getPromptsList(projectId?: string, limit = 100): Promise<Prompt[]> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data: userData } = await supabase.auth.getUser()
  const userId = userData.user?.id
  if (!userId) throw new Error('Not authenticated')

  let query = supabase
    .from('prompts')
    .select('*')
    .eq('created_by', userId)

  if (projectId) {
    query = query.eq('project_id', projectId)
  }

  const { data, error } = await query
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data || []) as Prompt[]
}

// ============================================================================
// VISUAL DATASETS
// ============================================================================

export async function getVisualItems(datasetId: string, limit = 1000): Promise<VisualItem[]> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase
    .from('visual_items')
    .select('*')
    .eq('dataset_id', datasetId)
    .order('created_at', { ascending: true })
    .limit(limit)

  if (error) throw error
  return (data || []) as VisualItem[]
}
