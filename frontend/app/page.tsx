'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import { useState } from 'react'
import { 
  Sparkles, 
  Upload, 
  Database, 
  Download, 
  Shield, 
  Zap, 
  TrendingUp,
  FileType,
  Check,
  ChevronDown,
  ArrowRight,
  Brain,
  Lock,
  Users,
  BarChart3,
  Code,
  Play
} from 'lucide-react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import { Button } from '@/components/ui/button'

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null)

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative overflow-hidden px-6 pt-32 pb-20 lg:pt-40 lg:pb-32">
        {/* Animated Background */}
        <div className="absolute inset-0">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-syntra-blue/20 rounded-full blur-3xl animate-pulse-slow" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-syntra-teal/20 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '1s' }} />
        </div>
        
        <div className="relative max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left Column - Text */}
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-syntra/10 border border-syntra-blue/30 text-sm font-medium mb-6"
              >
                <Sparkles className="w-4 h-4 text-syntra-blue" />
                <span className="gradient-text">AI-Powered Synthetic Data Platform</span>
              </motion.div>

              <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold mb-6 leading-tight">
                Generate Privacy-Safe
                <br />
                <span className="gradient-text">Synthetic Data</span>
                <br />
                in Seconds
              </h1>

              <p className="text-xl text-slate-400 mb-10 max-w-xl">
                Upload your dataset and get high-quality synthetic data instantly. Perfect for testing, analytics, and privacy compliance.
              </p>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <Link href="/dashboard">
                  <Button size="lg" className="bg-gradient-syntra hover:bg-gradient-syntra-hover rounded-xl px-8 text-lg glow-syntra group">
                    <Zap className="w-5 h-5 mr-2 group-hover:animate-bounce" />
                    Generate Now
                  </Button>
                </Link>
                <Link href="#demo">
                  <Button size="lg" variant="outline" className="rounded-xl px-8 text-lg border-slate-700 hover:border-syntra-blue">
                    <Play className="w-5 h-5 mr-2" />
                    See Demo
                  </Button>
                </Link>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-6 mt-12 pt-12 border-t border-slate-800">
                {[
                  { value: '10M+', label: 'Rows Generated' },
                  { value: '99.9%', label: 'Accuracy' },
                  { value: '< 1min', label: 'Avg Time' },
                ].map((stat, i) => (
                  <div key={i}>
                    <div className="text-3xl font-bold gradient-text">{stat.value}</div>
                    <div className="text-sm text-slate-500 mt-1">{stat.label}</div>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right Column - Visual */}
            <motion.div
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="relative"
            >
              <div className="relative glass rounded-2xl p-8 border border-slate-800">
                <div className="absolute -top-4 -right-4 w-24 h-24 bg-syntra-blue/30 rounded-full blur-2xl" />
                <div className="absolute -bottom-4 -left-4 w-24 h-24 bg-syntra-teal/30 rounded-full blur-2xl" />
                
                <div className="relative space-y-4">
                  {/* Mock Dashboard Preview */}
                  <div className="bg-slate-900 rounded-lg p-4 border border-slate-700">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-3 h-3 rounded-full bg-red-500" />
                      <div className="w-3 h-3 rounded-full bg-yellow-500" />
                      <div className="w-3 h-3 rounded-full bg-green-500" />
                    </div>
                    <div className="space-y-2">
                      <div className="h-2 bg-gradient-syntra rounded w-3/4 animate-pulse" />
                      <div className="h-2 bg-slate-700 rounded w-full" />
                      <div className="h-2 bg-slate-700 rounded w-5/6" />
                      <div className="h-16 bg-slate-800 rounded mt-4 flex items-center justify-center">
                        <Brain className="w-8 h-8 text-syntra-blue animate-pulse" />
                      </div>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-slate-900 rounded-lg p-4 border border-slate-700">
                      <Upload className="w-6 h-6 text-syntra-blue mb-2" />
                      <div className="text-xs text-slate-500">Upload CSV</div>
                    </div>
                    <div className="bg-slate-900 rounded-lg p-4 border border-slate-700">
                      <Download className="w-6 h-6 text-syntra-teal mb-2" />
                      <div className="text-xs text-slate-500">Download Data</div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="features" className="py-20 px-6 relative">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              How It <span className="gradient-text">Works</span>
            </h2>
            <p className="text-xl text-slate-400 max-w-2xl mx-auto">
              Three simple steps to generate privacy-safe synthetic data
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: Upload,
                title: 'Upload Your Dataset',
                description: 'Upload your CSV file or connect to your database. We support all major data formats and sources.',
                color: 'from-syntra-blue to-purple-500',
                step: '01'
              },
              {
                icon: Brain,
                title: 'AI Generates Data',
                description: 'Our advanced SDV models (CTGAN, Copula, PAR) learn patterns and generate statistically accurate synthetic data.',
                color: 'from-syntra-blue to-syntra-teal',
                step: '02'
              },
              {
                icon: Download,
                title: 'Download & Use',
                description: 'Download as CSV, JSON or integrate via API. Use synthetic data safely in production environments.',
                color: 'from-syntra-teal to-green-500',
                step: '03'
              }
            ].map((step, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.2 }}
                className="relative group"
              >
                <div className="relative p-8 rounded-2xl bg-slate-900 border border-slate-800 hover:border-syntra-blue hover-lift h-full">
                  <div className="absolute top-4 right-4 text-6xl font-bold text-slate-800">
                    {step.step}
                  </div>
                  <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${step.color} flex items-center justify-center mb-6 relative z-10`}>
                    <step.icon className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="text-2xl font-bold mb-4 text-white">{step.title}</h3>
                  <p className="text-slate-400">{step.description}</p>
                </div>
                {i < 2 && (
                  <div className="hidden md:block absolute top-1/2 -right-4 w-8 h-0.5 bg-gradient-syntra" />
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20 px-6 bg-slate-900/50">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              Why Choose <span className="gradient-text">Datra</span>
            </h2>
            <p className="text-xl text-slate-400 max-w-2xl mx-auto">
              Enterprise-grade synthetic data generation with privacy at its core
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                icon: Shield,
                title: 'Preserve Data Privacy',
                description: 'GDPR, HIPAA, and CCPA compliant. Your sensitive data never leaves your control.',
                gradient: 'from-syntra-blue to-blue-600'
              },
              {
                icon: TrendingUp,
                title: 'Train Better Models',
                description: 'Generate unlimited training data. No more data scarcity or imbalanced datasets.',
                gradient: 'from-syntra-teal to-green-500'
              },
              {
                icon: FileType,
                title: 'Any Format, Any Scale',
                description: 'CSV, JSON, Parquet. From 100 rows to millions. We handle it all.',
                gradient: 'from-purple-500 to-pink-500'
              },
              {
                icon: BarChart3,
                title: 'Evaluate with AI',
                description: 'Built-in quality metrics. Ensure statistical accuracy and privacy guarantees.',
                gradient: 'from-orange-500 to-red-500'
              },
            ].map((benefit, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="group"
              >
                <div className="relative p-6 rounded-2xl bg-slate-900 border border-slate-800 hover:border-syntra-blue hover-lift h-full">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${benefit.gradient} flex items-center justify-center mb-4`}>
                    <benefit.icon className="w-6 h-6 text-white" />
                  </div>
                  <h3 className="text-xl font-bold mb-2 text-white">{benefit.title}</h3>
                  <p className="text-sm text-slate-400">{benefit.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 px-6">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              Simple, <span className="gradient-text">Transparent</span> Pricing
            </h2>
            <p className="text-xl text-slate-400 max-w-2xl mx-auto">
              Choose the plan that fits your needs. No hidden fees.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {[
              {
                name: 'Starter',
                price: '$0',
                period: '/month',
                description: 'Perfect for trying out Datra',
                features: [
                  '1,000 rows/month',
                  '5 datasets',
                  'Basic models (Copula)',
                  'CSV export',
                  'Email support'
                ],
                cta: 'Start Free',
                popular: false,
                href: '/dashboard'
              },
              {
                name: 'Pro',
                price: '$49',
                period: '/month',
                description: 'For growing teams and projects',
                features: [
                  '100,000 rows/month',
                  'Unlimited datasets',
                  'All models (CTGAN, PAR)',
                  'API access',
                  'Priority support',
                  'Advanced analytics'
                ],
                cta: 'Start Pro',
                popular: true,
                href: '/dashboard'
              },
              {
                name: 'Enterprise',
                price: 'Custom',
                period: '',
                description: 'For large-scale deployments',
                features: [
                  'Unlimited rows',
                  'On-premise deployment',
                  'Custom models',
                  'Dedicated support',
                  'SLA guarantee',
                  'Team training'
                ],
                cta: 'Contact Sales',
                popular: false,
                href: '#'
              }
            ].map((plan, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className={`relative ${plan.popular ? 'md:-mt-4 md:mb-0' : ''}`}
              >
                <div className={`relative p-8 rounded-2xl border h-full flex flex-col ${
                  plan.popular
                    ? 'bg-gradient-to-b from-syntra-blue/10 to-syntra-teal/10 border-syntra-blue shadow-2xl glow-syntra'
                    : 'bg-slate-900 border-slate-800'
                }`}>
                  {plan.popular && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-syntra text-white text-sm font-bold">
                      Most Popular
                    </div>
                  )}

                  <div className="mb-6">
                    <h3 className="text-2xl font-bold mb-2 text-white">{plan.name}</h3>
                    <p className="text-sm text-slate-400 mb-4">{plan.description}</p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-5xl font-bold gradient-text">{plan.price}</span>
                      <span className="text-slate-500">{plan.period}</span>
                    </div>
                  </div>

                  <ul className="space-y-4 mb-8 flex-grow">
                    {plan.features.map((feature, j) => (
                      <li key={j} className="flex items-start gap-3">
                        <Check className="w-5 h-5 text-syntra-teal flex-shrink-0 mt-0.5" />
                        <span className="text-sm text-slate-300">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Link href={plan.href} className="block">
                    <Button 
                      className={`w-full rounded-xl ${
                        plan.popular
                          ? 'bg-gradient-syntra hover:bg-gradient-syntra-hover text-white'
                          : 'bg-slate-800 hover:bg-slate-700 text-white'
                      }`}
                      size="lg"
                    >
                      {plan.cta}
                      <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section className="py-20 px-6 bg-slate-900/50">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              Trusted by <span className="gradient-text">Data Teams</span>
            </h2>
            <p className="text-xl text-slate-400">
              See what our customers have to say
            </p>
          </motion.div>

              <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                quote: "Datra has completely transformed how we handle sensitive patient data. The synthetic data is indistinguishable from real data while maintaining perfect privacy.",
                author: "Dr. Sarah Chen",
                role: "Chief Data Officer",
                company: "HealthTech Corp",
                avatar: "SC"
              },
              {
                quote: "We reduced our model training time by 70% using Datra's synthetic data. The quality metrics are incredible, and the API integration was seamless.",
                author: "Michael Rodriguez",
                role: "ML Engineer",
                company: "FinanceAI",
                avatar: "MR"
              },
              {
                quote: "Being GDPR compliant was a nightmare until we found Datra. Now we can share data with partners without any legal concerns. Game changer!",
                author: "Emma Thompson",
                role: "VP of Engineering",
                company: "RetailMax",
                avatar: "ET"
              },
            ].map((testimonial, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.15 }}
              >
                <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 hover:border-syntra-blue hover-lift h-full">
                  <div className="mb-4">
                    <Sparkles className="w-8 h-8 text-syntra-blue" />
                  </div>
                  <p className="text-slate-300 mb-6 italic">"{testimonial.quote}"</p>
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-gradient-syntra flex items-center justify-center text-white font-bold">
                      {testimonial.avatar}
                    </div>
                    <div>
                      <div className="font-semibold text-white">{testimonial.author}</div>
                      <div className="text-sm text-slate-400">{testimonial.role}</div>
                      <div className="text-sm text-slate-500">{testimonial.company}</div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="py-20 px-6">
        <div className="max-w-3xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              Frequently Asked <span className="gradient-text">Questions</span>
            </h2>
            <p className="text-xl text-slate-400">
              Everything you need to know about Datra
            </p>
          </motion.div>

          <div className="space-y-4">
            {[
              {
                question: "Is my data secure and private?",
                answer: "Absolutely. Your original data is processed securely and never stored. We use state-of-the-art encryption and comply with GDPR, HIPAA, and CCPA. The synthetic data generated contains no personally identifiable information."
              },
              {
                question: "Can I use Datra for healthcare data?",
                answer: "Yes! Datra is HIPAA compliant and perfect for generating synthetic patient data. Many healthcare organizations use Datra to create test datasets for development and training without exposing real patient information."
              },
              {
                question: "What generation models do you support?",
                answer: "We support multiple advanced models including CTGAN, Copula, PAR, and custom models. Each model is optimized for different data types and use cases. Our Pro plan includes access to all models."
              },
              {
                question: "How accurate is the synthetic data?",
                answer: "Our synthetic data maintains statistical properties and correlations of your original data with 99%+ accuracy. We provide detailed quality metrics and validation reports with every generation."
              },
              {
                question: "Can I integrate Datra into my workflow?",
                answer: "Yes! We provide a comprehensive REST API, Python SDK, and webhook support. You can automate synthetic data generation as part of your CI/CD pipeline or data workflows."
              },
              {
                question: "What data formats are supported?",
                answer: "We support CSV, JSON, Parquet, Excel, and direct database connections (PostgreSQL, MySQL, MongoDB). You can export synthetic data in any of these formats."
              },
            ].map((faq, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full p-6 rounded-xl bg-slate-900 border border-slate-800 hover:border-syntra-blue text-left transition-all"
                >
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="text-lg font-semibold text-white">{faq.question}</h3>
                    <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform flex-shrink-0 ${openFaq === i ? 'rotate-180' : ''}`} />
                  </div>
                  <motion.div
                    initial={false}
                    animate={{ height: openFaq === i ? 'auto' : 0, opacity: openFaq === i ? 1 : 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <p className="text-slate-400 mt-4">{faq.answer}</p>
                  </motion.div>
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-20 px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-syntra-blue/20 to-syntra-teal/20" />
        <div className="absolute inset-0">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-syntra-blue/30 rounded-full blur-3xl" />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="relative max-w-4xl mx-auto text-center"
        >
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6">
            Start Generating Your
            <br />
            <span className="gradient-text">Synthetic Data</span> Today
          </h2>
            <p className="text-xl text-slate-400 mb-10 max-w-2xl mx-auto">
            Join thousands of data teams using Datra to build better products with privacy-safe data.
          </p>
          <Link href="/dashboard">
            <Button size="lg" className="bg-gradient-syntra hover:bg-gradient-syntra-hover rounded-xl px-12 text-lg glow-syntra">
              Get Started for Free
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </Link>
          <p className="text-sm text-slate-500 mt-4">
            No credit card required · 1,000 free rows/month
          </p>
        </motion.div>
      </section>

      <Footer />
    </div>
  )
}
