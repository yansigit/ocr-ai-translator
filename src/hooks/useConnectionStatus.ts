import { useState } from 'react';
import type { ConnectionTestResult } from '@/lib/types';
import { sendRuntimeMessage } from '@/utils/messaging';

export function useConnectionStatus() {
  const [status, setStatus] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');
  const [result, setResult] = useState<ConnectionTestResult | null>(null);

  return {
    status,
    result,
    testConnection: async () => {
      setStatus('testing');
      try {
        const next = await sendRuntimeMessage({ type: 'sidepanel:test-connection' });
        setResult(next);
        setStatus(next.success ? 'success' : 'error');
        return next;
      } catch (error) {
        const errorResult: ConnectionTestResult = {
          success: false,
          model: 'unknown',
          error: error instanceof Error ? error.message : 'Connection test failed'
        };
        setResult(errorResult);
        setStatus('error');
        return errorResult;
      }
    }
  };
}
