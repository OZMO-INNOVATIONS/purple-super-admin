import { env } from '@/constants/env';
import { getAccessToken } from '@/services/supabase/client';
import type { ApiEnvelope, ApiMeta } from '@/types/api';
import { ApiError } from './errors';

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
  retries?: number;
  skipAuth?: boolean;
}

export interface ApiResult<T> {
  data: T;
  meta?: ApiMeta;
  requestId?: string;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  if (!env.apiBaseUrl) {
    throw new ApiError({
      status: 0,
      code: 'API_NOT_CONFIGURED',
      message: 'API base URL is not configured. Set VITE_API_BASE_URL in your .env file.',
    });
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${env.apiBaseUrl}${normalizedPath}`);

  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  return url.toString();
}

function combineSignals(timeoutMs: number, externalSignal?: AbortSignal): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort(new DOMException(`Request timed out after ${timeoutMs}ms`, 'TimeoutError'));
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timeoutId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

function isEnvelope<T>(payload: unknown): payload is ApiEnvelope<T> {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'success' in payload &&
    typeof (payload as Record<string, unknown>).success === 'boolean'
  );
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const method = options.method ?? 'GET';
  const url = buildUrl(path, options.query);
  const timeoutMs = options.timeoutMs ?? env.apiTimeoutMs;
  const maxRetries = options.retries ?? (method === 'GET' ? 2 : 0);

  let token: string | null = null;
  if (!options.skipAuth) {
    token = await getAccessToken();
    if (!token) {
      unauthorizedHandler?.();
      throw new ApiError({
        status: 401,
        code: 'NO_SESSION',
        message: 'Your admin session has expired. Please sign in again.',
      });
    }
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'x-request-id':
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
  };

  if (env.supabaseAnonKey) {
    headers.apikey = env.supabaseAnonKey;
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const { signal, cleanup } = combineSignals(timeoutMs, options.signal);
    try {
      const response = await fetch(url, {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal,
      });

      const contentType = response.headers.get('content-type') ?? '';
      const rawText = await response.text();
      const parsed: unknown =
        rawText && contentType.includes('application/json')
          ? JSON.parse(rawText)
          : rawText || null;

      if (!response.ok) {
        let message = `Request failed with status ${response.status}`;
        let code = `HTTP_${response.status}`;
        let requestId: string | undefined;
        let details: unknown;

        if (parsed && typeof parsed === 'object') {
          const obj = parsed as Record<string, unknown>;
          requestId = typeof obj.request_id === 'string' ? obj.request_id : undefined;
          if (obj.error && typeof obj.error === 'object') {
            const errObj = obj.error as Record<string, unknown>;
            if (typeof errObj.message === 'string') message = errObj.message;
            if (typeof errObj.code === 'string') code = errObj.code;
            details = errObj.details;
          } else if (typeof obj.message === 'string') {
            message = obj.message;
          } else if (typeof obj.error === 'string') {
            message = obj.error;
          }
        }

        if (response.status === 401) {
          unauthorizedHandler?.();
        }

        throw new ApiError({ status: response.status, code, message, requestId, details });
      }

      if (isEnvelope<T>(parsed)) {
        if (!parsed.success) {
          throw new ApiError({
            status: response.status,
            code: parsed.error?.code ?? 'API_FAILURE',
            message: parsed.error?.message ?? 'API reported failure',
            requestId: parsed.request_id,
            details: parsed.error?.details,
          });
        }
        return {
          data: parsed.data,
          meta: parsed.meta,
          requestId: parsed.request_id,
        };
      }

      return {
        data: parsed as T,
      };
    } catch (error) {
      lastError = error;

      // Never retry aborted requests, 4xx client errors, or non-GET mutations
      if (
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500
      ) {
        throw error;
      }

      if (error instanceof DOMException && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
        if (options.signal?.aborted) throw error;
        if (attempt >= maxRetries) {
          throw new ApiError({
            status: 408,
            code: 'REQUEST_TIMEOUT',
            message: 'The server took too long to respond. Please try again.',
          });
        }
      }

      if (attempt < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
        continue;
      }
    } finally {
      cleanup();
    }
  }

  if (lastError instanceof ApiError) throw lastError;
  throw new ApiError({
    status: 0,
    code: 'NETWORK_ERROR',
    message: lastError instanceof Error ? lastError.message : 'Network request failed',
  });
}
