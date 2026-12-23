import React, { useEffect, useRef, useState } from 'react';
import { getCurrentPoint, loadYandexMaps, type GeoPoint, type YMapInstance } from '../utils/yandexMaps';

const DEFAULT_CENTER: GeoPoint = { lat: 39.77, lng: 64.42 };
const PLACE_ZOOM = 17;

interface LocationPickerProps {
  initial: GeoPoint | null;
  onClose: () => void;
  onConfirm: (point: GeoPoint) => void;
}

/**
 * Yandex map under a fixed centre pin: dragging the map picks the point.
 * Without an initial point the map starts from the current location.
 */
export function LocationPicker({ initial, onClose, onConfirm }: LocationPickerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<YMapInstance | null>(null);
  const start = useRef(initial);
  const moved = useRef(false);
  const [point, setPoint] = useState<GeoPoint | null>(initial);
  const [mapState, setMapState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  async function locate(keepUserPoint: boolean) {
    setLocating(true);
    setNotice('');
    try {
      const current = await getCurrentPoint();
      if (!map.current || (keepUserPoint && moved.current)) return;
      await map.current.setCenter([current.lat, current.lng], PLACE_ZOOM);
      setPoint(current);
    } catch {
      setNotice('Joylashuv aniqlanmadi. Brauzerda ruxsat bering yoki xaritani surib belgilang.');
    } finally {
      setLocating(false);
    }
  }

  useEffect(() => {
    let live = true;
    setMapState('loading');
    loadYandexMaps()
      .then((ymaps) => {
        if (!live || !container.current) return;
        const center = start.current ?? DEFAULT_CENTER;
        const instance = new ymaps.Map(
          container.current,
          { center: [center.lat, center.lng], zoom: start.current ? PLACE_ZOOM : 12, controls: ['zoomControl', 'typeSelector'] },
          { suppressMapOpenBlock: true }
        );
        instance.events.add('boundschange', () => {
          if (!moved.current) return;
          const [lat, lng] = instance.getCenter();
          setPoint({ lat, lng });
        });
        map.current = instance;
        setMapState('ready');
        if (!start.current) void locate(true);
      })
      .catch(() => { if (live) setMapState('failed'); });
    return () => {
      live = false;
      map.current?.destroy();
      map.current = null;
    };
  }, [attempt]);

  const markMoved = () => { moved.current = true; };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="location-picker-title"
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }}
      className="m-auto w-[96vw] max-w-3xl max-h-[96dvh] rounded-3xl bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white shadow-xl backdrop:bg-black/50"
    >
      <header className="flex items-center justify-between px-5 py-4">
        <div>
          <h2 id="location-picker-title" className="text-lg font-bold">Joylashuvni belgilang</h2>
          <p className="text-xs text-on-surface-variant dark:text-slate-400">Xaritani suring: belgi turgan nuqta tanlanadi</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Yopish" className="material-symbols-outlined p-1 cursor-pointer">close</button>
      </header>
      <div className="relative h-[60dvh] bg-surface-container dark:bg-slate-800">
        <div ref={container} className="absolute inset-0" onPointerDownCapture={markMoved} onWheelCapture={markMoved} onKeyDownCapture={markMoved} />
        {mapState === 'ready' && (
          <>
            <span aria-hidden="true" className="material-symbols-outlined pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[92%] text-[48px]! text-error drop-shadow-md [font-variation-settings:'FILL'_1]">location_on</span>
            <button
              type="button"
              disabled={locating}
              onClick={() => void locate(false)}
              className="absolute bottom-10 right-3 flex items-center gap-2 rounded-xl bg-white px-3 py-2.5 text-sm font-semibold text-primary shadow-md disabled:opacity-60 cursor-pointer"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[20px]">my_location</span>
              {locating ? 'Aniqlanmoqda…' : 'Mening joylashuvim'}
            </button>
          </>
        )}
        {mapState === 'loading' && <p role="status" className="absolute inset-0 grid place-items-center text-sm">Xarita yuklanmoqda…</p>}
        {mapState === 'failed' && (
          <div role="alert" className="absolute inset-0 grid place-content-center gap-2 text-center text-sm">
            <p>Yandex xaritasi yuklanmadi.</p>
            <button type="button" className="font-bold text-primary cursor-pointer" onClick={() => setAttempt((n) => n + 1)}>Qayta urinish</button>
          </div>
        )}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="min-w-0 text-sm">
          <p className="font-semibold tabular-nums">{point ? `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}` : 'Nuqta tanlanmagan'}</p>
          {notice && <p role="alert" className="text-xs text-error">{notice}</p>}
        </div>
        <button
          type="button"
          disabled={!point || mapState !== 'ready'}
          onClick={() => point && onConfirm({ lat: Number(point.lat.toFixed(6)), lng: Number(point.lng.toFixed(6)) })}
          className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-on-primary disabled:opacity-50 cursor-pointer"
        >
          Shu nuqtani tanlash
        </button>
      </footer>
    </dialog>
  );
}
