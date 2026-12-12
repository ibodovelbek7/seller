/**
 * Pure request stability utilities:
 * - In-flight GET request deduplication (coalesces identical concurrent GET calls)
 * - SSE reconnection backoff calculation (prevents tight reconnect storms)
 */

export class InFlightDeduplicator {
  private readonly pending = new Map<string, Promise<unknown>>();

  run<T>(key: string, factory: () => Promise<T>): Promise<T> {
    const existing = this.pending.get(key) as Promise<T> | undefined;
    if (existing) {
      return existing;
    }

    let promise: Promise<T>;
    try {
      promise = Promise.resolve(factory());
    } catch (err) {
      return Promise.reject(err);
    }

    const cleanup = () => {
      if (this.pending.get(key) === promise) {
        this.pending.delete(key);
      }
    };

    promise.then(cleanup, cleanup);
    this.pending.set(key, promise);
    return promise;
  }

  clear(): void {
    this.pending.clear();
  }

  size(): number {
    return this.pending.size;
  }
}

export function buildGetDedupeKey(params: {
  method?: string;
  url: string;
  authScope?: string | null;
  language?: string;
  skipAuth?: boolean;
  hasCustomSignal?: boolean;
  mode: 'direct' | 'envelope';
}): string | null {
  const normalizedMethod = (params.method || 'GET').toUpperCase();
  if (normalizedMethod !== 'GET') return null;
  if (params.hasCustomSignal) return null;

  const scope = params.skipAuth ? 'anon' : params.authScope || 'anon';
  const lang = params.language || 'uz';
  return `${params.mode}|GET|${lang}|${scope}|${params.url}`;
}

export interface SseBackoffInput {
  currentDelayMs: number;
  connectionDurationMs: number;
  errorStatus?: number | null;
}

export interface SseBackoffDecision {
  shouldRetry: boolean;
  nextDelayMs: number;
}

const TERMINAL_SSE_STATUSES = new Set([401, 403, 404, 405]);
const HEALTHY_STREAM_THRESHOLD_MS = 15_000;
const BASE_HEALTHY_RETRY_MS = 3_000;
const MIN_ERROR_BACKOFF_MS = 4_000;
const MAX_BACKOFF_MS = 60_000;

/**
 * Computes whether an SSE stream should reconnect and how long to wait.
 * - Stops immediately on terminal HTTP errors (401/403/404/405).
 * - Resets delay only if the previous connection remained healthy >= 15s.
 * - Applies exponential backoff up to 60s when streams close immediately or fail.
 */
export function computeNextSseBackoff(input: SseBackoffInput): SseBackoffDecision {
  if (input.errorStatus != null && TERMINAL_SSE_STATUSES.has(input.errorStatus)) {
    return { shouldRetry: false, nextDelayMs: 0 };
  }

  if (input.errorStatus == null && input.connectionDurationMs >= HEALTHY_STREAM_THRESHOLD_MS) {
    return { shouldRetry: true, nextDelayMs: BASE_HEALTHY_RETRY_MS };
  }

  const base = Math.max(MIN_ERROR_BACKOFF_MS, input.currentDelayMs || MIN_ERROR_BACKOFF_MS);
  const nextDelayMs = Math.min(MAX_BACKOFF_MS, Math.round(base * 2));
  return { shouldRetry: true, nextDelayMs };
}
