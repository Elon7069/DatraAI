'use client'

import {
  ShieldCheck,
  BarChart3,
  Scale,
  Database,
  Cpu,
  Users,
} from 'lucide-react'
import { HoverCard } from './HoverCard'

const features = [
  {
    icon: ShieldCheck,
    title: 'Privacy-First Generation',
    description:
      'Differential privacy (ε-DP) guarantees no individual can be identified. SOC 2 Type II certified with audit logs for compliance teams.',
  },
  {
    icon: BarChart3,
    title: 'Statistical Validation',
    description:
      'Automated drift detection using KS test and TVD metrics. Distribution matching with confidence intervals. Side-by-side comparison reports.',
  },
  {
    icon: Scale,
    title: 'Bias Detection & Mitigation',
    description:
      'Fairness metrics across sensitive attributes (gender, race, age). Detect and mitigate algorithmic bias with explainable AI techniques.',
  },
  {
    icon: Database,
    title: 'Enterprise Scale',
    description:
      'Generate millions of rows via API or CLI. 99.9% uptime SLA with dedicated support. Multi-region deployment for low latency.',
  },
  {
    icon: Cpu,
    title: 'Advanced Models',
    description:
      'State-of-the-art generative models: CTGAN for tabular, StyleGAN for images, Transformer-based for sequences. Custom model training available.',
  },
  {
    icon: Users,
    title: 'Team Collaboration',
    description:
      'Multi-user workspaces with role-based access control. Shared datasets, version control, and audit trails. SSO/SAML integration.',
  },
]

export default function Features() {
  return (
    <section className="bg-black py-12 sm:py-16 md:py-20 lg:py-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8 sm:mb-12 lg:mb-16">
          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white mb-3 sm:mb-4">
            Enterprise-Grade Features
          </h2>
          <p className="text-base sm:text-lg lg:text-xl text-gray-400 px-4">
            Built for security, accuracy, and scale
          </p>
        </div>

        {/* Cards Grid with Hover Effect */}
        <HoverCard items={features} />
      </div>
    </section>
  )
}
