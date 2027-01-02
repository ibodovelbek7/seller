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
let refreshInFlight: { refreshToken: string; promise: Promise<string | null> } | null = null;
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
      pageUserId = params.userId;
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

// Tabs share one session. When another user signs in elsewhere, this tab still shows the old one's data.
let pageUserId = apiConfig.getUserId();
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEYS.userId || !event.newValue) return;
    if (pageUserId && String(pageUserId) !== event.newValue) window.location.reload();
  });
}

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
    // SMS cheklovi: qancha kutish kerakligini server aytadi
    if (typeof obj.retry_after_seconds === 'number' && typeof obj.message === 'string') {
      return new ApiClientError(status, 'SMS_LIMIT', obj.message, {
        retryAfterSeconds: obj.retry_after_seconds,
      });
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
    // 3) Commerce short validation / HTTPException format: { success: false, error: "invalid_price", status_code: 422 }
    if (typeof obj.error === 'string' && obj.error.trim()) {
      const code = obj.error.trim();
      const msg =
        typeof obj.message === 'string' && obj.message.trim()
          ? obj.message.trim()
          : code;
      return new ApiClientError(status, code, msg);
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

/** New access token, or null when this session ended or another one took its place. */
async function performSingleFlightRefresh(): Promise<string | null> {
  const refreshToken = apiConfig.getRefreshToken();
  const userId = apiConfig.getUserId();
  if (refreshInFlight && refreshInFlight.refreshToken === refreshToken) {
    return refreshInFlight.promise;
  }
  const endSession = () => {
    apiConfig.clearSession();
    onAuthExpiredListener?.();
    return null;
  };
  if (!refreshToken) return endSession();

  const run = async (): Promise<string | null> => {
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
      const data = res.ok
        ? ((await res.json()) as { access_token?: string; refresh_token?: string })
        : null;

      // A late answer belongs to the session it was asked for, never to the one open now.
      if (apiConfig.getRefreshToken() !== refreshToken) {
        return apiConfig.getUserId() === userId ? apiConfig.getAccessToken() : null;
      }
      // The server is restarting or overloaded: the session itself is still good.
      if (res.status >= 500) return null;
      if (!data?.access_token) return endSession();

      apiConfig.setSession({
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? refreshToken,
      });
      return data.access_token;
    } catch {
      return null;
    }
  };
  const flight = { refreshToken, promise: run() };
  refreshInFlight = flight;
  try {
    return await flight.promise;
  } finally {
    if (refreshInFlight === flight) refreshInFlight = null;
  }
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
  const userId = apiConfig.getUserId();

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
  if (externalSignal?.aborted) controller.abort();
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
      // Another user signed in (or this one left): the request must not run in their name.
      if (apiConfig.getUserId() !== userId) return response;
      const current = apiConfig.getAccessToken();
      const nextToken =
        current && current !== token ? current : await performSingleFlightRefresh();
      if (nextToken && apiConfig.getUserId() === userId) {
        return rawFetch(endpoint, options, false);
      }
    }

    return response;
  } catch (err) {
    if (externalSignal?.aborted) {
      throw new ApiClientError(0, 'REQUEST_ABORTED', 'So‘rov bekor qilindi.');
    }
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
  region_is_required_and_could_not_be_determined_from_location: 'Joylashuvdan xizmat hududi aniqlanmadi. Hududni ro‘yxatdan tanlang.',
  venue_type_is_required: 'Kamida bitta faoliyat turini tanlang.',
  invalid_venue_type_for_store_type: 'Faoliyat turi mos kelmadi. Yo‘nalishni qayta tanlang.',
  store_product_already_added: 'Bu mahsulot yoki shtrix-kod do‘konda avvaldan bor.',
  store_product_creation_in_progress: 'Bu mahsulot hozir qo‘shilmoqda. Birozdan so‘ng tekshiring.',
  invalid_credentials: 'Telefon raqami yoki parol noto‘g‘ri',
  INVALID_CREDENTIALS: 'Telefon raqami yoki parol noto‘g‘ri',
  user_not_found: 'Bu telefon raqami bilan hisob topilmadi',
  account_inactive: 'Hisobingiz vaqtincha bloklangan yoki faol emas',
  invalid_otp: 'Tasdiqlash kodi noto‘g‘ri',
  otp_expired: 'Tasdiqlash kodi muddati tugagan. Yangi kod so‘rang',
  too_many_requests: 'Juda ko‘p urinish. Biroz kutib qayta urinib ko‘ring',
  permission_denied: 'Bu amalni bajarish uchun ruxsatingiz yetarli emas',
  forbidden: 'Bu amalni bajarish uchun ruxsatingiz yetarli emas',
  FORBIDDEN: 'Bu amalni bajarish uchun ruxsatingiz yetarli emas',
  image_upload_failed: 'Rasmni yuklab bo‘lmadi. Birozdan so‘ng qayta urinib ko‘ring.',
  not_authorized_to_update_this_store: 'Bu do‘konni tahrirlash huquqingiz yo‘q',
  not_authorized: 'Bu amalni bajarish uchun ruxsatingiz yetarli emas',
  DEBT_DISPUTED: 'To‘lovdan oldin qarz bo‘yicha e’tirozni hal qiling',
  DEBT_DISPUTE_NOT_PENDING: 'Bu qarz bo‘yicha ochiq e’tiroz qolmagan',
  debt_dispute_not_pending: 'Bu qarz bo‘yicha ochiq e’tiroz qolmagan',
  INSUFFICIENT_PERMISSIONS: 'Bu amalni bajarish uchun ruxsatingiz yetarli emas (payroll.configure talab qilinadi)',
  SALARY_RETROACTIVE_CHANGE: 'O‘tgan sanaga maosh stavkasini o‘zgartirib bo‘lmaydi. Bugungi yoki kelajakdagi sanani tanlang',
  PAYROLL_PERIOD_LOCKED: 'Bu oy uchun maosh to‘lov davri allaqachon boshlangan. Kuchga kirish sanasini keyingi oyning 1-kuniga qo‘ying',
  CANNOT_EDIT_SELF: 'Xodim o‘zining maoshi yoki ruxsatlarini o‘zgartira olmaydi',
  STAFF_NOT_FOUND: 'Xodim ushbu filialda topilmadi',
  ROLE_NOT_FOUND: 'Tanlangan rol topilmadi',
  ROLE_IN_USE: 'Bu rol xodimlarga biriktirilgani uchun o‘chirib bo‘lmaydi',
  SALARY_NOT_CONFIGURED: 'Avval xodimning maosh stavkasini sozlang',
  PAYROLL_PAYMENT_EXCEEDS_BALANCE: 'To‘lov summasi qolgan qarzdorlikdan oshib ketdi',
  PAYROLL_VOUCHER_ALREADY_USED: 'Bu vaucher raqami bilan maosh to‘lovi avval yozilgan. Raqamni tekshiring',
  PAYROLL_RECEIPT_INVALID: 'Kvitansiya fayli yaroqsiz. Rasm yoki PDF tanlang (10 MB gacha)',
  PAYROLL_RECEIPT_NOT_SAVED: 'Kvitansiya serverga saqlanmadi. Qayta urinib ko‘ring',
  WAREHOUSE_IMAGE_NOT_SAVED: 'fayl rasm ekanini tekshirib, qayta urinib ko‘ring',
  file_too_large: 'Fayl hajmi juda katta',
  FUTURE_PAYROLL_PAYMENT: 'Kelajakdagi oy uchun oldindan maosh to‘lab bo‘lmaydi',
  PAYROLL_ATTRIBUTION_INCOMPLETE: 'Savdolar to‘liq xodimlarga biriktirilmaganligi sababli to‘lov bloklandi',
  PAYROLL_IDEMPOTENCY_CONFLICT: 'Bu to‘lov so‘rovi allaqachon boshqa parametrlar bilan yuborilgan',
  UNKNOWN_PERMISSION: 'Noma’lum ruxsat kaliti ko‘rsatildi',
  store_not_found: 'Do‘kon topilmadi',
  product_not_found: 'Mahsulot topilmadi',
  variation_not_found: 'Mahsulot variatsiyasi topilmadi',
  category_not_found: 'Kategoriya topilmadi',
  menu_category_not_found: 'Menyu bo‘limi topilmadi',
  master_product_not_found: 'Master katalogda bu mahsulot topilmadi',
  master_product_not_found_with_barcode: 'Ushbu shtrix-kod bo‘yicha master mahsulot topilmadi',
  not_authorized_to_add_products_to_this_store: 'Bu do‘konga mahsulot qo‘shish huquqingiz yo‘q',
  not_authorized_to_access_products_of_this_store: 'Bu do‘kon mahsulotlarini ko‘rish huquqingiz yo‘q',
  not_authorized_to_update_this_product: 'Bu mahsulotni tahrirlash huquqingiz yo‘q',
  you_do_not_own_this_product: 'Bu mahsulot sizning do‘koningizga tegishli emas',
  you_do_not_own_this_group: 'Bu tanlov guruhi sizga tegishli emas',
  you_do_not_own_this_option: 'Bu tanlov varianti sizga tegishli emas',
  not_your_product: 'Bu mahsulot sizning do‘koningizga tegishli emas',
  store_not_verified_by_admin: 'Do‘kon hali admin tomonidan tasdiqlanmagan',
  maximum_10_product_images: 'Mahsulotga ko‘pi bilan 10 ta rasm yuklash mumkin',
  invalid_json_for_name_description_ingredients_attributes_or_variations:
    'Mahsulot ma’lumotlari (nom, tavsif, atribut yoki variatsiya) formati noto‘g‘ri',
  invalid_json_for_image_urls: 'Saqlanadigan rasmlar ro‘yxati formati noto‘g‘ri',
  image_urls_must_be_a_list_of_strings: 'Saqlanadigan rasmlar ro‘yxati matnlar massivi bo‘lishi kerak',
  invalid_sale_unit: 'Sotuv birligi faqat dona (piece), kg yoki litr (liter) bo‘lishi mumkin',
  invalid_product_commission_override_type: 'Komissiya turi noto‘g‘ri (inherit, percent yoki fixed)',
  product_commission_override_value_required: 'Komissiya qiymatini kiriting',
  invalid_product_commission_override_value: 'Komissiya qiymati noto‘g‘ri (foiz 0–100 oralig‘ida)',
  invalid_price: 'Mahsulot narxi noto‘g‘ri kiritilgan',
  product_price_must_be_positive: 'Mahsulot narxi 0 dan katta bo‘lishi kerak',
  duplicate_master_products_in_request: 'So‘rovda bir xil master mahsulot takrorlangan',
  store_id_mismatch: 'Do‘kon ID lari mos kelmadi',
  only_csv_files_are_allowed: 'Faqat .csv formatidagi fayl yuklash mumkin',
  product_cannot_recommend_itself: 'Mahsulot o‘zini o‘ziga tavsiya qila olmaydi',
  recommended_product_not_found_in_same_store: 'Tavsiya mahsuloti shu do‘kon ichida topilmadi',
  recommendation_already_exists: 'Bu tavsiya allaqachon qo‘shilgan',
  selection_group_not_found: 'Kombo tanlov guruhi topilmadi',
  selection_option_not_found: 'Kombo tanlov varianti topilmadi',
  WAREHOUSE_PRODUCT_NAME_EXISTS: 'Bu nomdagi mahsulot omborda allaqachon mavjud',
  WAREHOUSE_STORE_NOT_VERIFIED: 'Do‘kon hali admin tomonidan tasdiqlanmagan',
  WAREHOUSE_CATEGORY_NOT_FOUND: 'Tanlangan kategoriya topilmadi',
  WAREHOUSE_UNIT_CHANGE_WITH_STOCK: 'Omborda qoldiq bor paytda o‘lchov birligini o‘zgartirib bo‘lmaydi',
  WAREHOUSE_STOCK_NOT_ZERO: 'O‘chirish uchun ombor qoldig‘i 0 bo‘lishi kerak',
  WAREHOUSE_DIRECT_MAPPING_REQUIRED:
    'Bu mahsulot ombor bilan 1:1 bog‘lanmagan. Qoldiqni Ombor bo‘limi yoki stop-list orqali boshqaring',
  WAREHOUSE_PRODUCT_NOT_FOUND: 'Ombor mahsuloti topilmadi',
  WAREHOUSE_INVALID_REQUEST: 'Ombor mahsuloti ma’lumotlari noto‘g‘ri',
  SETTLEMENT_NOT_FOUND: 'Platforma to‘lovi topilmadi',
  EXPENSE_NOT_FOUND: 'Xarajat topilmadi',
  EXPENSE_CATEGORY_NOT_FOUND: 'Xarajat kategoriyasi topilmadi',
  EXPENSE_CATEGORY_PROTECTED: 'Asosiy tizim kategoriyasini o‘chirib bo‘lmaydi',
  EXPENSE_CATEGORY_IN_USE: 'Bu kategoriyaga xarajat yoki takroriy reja bog‘langan, avval ularni ko‘chiring',
  RECURRING_EXPENSE_NOT_FOUND: 'Takroriy xarajat shabloni topilmadi',
  RECURRING_PAYROLL_NOT_ALLOWED: 'Ish haqi takroriy xarajat bo‘la olmaydi: xodim oyligi Xodimlar bo‘limida to‘lanadi',
  INVALID_EXPENSE_REQUEST: 'Xarajat so‘rovi noto‘g‘ri',
  PAYROLL_EXPENSE_LOCKED: 'Bu xarajat oylik to‘lovidan yaratilgan. Uni faqat Xodimlar → Payroll bo‘limidan boshqarish mumkin',
  app_release_not_found: 'Windows ilovasi hali serverga yuklanmagan',
};

export function getReadableErrorMessage(err: unknown, fallback = 'Xatolik yuz berdi'): string {
  if (err instanceof ApiClientError) {
    const mapped = ERROR_CODE_LABELS[err.code] || ERROR_CODE_LABELS[err.message];
    if (mapped) return mapped;
    if (/^invalid_/i.test(err.code)) {
      const field = err.code.replace(/^invalid_/i, '').replace(/_/g, ' ');
      return `Maydon qiymati noto‘g‘ri: ${field}`;
    }
    return err.message || fallback;
  }
  if (err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string') {
    const raw = (err as { message: string }).message;
    return ERROR_CODE_LABELS[raw] || raw;
  }
  return fallback;
}
