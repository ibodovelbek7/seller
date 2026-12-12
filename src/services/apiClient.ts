import { Language } from '../types';
import { joinApiUrl, resolveMediaUrlWithBase } from '../utils/apiMappers';
import { buildGetDedupeKey, InFlightDeduplicator } from '../utils/requestDedupe';

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  query?: Record<string, string | number | boolean | null | undefined>;
  timeoutMs?: number;
  skipAuth?: boolean;
  idempotencyKey?: string;
}

export interface ApiErrorShape {
  status: number;
  code: string;
  message: string;
  details?: unknown;
}

export class ApiClientError extends Error implements ApiErrorShape {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface EnvelopeResponse<T> {
  success: boolean;
  status_code?: number;
  message?: string;
  data: T;
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

const STORAGE_KEYS = {
  accessToken: 'olibkel_access_token',
  refreshToken: 'olibkel_refresh_token',
  userRole: 'olibkel_user_role',
  userId: 'olibkel_user_id',
  language: 'olibkel_language',
} as const;

const RAW_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';
const RAW_MEDIA_BASE_URL =
  (import.meta.env.VITE_MEDIA_BASE_URL as string | undefined)?.trim() || 'https://taxi.olibkel.app';
const APP_VERSION_HEADER = '2.4.0';

let onAuthExpiredListener: (() => void) | null = null;
let refreshInFlight: Promise<string | null> | null = null;
const inFlightGetDeduper = new InFlightDeduplicator();

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export const apiConfig = {
  get baseUrl(): string {
    return RAW_BASE_URL.replace(/\/+$/, '');
  },
  get mediaBaseUrl(): string {
    return RAW_MEDIA_BASE_URL.replace(/\/+$/, '');
  },
  getAccessToken(): string | null {
    return readStorage(STORAGE_KEYS.accessToken);
  },
  getRefreshToken(): string | null {
    return readStorage(STORAGE_KEYS.refreshToken);
  },
  getUserRole(): string | null {
    return readStorage(STORAGE_KEYS.userRole);
  },
  getUserId(): number | null {
    const raw = readStorage(STORAGE_KEYS.userId);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  },
  getLanguage(): Language {
    const saved = readStorage(STORAGE_KEYS.language);
    if (saved === 'ru' || saved === 'en' || saved === 'uz') return saved;
    return 'uz';
  },
  setLanguage(lang: Language): void {
    writeStorage(STORAGE_KEYS.language, lang);
  },
  setSession(params: {
    accessToken: string;
    refreshToken?: string | null;
    role?: string | null;
    userId?: number | null;
    preferredLanguage?: string | null;
  }): void {
    writeStorage(STORAGE_KEYS.accessToken, params.accessToken);
    if (params.refreshToken !== undefined) {
      writeStorage(STORAGE_KEYS.refreshToken, params.refreshToken);
    }
    if (params.role !== undefined) {
      writeStorage(STORAGE_KEYS.userRole, params.role);
    }
    if (params.userId !== undefined) {
      writeStorage(
        STORAGE_KEYS.userId,
        params.userId !== null ? String(params.userId) : null
      );
    }
    if (
      params.preferredLanguage === 'uz' ||
      params.preferredLanguage === 'ru' ||
      params.preferredLanguage === 'en'
    ) {
      writeStorage(STORAGE_KEYS.language, params.preferredLanguage);
    }
  },
  clearSession(): void {
    inFlightGetDeduper.clear();
    writeStorage(STORAGE_KEYS.accessToken, null);
    writeStorage(STORAGE_KEYS.refreshToken, null);
    writeStorage(STORAGE_KEYS.userRole, null);
    writeStorage(STORAGE_KEYS.userId, null);
  },
  setOnAuthExpired(listener: (() => void) | null): void {
    onAuthExpiredListener = listener;
  },
};

export function resolveMediaUrl(url: string | null | undefined): string {
  return resolveMediaUrlWithBase(url, apiConfig.mediaBaseUrl);
}

export function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const rnd = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).slice(1);
  return `${rnd()}${rnd()}-${rnd()}-4${rnd().slice(1)}-${rnd()}-${rnd()}${rnd()}${rnd()}`;
}

export function buildUrl(
  endpoint: string,
  query?: Record<string, string | number | boolean | null | undefined>
): string {
  const path = joinApiUrl(apiConfig.baseUrl, endpoint);

  if (!query) return path;
  const search = new URLSearchParams();
  Object.entries(query).forEach(([key, val]) => {
    if (val === undefined || val === null || val === '') return;
    search.set(key, String(val));
  });
  const qs = search.toString();
  if (!qs) return path;
  return `${path}${path.includes('?') ? '&' : '?'}${qs}`;
}

function extractErrorPayload(status: number, parsed: unknown): ApiClientError {
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    // 1) Store-workspace envelope: { success: false, error: { code, message, details } }
    if (obj.error && typeof obj.error === 'object') {
      const errObj = obj.error as Record<string, unknown>;
      return new ApiClientError(
        status,
        typeof errObj.code === 'string' ? errObj.code : `HTTP_${status}`,
        typeof errObj.message === 'string' ? errObj.message : `Xatolik (${status})`,
        errObj.details
      );
    }
    // 2) FastAPI detail string or array/object
    if (typeof obj.detail === 'string') {
      return new ApiClientError(status, obj.detail, obj.detail);
    }
    if (Array.isArray(obj.detail)) {
      const first = obj.detail[0] as Record<string, unknown> | undefined;
      const msg =
        first && typeof first.msg === 'string'
          ? first.msg
          : `Ma'lumotlar formati noto'g'ri (${status})`;
      return new ApiClientError(status, 'VALIDATION_ERROR', msg, obj.detail);
    }
    if (obj.detail && typeof obj.detail === 'object') {
      const d = obj.detail as Record<string, unknown>;
      return new ApiClientError(
        status,
        typeof d.code === 'string' ? d.code : `HTTP_${status}`,
        typeof d.message === 'string' ? d.message : `Xatolik (${status})`,
        d
      );
    }
    if (typeof obj.message === 'string') {
      return new ApiClientError(
        status,
        typeof obj.code === 'string' ? obj.code : `HTTP_${status}`,
        obj.message
      );
    }
  }
  return new ApiClientError(status, `HTTP_${status}`, `Server xatosi (${status})`);
}

async function performSingleFlightRefresh(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = apiConfig.getRefreshToken();
    if (!refreshToken) {
      apiConfig.clearSession();
      onAuthExpiredListener?.();
      return null;
    }

    try {
      const res = await fetch(buildUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Accept-Language': apiConfig.getLanguage(),
          'X-App-Version': APP_VERSION_HEADER,
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });

      if (!res.ok) {
        apiConfig.clearSession();
        onAuthExpiredListener?.();
        return null;
      }

      const data = (await res.json()) as {
        access_token?: string;
        refresh_token?: string;
      };
      if (!data?.access_token) {
        apiConfig.clearSession();
        onAuthExpiredListener?.();
        return null;
      }

      apiConfig.setSession({
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? refreshToken,
      });
      return data.access_token;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function rawFetch(
  endpoint: string,
  options: ApiRequestOptions = {},
  allowRetryOn401 = true
): Promise<Response> {
  const {
    body,
    query,
    headers,
    timeoutMs = 20000,
    skipAuth = false,
    idempotencyKey,
    signal: externalSignal,
    ...rest
  } = options;

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
  const token = skipAuth ? null : apiConfig.getAccessToken();

  const mergedHeaders: Record<string, string> = {
    Accept: 'application/json',
    'Accept-Language': apiConfig.getLanguage(),
    'X-App-Version': APP_VERSION_HEADER,
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort);

  const url = buildUrl(endpoint, query);

  try {
    const response = await fetch(url, {
      ...rest,
      headers: mergedHeaders,
      body:
        body === undefined
          ? undefined
          : isFormData
          ? (body as FormData)
          : JSON.stringify(body),
      signal: controller.signal,
    });

    const isRefreshEndpoint = endpoint.includes('/auth/refresh');
    if (response.status === 401 && !skipAuth && !isRefreshEndpoint && allowRetryOn401) {
      const nextToken = await performSingleFlightRefresh();
      if (nextToken) {
        return rawFetch(endpoint, options, false);
      }
    }

    return response;
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      throw new ApiClientError(0, 'REQUEST_TIMEOUT', 'So‘rov vaqti tugadi. Qayta urinib ko‘ring.');
    }
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Server bilan aloqa o‘rnatilmadi. Internet aloqasini tekshiring.'
    );
  } finally {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Legacy / direct JSON response endpointlari uchun (envelope yo'q).
 */
export function apiDirect<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const dedupeKey = buildGetDedupeKey({
    method: options.method,
    url: buildUrl(endpoint, options.query),
    authScope: apiConfig.getAccessToken()?.slice(-16) ?? null,
    language: apiConfig.getLanguage(),
    skipAuth: options.skipAuth,
    hasCustomSignal: Boolean(options.signal),
    mode: 'direct',
  });

  const execute = async (): Promise<T> => {
    const response = await rawFetch(endpoint, options);
    if (response.status === 204) {
      return undefined as T;
    }

    let parsed: unknown = null;
    const text = await response.text();
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { message: text };
      }
    }

    if (!response.ok) {
      throw extractErrorPayload(response.status, parsed);
    }

    return parsed as T;
  };

  return dedupeKey ? inFlightGetDeduper.run(dedupeKey, execute) : execute();
}

/**
 * Store-workspace / yangi seller endpointlari uchun ({ success: true, data: T }).
 */
export function apiEnvelope<T>(
  endpoint: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const dedupeKey = buildGetDedupeKey({
    method: options.method,
    url: buildUrl(endpoint, options.query),
    authScope: apiConfig.getAccessToken()?.slice(-16) ?? null,
    language: apiConfig.getLanguage(),
    skipAuth: options.skipAuth,
    hasCustomSignal: Boolean(options.signal),
    mode: 'envelope',
  });

  const execute = async (): Promise<T> => {
    const response = await rawFetch(endpoint, options);
    if (response.status === 204) {
      return undefined as T;
    }

    let parsed: unknown = null;
    const text = await response.text();
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { message: text };
      }
    }

    if (!response.ok) {
      throw extractErrorPayload(response.status, parsed);
    }

    if (parsed && typeof parsed === 'object' && 'success' in parsed) {
      const env = parsed as EnvelopeResponse<T>;
      if (!env.success) {
        throw extractErrorPayload(response.status, parsed);
      }
      return env.data;
    }

    return parsed as T;
  };

  return dedupeKey ? inFlightGetDeduper.run(dedupeKey, execute) : execute();
}

/**
 * Avtorizatsiya headeri bilan binary fayl (PDF, XLSX, CSV) yuklab olish.
 */
export async function downloadAuthenticatedFile(
  endpointOrUrl: string,
  filename: string,
  query?: Record<string, string | number | boolean | null | undefined>
): Promise<void> {
  const response = await rawFetch(endpointOrUrl, {
    method: 'GET',
    query,
    headers: { Accept: '*/*' },
    timeoutMs: 45000,
  });

  if (!response.ok) {
    let parsed: unknown = null;
    try {
      parsed = await response.json();
    } catch {
      // ignore
    }
    throw extractErrorPayload(response.status, parsed);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export interface SseNotificationHandlers {
  storeId?: number | null;
  lastEventId?: string | null;
  onSync?: (payload: { total_count: number; unread_count: number }) => void;
  onNotificationReceived?: (payload: unknown, cursorId?: string) => void;
  onCursorUpdate?: (cursorId: string) => void;
  onError?: (err: unknown) => void;
  signal: AbortSignal;
}

/**
 * Fetch ReadableStream orqali Bearer token bilan SSE ulanish (/api/v1/seller/notifications/events).
 * Token hech qachon URL query stringga yuborilmaydi.
 */
export async function connectSellerNotificationsSse(
  handlers: SseNotificationHandlers
): Promise<void> {
  const token = apiConfig.getAccessToken();
  if (!token) return;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'text/event-stream',
    'Accept-Language': apiConfig.getLanguage(),
    'X-App-Version': APP_VERSION_HEADER,
  };
  if (handlers.lastEventId) {
    headers['Last-Event-ID'] = handlers.lastEventId;
  }

  const url = buildUrl('/api/v1/seller/notifications/events', {
    store_id: handlers.storeId ?? undefined,
  });

  const response = await fetch(url, {
    method: 'GET',
    headers,
    signal: handlers.signal,
  });

  if (response.status === 401) {
    const refreshed = await performSingleFlightRefresh();
    if (!refreshed) {
      throw new ApiClientError(401, 'UNAUTHORIZED', 'Sessiya muddati tugadi');
    }
    return connectSellerNotificationsSse(handlers);
  }

  if (!response.ok || !response.body) {
    throw new ApiClientError(
      response.status,
      'SSE_CONNECT_ERROR',
      `SSE ulanish xatosi (${response.status})`
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let currentEvent = 'message';
  let currentId: string | undefined;
  let dataLines: string[] = [];

  const dispatchEvent = () => {
    if (currentId) {
      handlers.onCursorUpdate?.(currentId);
    }
    if (dataLines.length === 0) {
      currentEvent = 'message';
      currentId = undefined;
      return;
    }
    const rawData = dataLines.join('\n');
    dataLines = [];
    try {
      const parsed = JSON.parse(rawData);
      if (currentEvent === 'NOTIFICATIONS_SYNC') {
        handlers.onSync?.(parsed);
      } else if (currentEvent === 'NOTIFICATION_RECEIVED') {
        handlers.onNotificationReceived?.(parsed, currentId);
      }
    } catch {
      // Ignore heartbeat / malformed comment payloads
    }
    currentEvent = 'message';
    currentId = undefined;
  };

  while (!handlers.signal.aborted) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let lineEnd = buffer.indexOf('\n');
    while (lineEnd !== -1) {
      const line = buffer.slice(0, lineEnd).replace(/\r$/, '');
      buffer = buffer.slice(lineEnd + 1);

      if (line === '') {
        dispatchEvent();
      } else if (!line.startsWith(':')) {
        const colonIdx = line.indexOf(':');
        const field = colonIdx === -1 ? line : line.slice(0, colonIdx);
        let val = colonIdx === -1 ? '' : line.slice(colonIdx + 1);
        if (val.startsWith(' ')) val = val.slice(1);

        if (field === 'event') currentEvent = val;
        else if (field === 'id') currentId = val;
        else if (field === 'data') dataLines.push(val);
      }

      lineEnd = buffer.indexOf('\n');
    }
  }
}

const ERROR_CODE_LABELS: Record<string, string> = {
  invalid_credentials: 'Telefon raqami yoki parol noto‘g‘ri',
  INVALID_CREDENTIALS: 'Telefon raqami yoki parol noto‘g‘ri',
  user_not_found: 'Bu telefon raqami bilan hisob topilmadi',
  account_inactive: 'Hisobingiz vaqtincha bloklangan yoki faol emas',
  invalid_otp: 'Tasdiqlash kodi noto‘g‘ri',
  otp_expired: 'Tasdiqlash kodi muddati tugagan. Yangi kod so‘rang',
  too_many_requests: 'Juda ko‘p urinish. Biroz kutib qayta urinib ko‘ring',
  permission_denied: 'Bu amalni bajarish uchun ruxsatingiz yetarli emas',
  forbidden: 'Bu amalni bajarish uchun ruxsatingiz yetarli emas',
};

export function getReadableErrorMessage(err: unknown, fallback = 'Xatolik yuz berdi'): string {
  if (err instanceof ApiClientError) {
    const mapped = ERROR_CODE_LABELS[err.code] || ERROR_CODE_LABELS[err.message];
    if (mapped) return mapped;
    return err.message || fallback;
  }
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    const raw = (err as { message: string }).message;
    return ERROR_CODE_LABELS[raw] || raw;
  }
  return fallback;
}
