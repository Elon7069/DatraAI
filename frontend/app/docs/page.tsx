'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import { Book, Code, FileText, Rocket, Terminal, Zap, ArrowRight, ExternalLink } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'

export default function DocsPage() {
  const sections = [
    {
      title: 'Getting Started',
      icon: Rocket,
      color: 'from-syntra-blue to-blue-600',
      items: [
        { name: 'Quick Start Guide', href: '#quick-start' },
        { name: 'Installation', href: '#installation' },
        { name: 'Your First Generation', href: '#first-generation' },
        { name: 'Authentication', href: '#authentication' },
      ]
    },
    {
      title: 'API Reference',
      icon: Code,
      color: 'from-syntra-teal to-green-600',
      items: [
        { name: 'Generate Synthetic Data', href: '#api-generate' },
        { name: 'Evaluate Quality', href: '#api-evaluate' },
        { name: 'List Models', href: '#api-models' },
        { name: 'Export Data', href: '#api-export' },
      ]
    },
    {
      title: 'Models & Algorithms',
      icon: Zap,
      color: 'from-purple-500 to-pink-600',
      items: [
        { name: 'CTGAN', href: '#model-ctgan' },
        { name: 'Copula', href: '#model-copula' },
        { name: 'PAR', href: '#model-par' },
        { name: 'Custom Models', href: '#model-custom' },
      ]
    },
    {
      title: 'Guides & Tutorials',
      icon: FileText,
      color: 'from-orange-500 to-red-600',
      items: [
        { name: 'Healthcare Data', href: '#guide-healthcare' },
        { name: 'Financial Data', href: '#guide-financial' },
        { name: 'Privacy Best Practices', href: '#guide-privacy' },
        { name: 'Performance Optimization', href: '#guide-performance' },
      ]
    },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative overflow-hidden px-6 pt-32 pb-20">
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-syntra-blue/20 rounded-full blur-3xl animate-pulse-slow" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-syntra-teal/20 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '1s' }} />
        </div>

        <div className="relative max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-16"
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-syntra/10 border border-syntra-blue/30 text-sm font-medium mb-6">
              <Book className="w-4 h-4 text-syntra-blue" />
              <span className="gradient-text">Documentation</span>
            </div>
            
            <h1 className="text-5xl md:text-6xl font-bold mb-6">
              <span className="gradient-text">Datra</span> Documentation
            </h1>
            
            <p className="text-xl text-slate-400 max-w-2xl mx-auto mb-8">
              Everything you need to integrate privacy-safe synthetic data generation into your applications
            </p>

            <div className="flex items-center justify-center gap-4">
              <Link href="/dashboard">
                <button className="px-6 py-3 bg-gradient-syntra hover:bg-gradient-syntra-hover text-white rounded-xl font-medium transition-all flex items-center gap-2">
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </button>
              </Link>
              <a href="https://github.com" target="_blank" rel="noopener noreferrer">
                <button className="px-6 py-3 border border-slate-700 hover:border-syntra-blue rounded-xl font-medium transition-all flex items-center gap-2">
                  <ExternalLink className="w-4 h-4" />
                  View on GitHub
                </button>
              </a>
            </div>
          </motion.div>

          {/* Quick Links Grid */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {sections.map((section, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
                className="group"
              >
                <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 hover:border-syntra-blue transition-all hover-lift">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${section.color} flex items-center justify-center mb-4`}>
                    <section.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-lg font-bold mb-4 text-white">{section.title}</h3>
                  <ul className="space-y-2">
                    {section.items.map((item, j) => (
                      <li key={j}>
                        <a 
                          href={item.href}
                          className="text-sm text-slate-400 hover:text-syntra-blue transition-colors flex items-center gap-2 group"
                        >
                          <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                          {item.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Code Example */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="glass rounded-2xl p-8 border border-slate-800"
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                <Terminal className="w-6 h-6 text-syntra-blue" />
                Quick Start Example
              </h2>
              <button className="text-sm text-syntra-blue hover:text-syntra-teal transition-colors">
                Copy Code
              </button>
            </div>
            
            <div className="space-y-6">
              <div>
                <div className="text-sm text-slate-400 mb-2">Python SDK</div>
                <pre className="bg-slate-950 p-4 rounded-lg overflow-x-auto text-sm">
                  <code className="text-slate-300">{`from syntra import SyntheticDataGenerator

# Initialize the generator
generator = SyntheticDataGenerator(api_key="your_api_key")

# Load your data
data = generator.load_csv("customers.csv")

# Generate synthetic data
synthetic_data = generator.generate(
    data=data,
    num_rows=1000,
    model="ctgan"
)

# Export results
synthetic_data.to_csv("synthetic_customers.csv")`}</code>
                </pre>
              </div>

              <div>
                <div className="text-sm text-slate-400 mb-2">REST API</div>
                <pre className="bg-slate-950 p-4 rounded-lg overflow-x-auto text-sm">
                  <code className="text-slate-300">{`curl -X POST https://api.syntra.ai/v1/generate \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "file": "customers.csv",
    "num_rows": 1000,
    "model": "ctgan"
  }'`}</code>
                </pre>
              </div>
            </div>
          </motion.div>

          {/* Resources */}
          <div className="mt-16 grid md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800">
              <Book className="w-8 h-8 text-syntra-blue mb-4" />
              <h3 className="text-lg font-bold mb-2 text-white">Guides</h3>
              <p className="text-sm text-slate-400 mb-4">
                Step-by-step tutorials for common use cases
              </p>
              <a href="#guides" className="text-sm text-syntra-blue hover:text-syntra-teal flex items-center gap-1">
                Browse Guides
                <ArrowRight className="w-3 h-3" />
              </a>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800">
              <Code className="w-8 h-8 text-syntra-teal mb-4" />
              <h3 className="text-lg font-bold mb-2 text-white">API Reference</h3>
              <p className="text-sm text-slate-400 mb-4">
                Complete API documentation with examples
              </p>
              <a href="#api" className="text-sm text-syntra-blue hover:text-syntra-teal flex items-center gap-1">
                View API Docs
                <ArrowRight className="w-3 h-3" />
              </a>
            </div>

            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800">
              <Zap className="w-8 h-8 text-purple-500 mb-4" />
              <h3 className="text-lg font-bold mb-2 text-white">Examples</h3>
              <p className="text-sm text-slate-400 mb-4">
                Ready-to-use code examples and templates
              </p>
              <a href="#examples" className="text-sm text-syntra-blue hover:text-syntra-teal flex items-center gap-1">
                View Examples
                <ArrowRight className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* CTA */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="mt-16 p-8 rounded-2xl bg-gradient-to-r from-syntra-blue/20 to-syntra-teal/20 border border-syntra-blue/30 text-center"
          >
            <h2 className="text-2xl font-bold mb-4 text-white">
              Need Help?
            </h2>
            <p className="text-slate-400 mb-6 max-w-2xl mx-auto">
              Our support team is here to help you get the most out of Datra. Reach out anytime!
            </p>
            <div className="flex items-center justify-center gap-4">
              <button className="px-6 py-3 bg-gradient-syntra hover:bg-gradient-syntra-hover text-white rounded-xl font-medium transition-all">
                Contact Support
              </button>
              <a href="https://discord.gg/syntra" target="_blank" rel="noopener noreferrer">
                <button className="px-6 py-3 border border-slate-700 hover:border-syntra-blue rounded-xl font-medium transition-all">
                  Join Discord
                </button>
              </a>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
