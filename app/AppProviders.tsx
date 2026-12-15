'use client';

import { AppUpdates } from '@/components/AppUpdates';
import React, { useEffect } from 'react';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider } from '@/context/AuthContext';
import { PostsProvider } from '@/context/PostsContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';

export default function Providers({ children }: { children: React.ReactNode }) {
  // PWA Service Worker Registration
  useEffect(() => {
    if (!('serviceWorker' in navigator) || process.env.NODE_ENV !== 'production') return;
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch((error) => {
      console.warn('[Photogram PWA] Service worker registration failed:', error);
    });
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppUpdates />
        <AuthProvider>
          <PostsProvider>
            <AppLayout>{children}</AppLayout>
          </PostsProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
