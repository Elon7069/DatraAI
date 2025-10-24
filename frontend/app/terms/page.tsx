'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import { FileText, ArrowLeft } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'

export default function TermsPage() {
  const sections = [
    {
      title: "1. Acceptance of Terms",
      content: "By accessing and using Datra's services, you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service."
    },
    {
      title: "2. Description of Service",
      content: "Datra provides an AI-powered synthetic data generation platform that allows users to create privacy-safe, statistically accurate synthetic datasets. The service includes web-based tools, APIs, and related documentation."
    },
    {
      title: "3. User Accounts",
      content: "You must create an account to use certain features of our service. You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account."
    },
    {
      title: "4. Acceptable Use",
      content: "You agree not to use the service for any unlawful purpose, to transmit any harmful code, to interfere with the service's operation, or to violate any applicable laws or regulations."
    },
    {
      title: "5. Data Ownership and License",
      content: "You retain all rights to your original data. By uploading data to Datra, you grant us a limited license to process and generate synthetic data. The synthetic data generated is owned by you."
    },
    {
      title: "6. Privacy and Data Protection",
      content: "Our use of your data is governed by our Privacy Policy. We are committed to protecting your data and complying with GDPR, HIPAA, and other applicable data protection regulations."
    },
    {
      title: "7. Payment Terms",
      content: "Certain features of our service require payment. You agree to provide accurate billing information and authorize us to charge your payment method for the services you select."
    },
    {
      title: "8. Free Trial and Refunds",
      content: "We may offer free trials for certain services. If you are not satisfied with our paid services, you may request a refund within 14 days of purchase, subject to our refund policy."
    },
    {
      title: "9. Intellectual Property",
      content: "The service, including its original content, features, and functionality, is owned by Datra and is protected by international copyright, trademark, and other intellectual property laws."
    },
    {
      title: "10. API Usage",
      content: "API access is subject to rate limits and usage quotas based on your subscription plan. You must not abuse or circumvent these limitations."
    },
    {
      title: "11. Service Availability",
      content: "We strive to maintain 99.9% uptime but do not guarantee uninterrupted access to the service. We may perform maintenance, updates, or modifications that temporarily affect service availability."
    },
    {
      title: "12. Limitation of Liability",
      content: "To the maximum extent permitted by law, Datra shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from your use of or inability to use the service."
    },
    {
      title: "13. Indemnification",
      content: "You agree to indemnify and hold Datra harmless from any claims, damages, losses, liabilities, and expenses arising from your use of the service or violation of these terms."
    },
    {
      title: "14. Termination",
      content: "We may terminate or suspend your account and access to the service immediately, without prior notice, for conduct that we believe violates these Terms of Service or is harmful to other users, us, or third parties."
    },
    {
      title: "15. Modifications to Service",
      content: "We reserve the right to modify or discontinue the service at any time, with or without notice. We shall not be liable to you or any third party for any modification, suspension, or discontinuance of the service."
    },
    {
      title: "16. Governing Law",
      content: "These Terms shall be governed by and construed in accordance with the laws of the State of California, United States, without regard to its conflict of law provisions."
    },
    {
      title: "17. Dispute Resolution",
      content: "Any disputes arising from these terms or your use of the service shall be resolved through binding arbitration in accordance with the rules of the American Arbitration Association."
    },
    {
      title: "18. Changes to Terms",
      content: "We reserve the right to modify these terms at any time. We will notify users of any material changes via email or through the service. Continued use of the service after such changes constitutes acceptance of the new terms."
    },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
      <Navbar />
      
      <section className="relative px-6 pt-32 pb-20">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-syntra-blue mb-8 transition-colors">
              <ArrowLeft className="w-4 h-4" />
              Back to Home
            </Link>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-xl bg-gradient-syntra flex items-center justify-center">
                <FileText className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-4xl font-bold gradient-text">Terms of Service</h1>
                <p className="text-slate-400">Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
            </div>

            <div className="prose prose-invert max-w-none">
              <p className="text-lg text-slate-300 mb-8">
                Please read these Terms of Service carefully before using the Datra platform. By accessing or using our service, you agree to be bound by these terms.
              </p>

              <div className="space-y-8">
                {sections.map((section, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: index * 0.05 }}
                    className="p-6 rounded-xl bg-slate-900 border border-slate-800"
                  >
                    <h2 className="text-xl font-bold text-white mb-3">{section.title}</h2>
                    <p className="text-slate-400 leading-relaxed">{section.content}</p>
                  </motion.div>
                ))}
              </div>

              <div className="mt-12 p-6 rounded-xl bg-gradient-to-br from-syntra-blue/10 to-syntra-teal/10 border border-syntra-blue/30">
                <h2 className="text-xl font-bold text-white mb-3">Questions About Terms?</h2>
                <p className="text-slate-400 mb-4">
                  If you have any questions about these Terms of Service, please contact us:
                </p>
                <ul className="space-y-2 text-slate-400">
                  <li>Email: <a href="mailto:legal@syntra.ai" className="text-syntra-blue hover:text-syntra-teal">legal@syntra.ai</a></li>
                  <li>Address: Datra Inc., 123 AI Street, San Francisco, CA 94102</li>
                </ul>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
