import assert from 'node:assert/strict';
import test from 'node:test';
import { downloadAppRelease, parseDownloadFilename } from './appDownload';

test('parseDownloadFilename extracts filename and filename* safely', () => {
  assert.equal(
    parseDownloadFilename('attachment; filename="OlibKel-Seller-1.2.0.exe"'),
    'OlibKel-Seller-1.2.0.exe'
  );
  assert.equal(
    parseDownloadFilename("attachment; filename*=UTF-8''OlibKel%20Setup.msi"),
    'OlibKel Setup.msi'
  );
  assert.equal(
    parseDownloadFilename('attachment; filename="../evil/setup.exe"'),
    '..evilsetup.exe'
  );
  assert.equal(parseDownloadFilename(null), 'OlibKel-Seller-Setup.exe');
});

test('downloadAppRelease returns structured 404 when seller_windows release is absent', async () => {
  let triggered = false;
  const fakeFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({ success: false, error: 'app_release_not_found', status_code: 404 }),
      { status: 404, headers: { 'content-type': 'application/json' } }
    );

  const res = await downloadAppRelease('/api/v1/auth/app-download/seller_windows', {
    fetchImpl: fakeFetch,
    onTriggerDownload: () => {
      triggered = true;
    },
  });

  assert.equal(triggered, false);
  assert.deepEqual(res, {
    ok: false,
    status: 404,
    code: 'app_release_not_found',
    message: 'Windows ilovasi hali serverga yuklanmagan',
  });
});

test('downloadAppRelease triggers native download when installer binary is available (206)', async () => {
  const calls: Array<{ url: string; filename: string }> = [];
  const fakeFetch: typeof fetch = async () =>
    new Response(new Uint8Array([77, 90]), {
      status: 206,
      headers: {
        'content-type': 'application/octet-stream',
        'content-disposition': 'attachment; filename="OlibKel-Seller-2.0.exe"',
      },
    });

  const res = await downloadAppRelease('/api/v1/auth/app-download/seller_windows', {
    fetchImpl: fakeFetch,
    onTriggerDownload: (url, filename) => calls.push({ url, filename }),
  });

  assert.deepEqual(res, { ok: true, filename: 'OlibKel-Seller-2.0.exe' });
  assert.deepEqual(calls, [
    {
      url: '/api/v1/auth/app-download/seller_windows',
      filename: 'OlibKel-Seller-2.0.exe',
    },
  ]);
});

test('downloadAppRelease handles JSON download_url and opaque redirect responses', async () => {
  const calls: Array<{ url: string; filename: string }> = [];
  const jsonFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ download_url: 'https://cdn.olibkel.app/OlibKel.exe' }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });

  const jsonRes = await downloadAppRelease('/api/v1/auth/app-download/seller_windows', {
    fetchImpl: jsonFetch,
    onTriggerDownload: (url, filename) => calls.push({ url, filename }),
  });
  assert.equal(jsonRes.ok, true);
  assert.equal(calls[0]?.url, 'https://cdn.olibkel.app/OlibKel.exe');

  const redirectFetch: typeof fetch = async () =>
    ({
      type: 'opaqueredirect',
      status: 0,
      ok: false,
      headers: new Headers(),
    }) as Response;

  const redirRes = await downloadAppRelease('/api/v1/auth/app-download/seller_windows', {
    fetchImpl: redirectFetch,
    onTriggerDownload: (url, filename) => calls.push({ url, filename }),
  });
  assert.equal(redirRes.ok, true);
  assert.equal(calls[1]?.url, '/api/v1/auth/app-download/seller_windows');
});
