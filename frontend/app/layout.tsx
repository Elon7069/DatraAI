import { AuthProvider } from '@/components/AuthProvider'
import ServiceWorkerUnregister from '@/components/ServiceWorkerUnregister'
import type { Metadata } from 'next'
import { GeistSans } from 'geist/font/sans'
import { Toaster } from 'sonner'
import './globals.css'

export const metadata: Metadata = {
  title: 'DatraAI - AI-Powered Synthetic Data Generation',
  description: 'Generate privacy-safe synthetic data in seconds with advanced AI models. Perfect for testing, analytics, and privacy compliance.',
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
  openGraph: {
    title: 'DatraAI - AI-Powered Synthetic Data Generation',
    description: 'Generate privacy-safe synthetic data in seconds with advanced AI models.',
    images: ['/logo.png'],
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={GeistSans.className}>
        <ServiceWorkerUnregister />
        <AuthProvider>
          {children}
          <Toaster richColors position="top-right" />
        </AuthProvider>
      </body>
    </html>
  )
}
