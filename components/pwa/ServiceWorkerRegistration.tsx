'use client';

import { useEffect } from 'react';
import { registerServiceWorker } from '@/lib/pwa';
import { useToast } from '@/contexts/ToastContext';

/**
 * Component to register service worker on app load
 */
export default function ServiceWorkerRegistration() {
  const toast = useToast();

  useEffect(() => {
    // Register service worker on mount
    const register = async () => {
      try {
        const registration = await registerServiceWorker();
        if (registration && process.env.NODE_ENV === 'development') {
          console.log('[PWA] Service worker registered');
        }
      } catch (error) {
        console.error('[PWA] Failed to register service worker:', error);
        // Don't show error toast for service worker registration failures
        // as it might be expected in some environments
      }
    };

    register();
  }, []);

  // Listen for service worker update events
  useEffect(() => {
    const handleUpdate = () => {
      toast.info('Update Available', 'A new version is available. Please reload the page.');
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('sw-update-available', handleUpdate);
      return () => {
        window.removeEventListener('sw-update-available', handleUpdate);
      };
    }
  }, [toast]);

  return null; // This component doesn't render anything
}
