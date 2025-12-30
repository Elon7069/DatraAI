import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

let client: SupabaseClient | null = null

if (supabaseUrl && supabaseAnonKey) {
  client = createClient(supabaseUrl, supabaseAnonKey)
} else {
  // In dev, allow app to render without Supabase configured
  if (typeof window !== 'undefined') {
    // eslint-disable-next-line no-console
    console.warn('Supabase env vars are not set. Auth features are disabled.')
  }
}

export const supabase = client
export const isSupabaseConfigured = !!client
