'use client';

import { apiService } from '@/lib/api';
import { useEffect, useState } from 'react';

export default function BackendStatus() {
  const [status, setStatus] = useState<'checking' | 'connected' | 'error'>('checking');

  useEffect(() => {
    const checkBackend = async () => {
      try {
        const health = await apiService.checkHealth();
        setStatus(health.status === 'healthy' ? 'connected' : 'error');
      } catch (error) {
        setStatus('error');
      }
    };

    checkBackend();
  }, []);

  return (
    <div className="fixed bottom-4 right-4 px-3 py-1 rounded-full text-sm font-medium">
      {status === 'checking' && (
        <span className="text-yellow-500">Checking backend connection...</span>
      )}
      {status === 'connected' && (
        <span className="text-green-500">Backend Connected ●</span>
      )}
      {status === 'error' && (
        <span className="text-red-500">Backend Error ●</span>
      )}
    </div>
  );
}
