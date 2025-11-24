'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import { Button as YCButton } from '@/components/yc/Button'
import { useAuth } from '@/components/AuthProvider'
import AuthModal from '@/components/AuthModal'

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const { user } = useAuth()
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin')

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
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? 'bg-black/80 backdrop-blur-xl border-b border-[#1A1A1A]'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center group">
            <span className="text-2xl font-normal text-white tracking-tight hover:opacity-80 transition-opacity">
              datra
            </span>
          </Link>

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
          <div className="flex items-center gap-3">
            {user ? (
              <Link href="/dashboard">
                <YCButton variant="primary" size="sm">
                  Dashboard
                </YCButton>
              </Link>
            ) : (
              <>
                <YCButton 
                  variant="ghost" 
                  size="sm" 
                  className="hidden sm:inline-flex"
                  onClick={() => { setAuthMode('signin'); setAuthOpen(true) }}
                >
                  Login
                </YCButton>
                <YCButton 
                  variant="primary"
                  size="sm" 
                  onClick={() => { setAuthMode('signup'); setAuthOpen(true) }}
                >
                  Sign Up
                </YCButton>
              </>
            )}

            {/* Mobile Menu Button */}
            <button
              className="md:hidden p-2 text-[#999999] hover:text-white"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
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
            <div className="px-6 py-6 space-y-4">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="block text-sm font-medium text-[#999999] hover:text-white transition-colors"
                >
                  {link.label}
                </Link>
              ))}
              {!user && (
                <div className="pt-4 space-y-3 border-t border-[#1A1A1A]">
                  <YCButton 
                    variant="ghost" 
                    size="sm" 
                    className="w-full"
                    onClick={() => { setAuthMode('signin'); setAuthOpen(true); setIsMobileMenuOpen(false) }}
                  >
                    Login
                  </YCButton>
                  <YCButton 
                    variant="primary"
                    size="sm" 
                    className="w-full"
                    onClick={() => { setAuthMode('signup'); setAuthOpen(true); setIsMobileMenuOpen(false) }}
                  >
                    Sign Up
                  </YCButton>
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


