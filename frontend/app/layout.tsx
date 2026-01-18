import { AuthProvider } from '@/components/AuthProvider'
import ServiceWorkerUnregister from '@/components/ServiceWorkerUnregister'
import type { Metadata } from 'next'
import { GeistSans } from 'geist/font/sans'
import { Toaster } from 'sonner'
import './globals.css'

export const metadata: Metadata = {
  title: 'DatraAI - Simulation-First Robotics Data',
  description: 'Train robots faster with simulation-first data. Reduce real-world robot experiments using realistic simulation.',
  icons: {
    icon: [
      { url: '/logo.png', sizes: '192x192', type: 'image/png' },
      { url: '/logo.png', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/logo.png',
    apple: { url: '/logo.png', sizes: '180x180' },
  },
  openGraph: {
    title: 'DatraAI - Simulation-First Robotics Data',
    description: 'Train robots faster with simulation-first data. Reduce real-world robot experiments using realistic simulation.',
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
