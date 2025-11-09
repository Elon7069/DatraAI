import { AuthProvider } from '@/components/AuthProvider'
import BackendStatus from '@/components/BackendStatus'
import ServiceWorkerUnregister from '@/components/ServiceWorkerUnregister'
import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { Toaster } from 'sonner'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Datra - AI-Powered Synthetic Data Generation',
  description: 'Generate privacy-safe synthetic data in seconds with advanced AI models. Perfect for testing, analytics, and privacy compliance.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={inter.className}>
        <ServiceWorkerUnregister />
        <AuthProvider>
          {children}
          <Toaster richColors position="top-right" />
          <BackendStatus />
        </AuthProvider>
      </body>
    </html>
  )
}
