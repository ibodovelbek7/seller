export const SELLER_WINDOWS_DOWNLOAD_ENDPOINT = '/api/v1/auth/app-download/seller_windows';
export const DEFAULT_SELLER_WINDOWS_FILENAME = 'OlibKel-Seller-Setup.exe';

export type AppDownloadResult =
  | { ok: true; filename: string }
  | { ok: false; status: number; code: string; message: string };

export function parseDownloadFilename(
  contentDisposition: string | null | undefined,
  fallback = DEFAULT_SELLER_WINDOWS_FILENAME
): string {
  if (!contentDisposition) return fallback;

  const utf8Match = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(contentDisposition);
  if (utf8Match?.[1]) {
    try {
      const decoded = decodeURIComponent(utf8Match[1].trim().replace(/^["']|["']$/g, ''));
      const clean = decoded.replace(/[/\\]/g, '').trim();
      if (clean) return clean;
    } catch {
      // Fallback below
    }
  }

  const plainMatch = /filename\s*=\s*"([^"]+)"|filename\s*=\s*([^;]+)/i.exec(contentDisposition);
  const raw = (plainMatch?.[1] || plainMatch?.[2] || '').trim().replace(/^["']|["']$/g, '');
  const clean = raw.replace(/[/\\]/g, '').trim();
  return clean || fallback;
}

export function triggerBrowserDownload(url: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

export async function downloadAppRelease(
  endpointUrl: string,
  options?: {
    defaultFilename?: string;
    language?: string;
    fetchImpl?: typeof fetch;
    onTriggerDownload?: (url: string, filename: string) => void;
  }
): Promise<AppDownloadResult> {
  const defaultFilename = options?.defaultFilename || DEFAULT_SELLER_WINDOWS_FILENAME;
  const fetchFn = options?.fetchImpl || fetch;
  const triggerDownload = options?.onTriggerDownload || triggerBrowserDownload;
  const controller = new AbortController();

  const headers: Record<string, string> = {
    Accept: '*/*',
    Range: 'bytes=0-0',
  };
  if (options?.language) {
    headers['Accept-Language'] = options.language;
  }

  const res = await fetchFn(endpointUrl, {
    method: 'GET',
    redirect: 'manual',
    headers,
    signal: controller.signal,
  });

  // Redirect to external CDN/storage installer URL
  if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
    const location = res.headers?.get?.('location') || '';
    triggerDownload(location || endpointUrl, defaultFilename);
    return { ok: true, filename: defaultFilename };
  }

  const contentType = (res.headers?.get?.('content-type') || '').toLowerCase();

  if (res.status === 404) {
    let code = 'app_release_not_found';
    if (contentType.includes('application/json')) {
      try {
        const body = (await res.json()) as Record<string, unknown>;
        if (typeof body?.error === 'string' && body.error.trim()) {
          code = body.error.trim();
        }
      } catch {
        // ignore JSON parse failure
      }
    }
    return {
      ok: false,
      status: 404,
      code,
      message: 'Windows ilovasi hali serverga yuklanmagan',
    };
  }

  if (!res.ok) {
    let code = `HTTP_${res.status}`;
    let message = `Yuklab olishda xatolik (${res.status})`;
    if (contentType.includes('application/json')) {
      try {
        const body = (await res.json()) as Record<string, unknown>;
        if (typeof body?.error === 'string' && body.error.trim()) {
          code = body.error.trim();
        }
        if (typeof body?.message === 'string' && body.message.trim()) {
          message = body.message.trim();
        }
      } catch {
        // ignore JSON parse failure
      }
    }
    return { ok: false, status: res.status, code, message };
  }

  if (contentType.includes('application/json')) {
    const body = (await res.json()) as Record<string, unknown>;
    const nested =
      body.data && typeof body.data === 'object' && !Array.isArray(body.data)
        ? (body.data as Record<string, unknown>)
        : null;
    const targetUrl =
      (typeof body.download_url === 'string' && body.download_url) ||
      (typeof body.url === 'string' && body.url) ||
      (nested && typeof nested.download_url === 'string' && nested.download_url) ||
      (nested && typeof nested.url === 'string' && nested.url) ||
      '';

    if (targetUrl) {
      triggerDownload(targetUrl, defaultFilename);
      return { ok: true, filename: defaultFilename };
    }

    return {
      ok: false,
      status: typeof body.status_code === 'number' ? body.status_code : 404,
      code: typeof body.error === 'string' ? body.error : 'app_release_not_found',
      message:
        typeof body.message === 'string' && body.message.trim()
          ? body.message.trim()
          : 'Windows ilovasi hali serverga yuklanmagan',
    };
  }

  const filename = parseDownloadFilename(
    res.headers?.get?.('content-disposition'),
    defaultFilename
  );
  try {
    controller.abort();
  } catch {
    // ignore
  }
  triggerDownload(endpointUrl, filename);
  return { ok: true, filename };
}
