'use client'

import { useEffect } from 'react'

export default function ServiceWorkerUnregister() {
  useEffect(() => {
    // Unregister all service workers
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          registration.unregister().then(() => {
            console.log('Service Worker unregistered successfully')
          })
        }
      })
    }
  }, [])

  return null
}

