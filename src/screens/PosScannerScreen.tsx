import { InlineBarcodeCamera } from '../components/BarcodeCamera';
import React, { useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PosStepBar } from '../components/PosStepBar';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { roundQuantity } from '../utils/orderItems';
import { ApiClientError, getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import { posApi } from '../services/posApi';

interface ScannedDetails {
  barcode: string;
  stockQty: number | null;
  unit: string;
  imageUrl: string | null;
}

let audio: AudioContext | null = null;

function beep(ok: boolean) {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = ok ? 1200 : 300;
    volume.gain.value = 0.15;
    tone.connect(volume).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + (ok ? 0.12 : 0.3));
  } catch {
    // Sound is optional; the list and notices still show the result.
  }
}

export const PosScannerScreen: React.FC = () => {
  const {
    stores,
    products,
    posCatalog,
    posCurrentShift,
    selectedStoreId,
    posCart,
    posDiscount,
    addPosCartItem,
    updatePosCartQty,
    removePosCartItem,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId);
  const isShiftOpen = Boolean(posCurrentShift?.is_open);

  const [soundOn, setSoundOn] = useState(true);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupNotice, setLookupNotice] = useState<string | null>(null);
  const [scannedDetails, setScannedDetails] = useState<Record<string, ScannedDetails>>({});
  // Product ids, most recently scanned first.
  const [scanOrder, setScanOrder] = useState<string[]>([]);

  const cartItemCount = roundQuantity(posCart.reduce((acc, item) => acc + item.qty, 0));
  const cartSubtotal = posCart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
  const cartTotal = Math.max(0, cartSubtotal - Math.min(cartSubtotal, posDiscount));

  const scanRank = (id: string) => {
    const index = scanOrder.indexOf(id);
    return index === -1 ? scanOrder.length : index;
  };
  const scannedItems = [...posCart].reverse().sort((a, b) => scanRank(a.productId) - scanRank(b.productId));

  const lookupAndAdd = async (code: string) => {
    if (!store || !isShiftOpen) {
      showToast('Avval kassa smenasini oching', 'lock');
      return;
    }

    // A notice stays until dismissed: the next scan must not hide a product that was not added.
    const fail = (message: string) => {
      setLookupNotice(message);
      if (soundOn) beep(false);
    };
    try {
      const { item } = await posApi.lookupBarcode(store.id, code);
      if (!mounted.current) return;
      if (!item || item.barcode?.trim() !== code) {
        fail(`“${code}” shtrix-kodi bo‘yicha mahsulot topilmadi.`);
        return;
      }
      const id = String(item.id);
      // The cart may have changed while the request was running.
      const added = latest.current.addPosCartItem(id, 1, {
        name: item.name,
        price: Number(item.price),
        sku: item.sku || undefined,
        stock: item.stock_qty ?? undefined,
      });
      if (soundOn) beep(added);
      if (!added) return;
      setScannedDetails((prev) => ({
        ...prev,
        [id]: {
          barcode: code,
          stockQty: item.stock_qty,
          unit: item.unit || 'dona',
          imageUrl: resolveMediaUrl(item.image_url),
        },
      }));
      setScanOrder((prev) => [id, ...prev.filter((other) => other !== id)]);
    } catch (err) {
      if (!mounted.current) return;
      if (err instanceof ApiClientError && err.status === 409) {
        fail('Bir nechta mahsulotda bir xil shtrix-kod topildi. Tezkor qidiruvdan keraklisini tanlang.');
      } else if (err instanceof ApiClientError && err.status === 404) {
        fail(`“${code}” shtrix-kodi bo‘yicha mahsulot topilmadi.`);
      } else {
        fail(getReadableErrorMessage(err, 'Shtrix-kod tekshiruvida xatolik'));
      }
    }
  };

  const latest = useRef({ addPosCartItem, lookupAndAdd });
  latest.current = { addPosCartItem, lookupAndAdd };
  const mounted = useRef(true);
  const queue = useRef<string[]>([]);
  const processing = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queue.current = [];
    };
  }, []);

  // Codes are looked up one at a time, so a quick second scan waits instead of being dropped.
  const enqueueCode = async (codeRaw: string) => {
    const code = codeRaw.trim();
    if (!code) return;
    queue.current.push(code);
    if (processing.current) return;
    processing.current = true;
    setLookingUp(true);
    while (queue.current.length > 0) {
      await latest.current.lookupAndAdd(queue.current.shift()!);
    }
    processing.current = false;
    setLookingUp(false);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void enqueueCode(barcodeInput);
    setBarcodeInput('');
  };

  return (
    <AppShell
      mode="stack"
      title="Shtrix-kod skaneri"
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Ovozli signal"
            onClick={() => setSoundOn((v) => !v)}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              soundOn
                ? 'bg-secondary-container text-primary'
                : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">
              {soundOn ? 'volume_up' : 'volume_off'}
            </span>
          </button>
        </div>
      }
    >
      <div className="max-w-2xl mx-auto flex flex-col gap-4 pb-28">
        <PosStepBar currentStep={2} shiftOpen={isShiftOpen} cartCount={cartItemCount} />

        {/* Always-on camera: stays under the header while the list scrolls */}
        <div className="sticky top-[calc(4.5rem+env(safe-area-inset-top))] z-30">
          {isShiftOpen ? (
            <InlineBarcodeCamera onCode={(code) => void enqueueCode(code)} />
          ) : (
            <div className="rounded-2xl bg-slate-950 text-white p-6 flex flex-col items-center gap-3 text-center">
              <span className="material-symbols-outlined text-[32px]">lock</span>
              <p className="text-sm font-semibold">Skanerlash uchun avval kassa smenasini oching</p>
              <button
                type="button"
                onClick={() => navigate('pos-shift')}
                className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Smenani ochish
              </button>
            </div>
          )}
        </div>

        {/* Real Barcode Input for USB / Bluetooth Scanner or Manual Entry */}
        <form
          onSubmit={handleManualSubmit}
          className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3.5 border border-surface-container/60 dark:border-slate-800 flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[20px] text-primary shrink-0">
            barcode
          </span>
          <input
            type="text"
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            placeholder="Shtrix-kodni skanerlang yoki raqamni kiriting (masalan: 478001234001)..."
            className="min-w-0 flex-1 h-10 px-2.5 bg-transparent text-sm font-mono focus:outline-none"
          />
          <button
            type="submit"
            disabled={!barcodeInput.trim()}
            className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
          >
            {lookingUp ? 'Izlash...' : 'Qo‘shish'}
          </button>
        </form>

        {lookupNotice && (
          <div className="p-3.5 rounded-2xl bg-error-container/50 border border-error/30 text-error text-xs font-semibold flex items-center justify-between gap-3">
            <span className="flex-1">{lookupNotice}</span>
            <button
              type="button"
              onClick={() => navigate('pos-search')}
              className="px-2.5 py-1 rounded-lg bg-error text-on-error text-[11px] font-bold shrink-0 cursor-pointer"
            >
              Qidiruv
            </button>
            <button
              type="button"
              aria-label="Xabarni yopish"
              onClick={() => setLookupNotice(null)}
              className="w-8 h-8 shrink-0 flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        )}

        {/* Scanned products: every scan stays here until removed */}
        <section aria-label="Skanerlangan mahsulotlar" className="space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-sm font-bold text-on-surface dark:text-white">Skanerlangan mahsulotlar</h2>
            <span className="text-[11px] text-outline tabular-nums">{posCart.length} xil · {cartItemCount} dona</span>
          </div>
          {scannedItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-surface-container-highest dark:border-slate-700 bg-surface-container-lowest dark:bg-slate-900 p-6 text-center text-xs text-outline">
              Hali mahsulot yo‘q. Shtrix-kodni kameraga tuting.
            </div>
          ) : (
            <ul className="space-y-2">
              {scannedItems.map((item) => {
                const details = scannedDetails[item.productId];
                const catalogItem = posCatalog.find((p) => String(p.id) === item.productId);
                const product = products.find((p) => p.id === item.productId);
                const stockQty = details ? details.stockQty : catalogItem?.stock_qty ?? null;
                const barcode = details?.barcode || catalogItem?.barcode || product?.barcode;
                const isLatest = item.productId === scanOrder[0];
                return (
                  <li
                    key={item.productId}
                    className={`rounded-2xl p-3 border bg-surface-container-lowest dark:bg-slate-900 flex items-center gap-3 ${
                      isLatest
                        ? 'border-primary ring-2 ring-primary/15'
                        : 'border-surface-container/70 dark:border-slate-800'
                    }`}
                  >
                    <SafeImage
                      src={details?.imageUrl || resolveMediaUrl(catalogItem?.image_url) || product?.images[0]}
                      alt={item.name}
                      className="w-12 h-12 rounded-xl object-cover shrink-0 bg-surface-container-low"
                      fallbackIcon="inventory_2"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-on-surface dark:text-white line-clamp-2">{item.name}</div>
                      <div className="text-xs font-extrabold text-primary dark:text-emerald-400 tabular-nums">
                        {formatSum(item.qty * item.unitPrice)} so‘m
                      </div>
                      <div className="text-[11px] text-outline tabular-nums truncate">
                        {[
                          barcode,
                          stockQty !== null && `Omborda: ${stockQty} ${details?.unit || catalogItem?.unit || 'dona'}`,
                        ].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`${item.name}: kamaytirish`}
                        onClick={() => updatePosCartQty(item.productId, -1)}
                        className="w-9 h-9 rounded-xl bg-surface-container dark:bg-slate-800 font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-xs font-bold tabular-nums">{item.qty}</span>
                      <button
                        type="button"
                        aria-label={`${item.name}: ko‘paytirish`}
                        onClick={() =>
                          addPosCartItem(item.productId, 1, {
                            name: item.name,
                            price: item.unitPrice,
                            sku: item.sku,
                            stock: stockQty ?? undefined,
                          })
                        }
                        className="w-9 h-9 rounded-xl bg-primary text-on-primary font-bold cursor-pointer"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        aria-label={`${item.name}: o‘chirish`}
                        onClick={() => removePosCartItem(item.productId)}
                        className="w-9 h-9 rounded-xl text-error hover:bg-error-container/60 flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Manual Code Search Action */}
        <button
          type="button"
          onClick={() => navigate('pos-search')}
          className="h-11 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold text-on-surface dark:text-white flex items-center justify-center gap-2 hover:bg-surface-container-low transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-primary">keyboard</span>
          <span>Nomi bo‘yicha qidirish (Tezkor qidiruv)</span>
        </button>
      </div>

      {/* Bottom Sticky Cart Bar */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-outline">
              Savatcha · {cartItemCount} ta mahsulot
            </div>
            <div className="text-base font-extrabold text-on-surface dark:text-white tabular-nums">
              {formatSum(cartTotal)} so‘m
            </div>
          </div>
          <button
            type="button"
            disabled={posCart.length === 0}
            onClick={() => navigate('pos-cart')}
            className="h-11 px-5 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Savatchaga o‘tish</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
