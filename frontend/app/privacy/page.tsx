'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import { Shield, ArrowLeft } from 'lucide-react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'

export default function PrivacyPage() {
  const sections = [
    {
      title: "1. Information We Collect",
      content: "We collect information you provide directly to us, such as when you create an account, use our services, or communicate with us. This includes your email address, payment information, and any data you upload for synthetic data generation."
    },
    {
      title: "2. How We Use Your Information",
      content: "We use the information we collect to provide, maintain, and improve our services, process transactions, send you technical notices and support messages, and respond to your comments and questions."
    },
    {
      title: "3. Data Processing and Storage",
      content: "Your original data is processed securely and is never permanently stored on our servers. We use industry-standard encryption and security measures to protect your information. Synthetic data generated does not contain personally identifiable information."
    },
    {
      title: "4. Data Sharing and Disclosure",
      content: "We do not sell, trade, or rent your personal information to third parties. We may share your information with service providers who assist us in operating our platform, conducting our business, or serving our users."
    },
    {
      title: "5. GDPR Compliance",
      content: "For users in the European Economic Area (EEA), we comply with the General Data Protection Regulation (GDPR). You have the right to access, correct, delete, or export your personal data."
    },
    {
      title: "6. HIPAA Compliance",
      content: "For healthcare-related data, we maintain HIPAA compliance. Our synthetic data generation process ensures that no protected health information (PHI) is retained or exposed."
    },
    {
      title: "7. Cookies and Tracking",
      content: "We use cookies and similar tracking technologies to track activity on our service and hold certain information. You can instruct your browser to refuse all cookies or to indicate when a cookie is being sent."
    },
    {
      title: "8. Data Retention",
      content: "We retain your personal information only for as long as necessary to fulfill the purposes outlined in this privacy policy, unless a longer retention period is required by law."
    },
    {
      title: "9. Security Measures",
      content: "We implement appropriate technical and organizational measures to maintain the security of your personal information, including encryption, access controls, and regular security audits."
    },
    {
      title: "10. Your Rights",
      content: "You have the right to access, update, or delete your personal information at any time. You may also object to processing, request data portability, and withdraw consent where applicable."
    },
    {
      title: "11. Children's Privacy",
      content: "Our service is not directed to individuals under the age of 18. We do not knowingly collect personal information from children under 18."
    },
    {
      title: "12. Changes to This Policy",
      content: "We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the 'Last Updated' date."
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
                <Shield className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-4xl font-bold gradient-text">Privacy Policy</h1>
                <p className="text-slate-400">Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
            </div>

            <div className="prose prose-invert max-w-none">
              <p className="text-lg text-slate-300 mb-8">
                At Datra, we take your privacy seriously. This Privacy Policy describes how we collect, use, and protect your personal information when you use our synthetic data generation platform.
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
                <h2 className="text-xl font-bold text-white mb-3">Contact Us</h2>
                <p className="text-slate-400 mb-4">
                  If you have any questions about this Privacy Policy, please contact us:
                </p>
                <ul className="space-y-2 text-slate-400">
                  <li>Email: <a href="mailto:privacy@syntra.ai" className="text-syntra-blue hover:text-syntra-teal">privacy@syntra.ai</a></li>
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
