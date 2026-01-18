import { AuthProvider } from '@/components/AuthProvider'
import ServiceWorkerUnregister from '@/components/ServiceWorkerUnregister'
import type { Metadata } from 'next'
import { GeistSans } from 'geist/font/sans'
import { Toaster } from 'sonner'
import './globals.css'

export const metadata: Metadata = {
  title: 'DatraAI - Train Robots Faster with Simulation-First Data',
  description: 'Generate scalable, realistic simulation data to train, test, and validate robots without costly real-world collection. Reduce experiments by 10x. Book a demo.',
  icons: {
    icon: '/logo.png',
    shortcut: '/logo.png',
    apple: '/logo.png',
  },
  openGraph: {
    title: 'DatraAI - Train Robots Faster with Simulation-First Data',
    description: 'Generate scalable, realistic simulation data to train, test, and validate robots without costly real-world collection.',
    images: ['/logo.png'],
    siteName: 'DatraAI',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'DatraAI - Simulation-First Robotics Data',
    description: 'Train robots faster with simulation-first data. Reduce real-world experiments by 10x.',
  },
  metadataBase: new URL('https://www.datraai.com'),
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/logo.png" type="image/png" sizes="any" />
        <link rel="apple-touch-icon" href="/logo.png" />
      </head>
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
