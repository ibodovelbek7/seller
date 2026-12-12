import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const UPSTREAM_ORIGIN = (process.env.API_UPSTREAM_URL || 'https://api.olibkel.app')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/api\/v1$/i, '')
  .replace(/\/api$/i, '');

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'origin',
  'referer',
  'content-length',
]);

async function proxyApiRequest(req: Request, res: Response): Promise<void> {
  const upstreamUrl = `${UPSTREAM_ORIGIN}${req.originalUrl}`;

  const forwardHeaders: Record<string, string> = {};
  for (const [key, value] of Object.entries(req.headers)) {
    const lower = key.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(lower) || value === undefined) continue;
    forwardHeaders[key] = Array.isArray(value) ? value.join(', ') : value;
  }

  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) {
      controller.abort();
    }
  });

  const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());

  try {
    const fetchInit: RequestInit & { duplex?: 'half' } = {
      method: req.method,
      headers: forwardHeaders,
      redirect: 'manual',
      signal: controller.signal,
    };

    if (hasBody) {
      fetchInit.body = Readable.toWeb(req) as unknown as BodyInit;
      fetchInit.duplex = 'half';
    }

    const upstreamRes = await fetch(upstreamUrl, fetchInit);

    res.status(upstreamRes.status);
    upstreamRes.headers.forEach((val, key) => {
      const lower = key.toLowerCase();
      if (
        lower === 'transfer-encoding' ||
        lower === 'content-encoding' ||
        lower === 'content-length' ||
        lower === 'connection'
      ) {
        return;
      }
      res.setHeader(key, val);
    });

    const contentType = upstreamRes.headers.get('content-type') || '';
    if (contentType.includes('text/event-stream')) {
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();
    }

    if (!upstreamRes.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(
      upstreamRes.body as unknown as import('node:stream/web').ReadableStream
    );
    nodeStream.on('error', () => {
      if (!res.writableEnded) res.end();
    });
    nodeStream.pipe(res);
  } catch (err: unknown) {
    if (controller.signal.aborted || res.headersSent) {
      if (!res.writableEnded) res.end();
      return;
    }
    const message =
      err instanceof Error ? err.message : 'Upstream API serverga ulanib bo‘lmadi';
    res.status(502).json({
      success: false,
      error: {
        code: 'UPSTREAM_UNAVAILABLE',
        message: `OlibKel API bilan bog‘lanishda xatolik: ${message}`,
      },
    });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');

  app.get('/healthz', (_req, res) => {
    res.json({ ok: true, upstream: UPSTREAM_ORIGIN });
  });

  // Forward all /api/* requests directly to OlibKel production API without CORS issues
  app.use('/api', (req, res) => {
    void proxyApiRequest(req, res);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OlibKel Seller server listening on http://0.0.0.0:${PORT} -> ${UPSTREAM_ORIGIN}`);
  });
}

void startServer();
