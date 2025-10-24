import { NextResponse } from 'next/server'
import { getSupabaseAdmin } from '@/lib/supabaseAdmin'

// Create a user as confirmed so they can sign in immediately
export async function POST(request: Request) {
  try {
    const { email, password } = await request.json()
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 })
    }

    const admin = getSupabaseAdmin()
    // Create user as confirmed (no email confirmation required)
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })

    if (error) {
      // If the user already exists, allow the client to proceed to sign-in
      const msg = (error.message || '').toLowerCase()
      if (msg.includes('already registered') || msg.includes('user already exists')) {
        return NextResponse.json({ user: null, note: 'user-exists' })
      }
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json({ user: data.user })
  } catch (e: any) {
    const message = typeof e?.message === 'string' ? e.message : 'Unknown error'
    const status = message.toLowerCase().includes('not configured') ? 500 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
