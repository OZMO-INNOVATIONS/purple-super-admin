import { useEffect, useRef } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { AuthProvider } from '@/app/providers/AuthProvider';
import { ThemeProvider } from '@/app/providers/ThemeProvider';
import { ToastProvider, useToast } from '@/app/providers/ToastProvider';
import { AppRouter } from '@/app/router/AppRouter';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { ApiError, normalizeErrorMessage } from '@/services/api/errors';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 1;
      },
    },
  },
});

/**
 * Surfaces real network, timeout, auth, and server errors as clean,
 * throttled floating snackbars without spamming duplicate messages.
 */
function GlobalErrorSnackbarBridge() {
  const qc = useQueryClient();
  const toast = useToast();
  const lastShownRef = useRef<{ msg: string; at: number }>({ msg: '', at: 0 });

  useEffect(() => {
    const show = (error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      const isNetwork =
        error instanceof ApiError && (error.status === 0 || error.code === 'NETWORK_ERROR');
      const isTimeout =
        error instanceof ApiError && (error.status === 408 || error.code === 'REQUEST_TIMEOUT');

      const title = isNetwork
        ? 'Network connection issue'
        : isTimeout
          ? 'Request timed out'
          : 'Request failed';
      const desc = isNetwork
        ? 'Unable to reach the server. Please check your internet connection.'
        : normalizeErrorMessage(error, 'Something went wrong. Please try again.');

      const now = Date.now();
      if (lastShownRef.current.msg === desc && now - lastShownRef.current.at < 6000) {
        return;
      }
      lastShownRef.current = { msg: desc, at: now };
      toast.error(title, desc);
    };

    const unsubQuery = qc.getQueryCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') {
        show(event.action.error);
      }
    });

    const handleOffline = () => {
      toast.error('You are offline', 'Changes will resume once your internet connection returns.');
    };
    window.addEventListener('offline', handleOffline);

    return () => {
      unsubQuery();
      window.removeEventListener('offline', handleOffline);
    };
  }, [qc, toast]);

  return null;
}

export function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <GlobalErrorSnackbarBridge />
            <AuthProvider>
              <AppRouter />
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
