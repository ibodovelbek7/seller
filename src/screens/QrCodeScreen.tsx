import React, { useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { StoreQrDto, storesApi } from '../services/storesApi';

export const QrCodeScreen: React.FC = () => {
  const { stores, selectedStoreId, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [qrData, setQrData] = useState<StoreQrDto | null>(null);
  const [loadingQr, setLoadingQr] = useState(false);

  useEffect(() => {
    if (!store?.id) return;
    let cancelled = false;
    setLoadingQr(true);
    storesApi
      .getStoreQr(store.id)
      .then((res) => {
        if (!cancelled) setQrData(res);
      })
      .catch(() => {
        if (!cancelled) setQrData(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingQr(false);
      });
    return () => {
      cancelled = true;
    };
  }, [store?.id]);

  if (!store) {
    return (
      <AppShell mode="stack" title="Do‘kon QR Kodi">
        <div className="p-6 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 text-center text-sm text-outline">
          Do‘kon ma’lumotlari yuklanmoqda...
        </div>
      </AppShell>
    );
  }

  const storeUrl =
    qrData?.primary_link ||
    qrData?.web_link ||
    `https://olibkel.app/store/${qrData?.store_slug || store.slug}`;

  const copyLink = async (link = storeUrl) => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Fallback ignored
    }
    showToast('Havola xotiraga nusxalandi!', 'check_circle');
  };

  const downloadPng = () => {
    if (qrData?.qr_code_base64) {
      const link = document.createElement('a');
      link.href = qrData.qr_code_base64;
      link.download = `${qrData.store_slug || store.slug}-qr.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast('QR Kod muvaffaqiyatli saqlandi!', 'download');
      return;
    }

    const svg = svgRef.current;
    if (!svg) return;
    const serializer = new XMLSerializer();
    const svgStr = serializer.serializeToString(svg);
    const img = new Image();
    const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 800;
      canvas.height = 800;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 800, 800);
        ctx.drawImage(img, 40, 40, 720, 720);
        const pngUrl = canvas.toDataURL('image/png');
        const link = document.createElement('a');
        link.href = pngUrl;
        link.download = `${store.slug}-qr.png`;
        link.click();
      }
      URL.revokeObjectURL(url);
      showToast('QR Kod muvaffaqiyatli saqlandi!', 'download');
    };
    img.src = url;
  };

  const shareQr = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${store.name} menyusi`,
          text: 'Bizning do‘kon menyusini OlibKel orqali ko‘ring va tezkor buyurtma bering:',
          url: storeUrl,
        });
        return;
      } catch {
        // user cancelled or unavailable
      }
    }
    await copyLink();
  };

  return (
    <AppShell mode="stack" title="Do‘kon QR Kodi">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pb-10">
        {/* Left Column: QR Card */}
        <div className="lg:col-span-6 relative bg-surface-container-lowest dark:bg-slate-900 rounded-2xl shadow-md overflow-hidden p-5 flex flex-col items-center border border-surface-container/60 dark:border-slate-800">
          <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-24 bg-primary-fixed/40 rounded-full blur-2xl pointer-events-none" />

          {/* Merchant Header inside Card */}
          <div className="w-full flex items-center justify-between pb-4 gap-2 relative z-10">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-primary-container text-on-primary-container flex items-center justify-center shadow-sm shrink-0">
                <span className="material-symbols-outlined material-symbols-filled text-[20px]">
                  storefront
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <h2 className="text-sm font-bold text-on-surface dark:text-white truncate">
                  {qrData?.store_name || store.name}
                </h2>
                <span className="text-[11px] font-mono text-outline dark:text-slate-400">
                  ID: {store.code}
                </span>
              </div>
            </div>
            <div className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold shrink-0 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              <span>{(store.category || 'Do‘kon').split('&')[0].trim()}</span>
            </div>
          </div>

          {/* Real Backend QR Image (with clean loading/fallback) */}
          <div className="relative p-4 bg-white rounded-2xl shadow-sm mt-1 flex flex-col items-center justify-center">
            {loadingQr ? (
              <div className="w-64 h-64 rounded-xl bg-slate-100 animate-pulse flex items-center justify-center">
                <span className="material-symbols-outlined text-primary text-[32px] animate-spin">
                  progress_activity
                </span>
              </div>
            ) : qrData?.qr_code_base64 ? (
              <img
                src={qrData.qr_code_base64}
                alt={`${store.name} QR kodi`}
                className="w-64 h-64 object-contain"
              />
            ) : (
              <svg ref={svgRef} className="w-64 h-64" fill="currentColor" viewBox="0 0 200 200">
                <rect fill="#006948" height="50" rx="8" width="50" x="10" y="10" />
                <rect fill="#ffffff" height="34" rx="4" width="34" x="18" y="18" />
                <rect fill="#006948" height="20" rx="3" width="20" x="25" y="25" />
                <rect fill="#006948" height="50" rx="8" width="50" x="140" y="10" />
                <rect fill="#ffffff" height="34" rx="4" width="34" x="148" y="18" />
                <rect fill="#006948" height="20" rx="3" width="20" x="155" y="25" />
                <rect fill="#006948" height="50" rx="8" width="50" x="10" y="140" />
                <rect fill="#ffffff" height="34" rx="4" width="34" x="18" y="148" />
                <rect fill="#006948" height="20" rx="3" width="20" x="25" y="155" />
                <rect fill="#ffffff" height="52" rx="14" width="52" x="74" y="74" />
                <rect fill="#006948" height="44" rx="10" width="44" x="78" y="78" />
              </svg>
            )}
            <span className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-primary/40 rounded-tl" />
            <span className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-primary/40 rounded-tr" />
            <span className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-primary/40 rounded-bl" />
            <span className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-primary/40 rounded-br" />
          </div>

          <div className="mt-4 text-center max-w-xs">
            <p className="text-xs text-on-surface-variant dark:text-slate-400 leading-relaxed">
              Mijozlar telefon kamerasini ushbu kodga qaratib, to‘g‘ridan-to‘g‘ri menyuni ko‘rishlari va buyurtma berishlari mumkin
            </p>
          </div>
        </div>

        {/* Right Column: Link, Tips & Actions */}
        <div className="lg:col-span-6 flex flex-col gap-4">
          {/* Store Direct Public Link */}
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col gap-2.5">
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined material-symbols-filled text-[18px] text-primary">
                link
              </span>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Do‘koningizning to‘g‘ridan-to‘g‘ri havolasi
              </h3>
            </div>
            <div className="flex items-center gap-2 bg-surface-container-low dark:bg-slate-800 rounded-lg p-1.5 pl-3">
              <input
                type="text"
                readOnly
                value={storeUrl}
                className="bg-transparent text-xs text-on-surface dark:text-slate-200 flex-1 outline-none truncate font-mono select-all"
              />
              <button
                type="button"
                onClick={() => copyLink(storeUrl)}
                className="h-9 px-3.5 bg-primary-container text-on-primary-container hover:bg-primary transition-all rounded-md text-xs font-semibold flex items-center gap-1 active:scale-95 shadow-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">content_copy</span>
                <span>Nusxalash</span>
              </button>
            </div>

            {qrData?.telegram_link && qrData.telegram_link !== storeUrl && (
              <div className="flex items-center justify-between gap-2 bg-surface-container-low dark:bg-slate-800 rounded-lg px-3 py-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-outline">
                    Telegram Mini App havolasi
                  </div>
                  <div className="text-xs font-mono text-on-surface dark:text-slate-200 truncate">
                    {qrData.telegram_link}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyLink(qrData.telegram_link!)}
                  className="px-2.5 py-1.5 rounded-md bg-surface-container-high dark:bg-slate-700 text-xs font-semibold cursor-pointer shrink-0"
                >
                  Nusxalash
                </button>
              </div>
            )}
          </div>

          {/* Merchandising Tips */}
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col gap-3">
            <h3 className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[20px] text-tertiary">
                tips_and_updates
              </span>
              Ko‘proq buyurtma olish uchun maslahatlar
            </h3>

            <div className="flex flex-col gap-2">
              <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low dark:bg-slate-800">
                <div className="w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">table_restaurant</span>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-on-surface dark:text-white">
                    Stollar ustiga joylashtiring
                  </h4>
                  <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                    Peshtaxta yoki kirish eshigiga yopishtiring, mijoz skanerlasa do‘kon sahifasi ochiladi.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low dark:bg-slate-800">
                <div className="w-8 h-8 rounded-full bg-primary-fixed text-on-primary-fixed flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">point_of_sale</span>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-on-surface dark:text-white">
                    Eshik va kassa yoniga iling
                  </h4>
                  <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                    Do‘kon eshigiga va kassa yoniga joylashtiring, navbatda turganlar oldindan tanlasin.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low dark:bg-slate-800">
                <div className="w-8 h-8 rounded-full bg-tertiary-fixed text-on-tertiary-fixed flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px]">share</span>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-on-surface dark:text-white">
                    Ijtimoiy tarmoqlarda ulashing
                  </h4>
                  <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                    Telegram kanal va Instagram stories’da ulashing — onlayn yetkazib berish oqimini oshiradi.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={downloadPng}
              className="w-full h-12 bg-primary hover:bg-primary-container text-on-primary rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">download</span>
              <span>QR Kodni rasm sifatida saqlash (PNG)</span>
            </button>

            <button
              type="button"
              onClick={shareQr}
              className="w-full h-12 bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-sm hover:bg-surface-container-high transition-colors active:scale-[0.98] border border-surface-container dark:border-slate-800 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px] text-primary">share</span>
              <span>QR Kodni ulashish (Telegram, WhatsApp)</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full h-11 bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-white rounded-xl text-sm font-medium flex items-center justify-center gap-2 hover:bg-surface-container-highest transition-colors active:scale-[0.98] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">print</span>
              <span>A4 formatda chop etishga tayyorlash</span>
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
