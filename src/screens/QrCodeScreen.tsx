import React, { useRef } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';

export const QrCodeScreen: React.FC = () => {
  const { stores, selectedStoreId, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const svgRef = useRef<SVGSVGElement | null>(null);

  const storeUrl = `https://olibkel.uz/store/${store.slug}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(storeUrl);
    } catch {
      // Fallback ignored
    }
    showToast('Havola xotiraga nusxalandi!', 'check_circle');
  };

  const downloadPng = () => {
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
                  {store.name}
                </h2>
                <span className="text-[11px] font-mono text-outline dark:text-slate-400">
                  ID: {store.code}
                </span>
              </div>
            </div>
            <div className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold shrink-0 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              <span>{store.category.split('&')[0].trim()}</span>
            </div>
          </div>

          {/* High-Density SVG QR Frame */}
          <div className="relative p-4 bg-white rounded-2xl shadow-sm mt-1 flex flex-col items-center justify-center">
            <svg ref={svgRef} className="w-64 h-64" fill="currentColor" viewBox="0 0 200 200">
              {/* Top-Left */}
              <rect fill="#006948" height="50" rx="8" width="50" x="10" y="10" />
              <rect fill="#ffffff" height="34" rx="4" width="34" x="18" y="18" />
              <rect fill="#006948" height="20" rx="3" width="20" x="25" y="25" />
              {/* Top-Right */}
              <rect fill="#006948" height="50" rx="8" width="50" x="140" y="10" />
              <rect fill="#ffffff" height="34" rx="4" width="34" x="148" y="18" />
              <rect fill="#006948" height="20" rx="3" width="20" x="155" y="25" />
              {/* Bottom-Left */}
              <rect fill="#006948" height="50" rx="8" width="50" x="10" y="140" />
              <rect fill="#ffffff" height="34" rx="4" width="34" x="18" y="148" />
              <rect fill="#006948" height="20" rx="3" width="20" x="25" y="155" />
              {/* Timing Patterns */}
              {[68, 78, 88, 98, 108, 118, 128].map((cx) => (
                <circle key={`tx-${cx}`} cx={cx} cy="20" fill="#151c27" r="3" />
              ))}
              {[68, 78, 88, 98, 108, 118, 128].map((cy) => (
                <circle key={`ty-${cy}`} cx="20" cy={cy} fill="#151c27" r="3" />
              ))}
              {/* Dense QR Matrices */}
              <rect fill="#151c27" height="15" rx="2" width="7" x="68" y="32" />
              <rect fill="#151c27" height="7" rx="2" width="16" x="80" y="32" />
              <rect fill="#151c27" height="8" rx="2" width="8" x="102" y="32" />
              <rect fill="#151c27" height="7" rx="2" width="15" x="115" y="32" />
              <rect fill="#151c27" height="7" rx="2" width="14" x="68" y="52" />
              <rect fill="#151c27" height="14" rx="2" width="8" x="88" y="45" />
              <rect fill="#151c27" height="7" rx="2" width="22" x="100" y="45" />
              <rect fill="#151c27" height="14" rx="2" width="7" x="126" y="45" />
              <rect fill="#151c27" height="7" rx="2" width="14" x="32" y="68" />
              <rect fill="#151c27" height="14" rx="2" width="7" x="52" y="68" />
              <rect fill="#151c27" height="8" rx="2" width="8" x="65" y="68" />
              <rect fill="#151c27" height="7" rx="2" width="15" x="140" y="68" />
              <rect fill="#151c27" height="15" rx="2" width="8" x="160" y="68" />
              <rect fill="#151c27" height="7" rx="2" width="14" x="175" y="68" />
              {/* Center Emblem Housing */}
              <rect fill="#ffffff" height="52" rx="14" width="52" x="74" y="74" />
              <rect fill="#006948" height="44" rx="10" width="44" x="78" y="78" />
              <path
                d="M93 88h14v2h-14zm-2 4h18v14a2 2 0 01-2 2H93a2 2 0 01-2-2V92zm7 4a3 3 0 00-3 3h2a1 1 0 012 0 1 1 0 012 0h2a3 3 0 00-3-3z"
                fill="#ffffff"
              />
              {/* Bottom Matrices */}
              <rect fill="#151c27" height="14" rx="2" width="7" x="68" y="140" />
              <rect fill="#151c27" height="7" rx="2" width="14" x="80" y="140" />
              <rect fill="#151c27" height="7" rx="2" width="22" x="100" y="132" />
              <rect fill="#151c27" height="15" rx="2" width="8" x="126" y="132" />
              <rect fill="#151c27" height="7" rx="2" width="14" x="68" y="160" />
              <rect fill="#151c27" height="15" rx="2" width="8" x="86" y="152" />
              <rect fill="#151c27" height="8" rx="2" width="15" x="98" y="148" />
              <rect fill="#151c27" height="7" rx="2" width="14" x="118" y="148" />
              <rect fill="#151c27" height="7" rx="2" width="15" x="140" y="140" />
              <rect fill="#151c27" height="14" rx="2" width="7" x="160" y="140" />
              <rect fill="#151c27" height="7" rx="2" width="16" x="172" y="140" />
              <rect fill="#151c27" height="20" rx="2" width="7" x="140" y="160" />
              <rect fill="#151c27" height="7" rx="2" width="14" x="152" y="160" />
              <rect fill="#151c27" height="8" rx="2" width="18" x="170" y="152" />
              <rect fill="#151c27" height="14" rx="2" width="8" x="170" y="168" />
              <rect fill="#151c27" height="8" rx="2" width="8" x="182" y="168" />
            </svg>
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
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col gap-2">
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
                onClick={copyLink}
                className="h-9 px-3.5 bg-primary-container text-on-primary-container hover:bg-primary transition-all rounded-md text-xs font-semibold flex items-center gap-1 active:scale-95 shadow-sm cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">content_copy</span>
                <span>Nusxalash</span>
              </button>
            </div>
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
                <div className="w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0 text-[16px]">
                  🪧
                </div>
                <div>
                  <h4 className="text-xs font-bold text-on-surface dark:text-white">
                    Stollar ustiga joylashtiring
                  </h4>
                  <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                    Stol ustiga teyp (stiker) qilib yopishtiring — ofitsiantni kutmasdan menyu ochiladi.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low dark:bg-slate-800">
                <div className="w-8 h-8 rounded-full bg-primary-fixed text-on-primary-fixed flex items-center justify-center shrink-0 text-[16px]">
                  🚪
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
                <div className="w-8 h-8 rounded-full bg-tertiary-fixed text-on-tertiary-fixed flex items-center justify-center shrink-0 text-[16px]">
                  📱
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
