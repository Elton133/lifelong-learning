'use client';

import { useState, useEffect, useCallback } from 'react';
import { setupInstallPrompt, showInstallPrompt, isPWAInstalled } from '@/lib/pwa';
import { useToast } from '@/contexts/ToastContext';
import { STORAGE_KEYS } from '@/lib/constants';

/**
 * Component to show PWA install prompt
 */
export default function PWAInstaller() {
  const toast = useToast();
  const [showPrompt, setShowPrompt] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    // Check if already installed
    const installed = isPWAInstalled();
    setIsInstalled(installed);

    // Check if user previously dismissed
    const dismissed = typeof window !== 'undefined' 
      ? localStorage.getItem(STORAGE_KEYS.PWA_INSTALL_DISMISSED) === 'true'
      : false;

    if (installed || dismissed) {
      return;
    }

    // Setup install prompt listener
    setupInstallPrompt(() => {
      if (!isPWAInstalled()) {
        setShowPrompt(true);
      }
    });

    // Listen for service worker updates
    const handleSWUpdate = () => {
      toast.info('Update Available', 'A new version is available. Reload to update.');
    };
    
    if (typeof window !== 'undefined') {
      window.addEventListener('sw-update-available', handleSWUpdate);
      return () => {
        window.removeEventListener('sw-update-available', handleSWUpdate);
      };
    }
  }, [toast]);

  const handleInstall = useCallback(async () => {
    setIsInstalling(true);
    try {
      const outcome = await showInstallPrompt();
      
      if (outcome === 'accepted') {
        setShowPrompt(false);
        setIsInstalled(true);
        toast.success('App Installed', 'The app has been installed successfully!');
      } else if (outcome === 'dismissed') {
        toast.info('Installation Cancelled', 'You can install the app later from your browser menu.');
      }
    } catch (error) {
      console.error('Installation failed:', error);
      toast.error('Installation Failed', 'Failed to install the app. Please try again.');
    } finally {
      setIsInstalling(false);
    }
  }, [toast]);

  const handleDismiss = useCallback(() => {
    setShowPrompt(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEYS.PWA_INSTALL_DISMISSED, 'true');
    }
  }, []);

  // Don't show if already installed or user dismissed
  if (isInstalled || !showPrompt || (typeof window !== 'undefined' && localStorage.getItem(STORAGE_KEYS.PWA_INSTALL_DISMISSED))) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-50 bg-white dark:bg-gray-800 rounded-lg shadow-2xl border border-gray-200 dark:border-gray-700 p-4 animate-in slide-in-from-bottom-4">
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          <div className="w-12 h-12 bg-blue-500 rounded-lg flex items-center justify-center">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
            </svg>
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
            Install Lifelong Learning
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Install our app for quick access to your learning journey, even offline!
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={handleInstall}
              disabled={isInstalling}
              className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isInstalling ? 'Installing...' : 'Install'}
            </button>
            <button
              onClick={handleDismiss}
              disabled={isInstalling}
              className="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm font-medium rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Not now
            </button>
          </div>
        </div>
        <button
          onClick={handleDismiss}
          disabled={isInstalling}
          className="flex-shrink-0 text-gray-400 hover:text-gray-500 dark:hover:text-gray-300 disabled:opacity-50"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
  );
}
