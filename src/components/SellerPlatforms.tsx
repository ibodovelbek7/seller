import React, { useEffect, useState } from 'react';
import { apiDirect } from '../services/apiClient';

type AppLinks = {
  seller_app?: { play_store?: string; app_store?: string; apk_url?: string };
  bots?: { seller_bot?: string };
};

function https(value?: string) {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch { /* Ignore invalid settings. */ }
  return '';
}

export function SellerPlatforms() {
  const [links, setLinks] = useState<AppLinks>({});
  useEffect(() => {
    const controller = new AbortController();
    apiDirect<AppLinks>('/api/v1/auth/app-links', { skipAuth: true, signal: controller.signal })
      .then(data => setLinks(data || {}))
      .catch(() => { /* Keep the default destinations when offline. */ });
    return () => controller.abort();
  }, []);
  const app = links.seller_app;
  const destinations = [
    ['Sotuvchi web paneli', 'https://seller.olibkel.app'],
    ['Android · Google Play', https(app?.play_store) || 'https://play.google.com/store/apps/details?id=seller.ibodov.uz.seller_app'],
    ['iOS · App Store', https(app?.app_store)],
    ['Android · APK', https(app?.apk_url)],
    ['Windows uchun yuklash (.exe)', 'https://api.olibkel.app/api/v1/auth/app-download/seller_windows'],
    ['Telegram bot', https(links.bots?.seller_bot) || 'https://t.me/uzride_sellerbot'],
    ['Xodimlar paneli', 'https://worker.olibkel.app'],
  ];
  return (
    <details className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 p-4 shadow-xs">
      <summary className="cursor-pointer font-bold text-sm">Sotuvchi platformalari</summary>
      <div className="grid sm:grid-cols-2 gap-3 mt-3">
        {destinations.map(([label, url]) => url && (
          <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="rounded-xl p-3 bg-surface-container-low dark:bg-slate-800">
            <span className="font-semibold text-sm text-primary">{label} ↗</span>
            <span className="block text-xs break-all mt-1">{url}</span>
          </a>
        ))}
      </div>
    </details>
  );
}
