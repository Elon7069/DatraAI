import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()

let client: SupabaseClient | null = null

if (supabaseUrl && supabaseAnonKey) {
  try {
    client = createClient(supabaseUrl, supabaseAnonKey)
  } catch (error) {
    console.error('Failed to create Supabase client:', error)
    client = null
  }
} else {
  // Log what's missing for debugging
  if (typeof window !== 'undefined') {
    // eslint-disable-next-line no-console
    console.warn('Supabase env vars are not set. Auth features are disabled.')
    // eslint-disable-next-line no-console
    console.warn('Missing:', {
      url: !supabaseUrl ? 'NEXT_PUBLIC_SUPABASE_URL' : null,
      key: !supabaseAnonKey ? 'NEXT_PUBLIC_SUPABASE_ANON_KEY' : null,
    })
  } else {
    // Server-side logging
    console.warn('[Server] Supabase env vars not configured:', {
      hasUrl: !!supabaseUrl,
      hasKey: !!supabaseAnonKey,
    })
  }
}

export const supabase = client
export const isSupabaseConfigured = !!client
