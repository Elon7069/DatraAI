'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/components/AuthProvider'
import AuthModal from '@/components/AuthModal'

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { user } = useAuth()
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')
  const router = useRouter()
  const pathname = usePathname()
  const showBackButton = pathname !== '/' && !pathname.startsWith('/dashboard')

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const navLinks = [
    { href: '#features', label: 'Features' },
    { href: '#pricing', label: 'Pricing' },
    { href: '/dashboard/docs', label: 'Docs' },
    { href: '#faq', label: 'FAQ' },
  ]

  return (
    <motion.nav
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 border-b border-[#1A1A1A] ${
        isScrolled
          ? 'bg-black/80 backdrop-blur-xl'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-18">
          {/* Left: Logo with optional back button */}
          <div className="flex items-center gap-2 z-50">
            {showBackButton && (
              <button
                onClick={() => router.back()}
                className="p-2 rounded-lg text-[#A1A1A1] hover:text-white hover:bg-[#1A1A1A] transition-colors"
                title="Go back"
              >
                <ArrowLeft className="w-5 h-5" strokeWidth={1.5} />
              </button>
            )}
            <Link href="/" className="flex items-center group">
              <span className="text-2xl sm:text-2xl font-normal text-white tracking-tight hover:opacity-80 transition-opacity">
                datra
              </span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-[#999999] hover:text-white transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Right Side Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {user ? (
              <Link href="/dashboard">
                <Button variant="primary" size="yc-sm" className="text-xs sm:text-sm px-3 sm:px-4">
                  Dashboard
                </Button>
              </Link>
            ) : (
              <>
                <Button 
                  variant="yc-ghost" 
                  size="yc-sm" 
                  className="hidden sm:inline-flex text-xs sm:text-sm"
                  onClick={() => { setAuthMode('signin'); setAuthOpen(true) }}
                >
                  Login
                </Button>
                <Button 
                  variant="primary"
                  size="yc-sm" 
                  className="text-xs sm:text-sm px-3 sm:px-4"
                  onClick={() => { setAuthMode('signup'); setAuthOpen(true) }}
                >
                  Sign Up
                </Button>
              </>
            )}

            {/* Mobile Menu Button - Hidden when user is logged in */}
            {!user && (
              <button
                className="md:hidden p-1.5 sm:p-2 text-[#999999] hover:text-white transition-colors"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label="Toggle menu"
              >
                {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-[#1A1A1A] bg-black/95 backdrop-blur-lg"
          >
            <div className="px-4 sm:px-6 py-4 sm:py-6 space-y-3 sm:space-y-4">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block text-sm font-medium text-[#999999] hover:text-white transition-colors py-1"
                >
                  {link.label}
                </Link>
              ))}
              {!user && (
                <div className="pt-3 sm:pt-4 space-y-2 sm:space-y-3 border-t border-[#1A1A1A]">
                  <Button 
                    variant="yc-ghost" 
                    size="yc-sm" 
                    className="w-full text-xs sm:text-sm"
                    onClick={() => { setAuthMode('signin'); setAuthOpen(true); setIsMobileMenuOpen(false) }}
                  >
                    Login
                  </Button>
                  <Button 
                    variant="primary"
                    size="yc-sm" 
                    className="w-full text-xs sm:text-sm"
                    onClick={() => { setAuthMode('signup'); setAuthOpen(true); setIsMobileMenuOpen(false) }}
                  >
                    Sign Up
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Auth Modal */}
      <AuthModal isOpen={authOpen} onCloseAction={() => setAuthOpen(false)} mode={authMode} />
    </motion.nav>
  )
}


