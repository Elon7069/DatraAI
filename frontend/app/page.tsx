'use client'

import { motion } from 'framer-motion'
import { ArrowRight, Mail } from 'lucide-react'

// Navbar Component
function Navbar() {
  return (
    <motion.nav
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed top-6 left-6 z-50"
    >
      <span className="text-xl font-medium text-white">DatraAI</span>
    </motion.nav>
  )
}

export default function LandingPage() {
  return (
    <div className="bg-black min-h-screen text-white overflow-hidden">
      <Navbar />

      {/* Hero Section with 3D Robot */}
      <section className="relative min-h-screen flex items-center justify-center">
        {/* 3D Robot Background */}
        <div className="absolute inset-0 w-full h-full z-0">
          <iframe
            src="https://my.spline.design/nexbotrobotcharacterconcept-QCdA6KvtsbRO7TRQiYjVpub9/"
            frameBorder="0"
            width="100%"
            height="120%"
            style={{ border: 'none', marginTop: '-5%' }}
            title="3D Robot"
            loading="eager"
          />
          {/* Cover Spline watermark */}
          <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-black to-transparent z-10" />
        </div>

        {/* Dark overlay for text readability */}
        <div className="absolute inset-0 bg-black/40 z-[1] pointer-events-none" />

        {/* Hero Content */}
        <div className="relative z-10 text-center max-w-5xl mx-auto px-6 pointer-events-none">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            <h1 className="text-5xl md:text-7xl lg:text-8xl font-normal tracking-tight mb-4">
              Train robots faster with
            </h1>
            <h1 className="text-5xl md:text-7xl lg:text-8xl font-normal tracking-tight mb-8">
              simulation-first data
            </h1>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="text-lg md:text-xl text-gray-400 mb-12 max-w-2xl mx-auto"
          >
            Reduce real-world robot experiments using realistic simulation.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.6 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 pointer-events-auto"
          >
            <a
              href="https://cal.com/datraai/30min"
              target="_blank"
              rel="noopener noreferrer"
              className="px-8 py-4 rounded-full border border-white/30 bg-transparent text-white font-medium text-base hover:bg-white/10 transition-all duration-300 flex items-center gap-2"
            >
              Book a Demo <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="mailto:ps9935542@gmail.com"
              className="px-8 py-4 rounded-full border border-white/30 bg-transparent text-white font-medium text-base hover:bg-white/10 transition-all duration-300 flex items-center gap-2"
            >
              Request Data <Mail className="w-4 h-4" />
            </a>
          </motion.div>
        </div>
      </section>
    </div>
  )
}
