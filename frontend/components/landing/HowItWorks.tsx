'use client'

import {
  Upload,
  Cpu,
  Sparkles,
  ShieldCheck,
  Lock,
  Code,
} from 'lucide-react'
import { HoverCard } from './HoverCard'

const steps = [
  {
    icon: Upload,
    title: 'Upload Your Data',
    description:
      'Upload CSV, Excel, JSON, or connect directly to PostgreSQL, MySQL, MongoDB. Support for all major data formats and sources.',
  },
  {
    icon: Cpu,
    title: 'AI Learns Patterns',
    description:
      "Advanced SDV models (CTGAN, Copula, PAR, TVAE) analyze your data's statistical properties and correlations to understand underlying patterns.",
  },
  {
    icon: Sparkles,
    title: 'Generate Synthetic Data',
    description:
      'Create statistically accurate synthetic data that preserves relationships, distributions, and correlations from your original dataset.',
  },
  {
    icon: ShieldCheck,
    title: 'Automated Validation',
    description:
      'Built-in drift detection (KS, TVD) and bias checks ensure quality. Compare distributions and validate privacy guarantees automatically.',
  },
  {
    icon: Lock,
    title: 'Privacy Compliance',
    description:
      'Differential privacy guarantees with configurable epsilon. GDPR, HIPAA, and SOC 2 Type II certified. No personal data leaves your infrastructure.',
  },
  {
    icon: Code,
    title: 'API Integration',
    description:
      'REST API and Python SDK for seamless integration. Batch generation, webhook callbacks, and real-time status updates via WebSocket.',
  },
]

export default function HowItWorks() {
  return (
    <section className="bg-black py-12 sm:py-16 md:py-20 lg:py-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8 sm:mb-12 lg:mb-16">
          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-3 sm:mb-4">How It Works</h2>
          <p className="text-base sm:text-lg lg:text-xl text-gray-400 px-4">
            Six simple steps to generate privacy-safe synthetic data
          </p>
        </div>

        {/* Cards Grid with Hover Effect */}
        <HoverCard items={steps} />
      </div>
    </section>
  )
}
