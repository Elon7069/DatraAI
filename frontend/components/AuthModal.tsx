'use client'

import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import { motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

export default function AuthModal({ isOpen, onCloseAction, mode = 'signin' }: {
  isOpen: boolean
  onCloseAction: () => void
  mode?: 'signin' | 'signup'
}) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [isSignUp, setIsSignUp] = useState(mode === 'signup')

  // Lock body scroll when modal is open
  useEffect(() => {
    const originalOverflow = document.documentElement.style.overflow
    if (isOpen) {
      document.documentElement.style.overflow = 'hidden'
    }
    return () => {
      document.documentElement.style.overflow = originalOverflow
    }
  }, [isOpen])

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseAction()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onCloseAction])

  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!isOpen || !mounted) return null

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      if (!supabase) {
        throw new Error('Authentication is not configured. Please ensure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set in .env.local and restart the dev server.')
      }

      if (isSignUp) {
        // Fast signup via server API (creates confirmed user)
        const res = await fetch('/api/auth/fast-signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        })
        
        const json = await res.json()
        
        if (!res.ok) {
          // If user already exists, try to sign them in instead
          if (json?.note === 'user-exists' || json?.error?.toLowerCase().includes('already')) {
            const { data, error: signInError } = await supabase.auth.signInWithPassword({
              email,
              password,
            })
            if (signInError) {
              throw new Error(signInError.message || 'Failed to sign in. Please check your credentials.')
            }
            onCloseAction()
            window.location.href = '/dashboard'
            return
          }
          throw new Error(json?.error || 'Sign up failed. Please try again.')
        }

        // Immediately sign in the new user (no email confirmation required)
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (signInError) {
          throw new Error(signInError.message || 'Account created but sign in failed. Please try signing in.')
        }
        onCloseAction()
        window.location.href = '/dashboard'
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        })
        if (error) {
          throw new Error(error.message || 'Invalid email or password. Please try again.')
        }
        if (!data?.session) {
          throw new Error('Sign in failed. No session created.')
        }
        onCloseAction()
        window.location.href = '/dashboard'
      }
    } catch (err: any) {
      console.error('Auth error:', err)
      setError(err.message || 'An error occurred. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSignIn = async () => {
    if (!supabase) {
      setError('Authentication is not configured. Please ensure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set in .env.local and restart the dev server.')
      return
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`
      }
    })
    if (error) setError(error.message)
  }

  const modalContent = (
    <div
      className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm overflow-y-auto"
      aria-modal="true"
      role="dialog"
      onClick={onCloseAction}
    >
      <div 
        className="min-h-full flex items-center justify-center p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <motion.div
          initial={{ scale: 0.96, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          className="relative bg-[#000000] border border-[#1A1A1A] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
        {/* Close button - top right */}
        <button
          onClick={onCloseAction}
          className="absolute top-4 right-4 z-10 w-10 h-10 flex items-center justify-center rounded-full bg-[#1A1A1A] text-gray-400 hover:text-white hover:bg-[#2A2A2A] transition-all"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>

        <div className="p-8 sm:p-10">
          {/* Header */}
          <div className="mb-8">
            <h2 className="text-3xl font-light text-white mb-2 tracking-tight">
              {isSignUp ? 'Create Account' : 'Welcome Back'}
            </h2>
            <p className="text-sm text-gray-400">
              {isSignUp ? 'Start generating synthetic data today' : 'Sign in to continue to your account'}
            </p>
          </div>

        <form onSubmit={handleAuth} className="space-y-5">
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-red-500/5 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm flex items-start gap-3"
            >
              <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{error}</span>
            </motion.div>
          )}

          <div>
            <label className="block text-sm font-medium mb-2.5 text-gray-300">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3.5 border border-[#2A2A2A] bg-[#0A0A0A] text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-white/10 focus:border-[#404040] transition-all placeholder:text-gray-600 hover:border-[#404040]"
              placeholder="you@example.com"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2.5 text-gray-300">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3.5 border border-[#2A2A2A] bg-[#0A0A0A] text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-white/10 focus:border-[#404040] transition-all placeholder:text-gray-600 hover:border-[#404040]"
              placeholder="••••••••"
              required
              minLength={6}
            />
          </div>

          <Button
            type="submit"
            className="w-full py-3.5 bg-white text-black hover:bg-gray-200 rounded-xl font-medium text-base transition-all active:scale-[0.98] min-h-[48px]"
            disabled={loading}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Processing...
              </span>
            ) : (
              isSignUp ? 'Sign Up' : 'Sign In'
            )}
          </Button>
        </form>

        <div className="mt-6">
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-[#1A1A1A]"></div>
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-3 bg-[#000000] text-gray-500 uppercase tracking-wider font-medium">
                Or continue with
              </span>
            </div>
          </div>

          <Button
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              handleGoogleSignIn()
            }}
            variant="outline"
            className="w-full mt-6 py-3.5 border-[#2A2A2A] bg-[#0A0A0A] hover:bg-[#1A1A1A] hover:border-[#404040] text-white rounded-xl transition-all min-h-[48px]"
            type="button"
          >
            <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
              <path
                fill="#EA4335"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#4285F4"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Sign in with Google
          </Button>
        </div>

        <p className="text-center mt-8 text-sm text-gray-400">
          {isSignUp ? 'Already have an account?' : "Don't have an account?"}{' '}
          <button
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setIsSignUp(!isSignUp)
              setError('')
            }}
            className="text-white hover:underline font-medium transition-colors"
            type="button"
          >
            {isSignUp ? 'Sign In' : 'Sign Up'}
          </button>
        </p>
        </div>
        </motion.div>
      </div>
    </div>
  )

  return createPortal(modalContent, document.body)
}
