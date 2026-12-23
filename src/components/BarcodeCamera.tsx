import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

function cameraError(error: unknown) {
  const reason = String(error);
  if (/NotAllowed|Permission|SecurityError/i.test(reason)) {
    return 'Kamera ruxsati yopilgan. Brauzerning sayt sozlamalarida kameraga ruxsat bering va qayta urinib ko‘ring.';
  }
  if (/NotFound|DevicesNotFound|Overconstrained/i.test(reason)) return 'Kamera topilmadi. Qurilmani tekshiring.';
  if (/NotReadable|TrackStart/i.test(reason)) return 'Kamera band. Uni ishlatayotgan boshqa ilovani yoping.';
  return 'Kamera ochilmadi. Boshqa brauzerda urinib ko‘ring yoki kodni qo‘lda kiriting.';
}

/** Runs the camera reader inside the element with this id while `enabled`, reporting every decoded frame. */
function useBarcodeReader(id: string, enabled: boolean, onRead: (code: string) => void, fitToFrame = false) {
  const [status, setStatus] = useState('Kameraga ruxsat bering…');
  const [failed, setFailed] = useState(false);
  const read = useRef(onRead);
  read.current = onRead;
  // A restart waits for the previous session to release the camera and its DOM nodes.
  const released = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let starting = false;
    const host = document.getElementById(id)!;
    const previous = released.current;
    setFailed(false);
    setStatus('Kameraga ruxsat bering…');

    async function start() {
      await previous;
      if (disposed) return;
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setFailed(true);
        setStatus('Kamera uchun saytni HTTPS orqali Chrome yoki Safari brauzerida oching.');
        return;
      }
      const { Html5Qrcode } = await import('html5-qrcode');
      if (disposed) return;
      const reader = new Html5Qrcode(id);
      // Scan the full video width so long barcodes fit on narrow phones.
      const qrbox = fitToFrame
        ? (width: number, height: number) => ({
            width,
            height: Math.max(50, Math.min(height, host.parentElement?.clientHeight || height)),
          })
        : undefined;
      starting = true;
      await reader.start({ facingMode: 'environment' }, { fps: 10, qrbox }, (raw) => {
        const code = raw.trim();
        if (!disposed && code) read.current(code);
      }, () => {});
      starting = false;
      if (!disposed) setStatus('Shtrix-kodni to‘liq kadrga joylang.');
      return reader;
    }

    const started = start().catch(error => {
      starting = false;
      if (!disposed) {
        setFailed(true);
        setStatus(cameraError(error));
      }
    });
    return () => {
      disposed = true;
      // If permission arrives after closing, let play() settle before stopping it.
      const pending = starting;
      released.current = started.then(async reader => {
        try {
          const video = host.querySelector('video');
          if (pending && video && video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
            await new Promise<void>(resolve => {
              const timeout = window.setTimeout(resolve, 600);
              video.addEventListener('playing', () => {
                clearTimeout(timeout);
                resolve();
              }, { once: true });
            });
          }
          await reader?.stop();
        } catch {
          // Some browsers already stop playback when a tab is hidden.
        } finally {
          host.querySelectorAll('video').forEach(video => {
            if (video.srcObject instanceof MediaStream) video.srcObject.getTracks().forEach(track => track.stop());
          });
        }
      });
    };
  }, [id, enabled, fitToFrame]);

  return { status, failed };
}

function useReaderId() {
  return 'barcode-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
}

/** The same code counts again only after it has been out of the frame this long. */
const REPEAT_GAP_MS = 1500;

/** Camera that stays on the page and keeps scanning. Reports each code once per appearance in the frame. */
export function InlineBarcodeCamera({ onCode }: { onCode: (code: string) => void }) {
  const id = useReaderId();
  const [visible, setVisible] = useState(!document.hidden);
  const [stopped, setStopped] = useState(false);
  const lastSeen = useRef(new Map<string, number>());

  useEffect(() => {
    const change = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', change);
    return () => document.removeEventListener('visibilitychange', change);
  }, []);

  const { status, failed } = useBarcodeReader(id, visible && !stopped, code => {
    const now = Date.now();
    const seen = lastSeen.current.get(code);
    lastSeen.current.set(code, now);
    if (seen === undefined || now - seen > REPEAT_GAP_MS) onCode(code);
  }, true);

  const retry = () => {
    setStopped(true);
    window.setTimeout(() => setStopped(false), 0);
  };

  return (
    <section aria-label="Shtrix-kod kamerasi" className="overflow-hidden rounded-2xl bg-slate-950 text-white shadow-md">
      <div className="relative flex h-[30dvh] min-h-44 max-h-80 items-center justify-center overflow-hidden">
        <div id={id} className="w-full shrink-0" />
        {!failed && <div aria-hidden="true" className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 bg-red-500/80" />}
      </div>
      <div className="flex items-center gap-3 px-4 py-2.5">
        <p role="status" className="flex-1 text-xs">{status}</p>
        {failed && (
          <button type="button" onClick={retry} className="shrink-0 cursor-pointer rounded-lg bg-white/15 px-3 py-1.5 text-xs font-bold">
            Qayta urinish
          </button>
        )}
      </div>
    </section>
  );
}

/** One-shot scanner in a modal: closes itself after the first code. */
export function BarcodeCamera({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const id = useReaderId();
  const detected = useRef(false);
  const close = useRef(onClose);
  close.current = onClose;
  const { status } = useBarcodeReader(id, true, code => {
    if (detected.current) return;
    detected.current = true;
    onClose();
    onCode(code);
  });

  useEffect(() => {
    const keydown = (event: KeyboardEvent) => { if (event.key === 'Escape') close.current(); };
    const hide = () => { if (document.hidden) close.current(); };
    document.addEventListener('keydown', keydown);
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('keydown', keydown);
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Shtrix-kod skaneri"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-3">
      <div className="w-full max-w-lg max-h-[95dvh] overflow-auto rounded-3xl bg-slate-950 text-white">
        <div className="flex items-center justify-between px-5 py-3">
          <h3 className="font-semibold">Shtrix-kodni skanerlash</h3>
          <button type="button" aria-label="Kamerani yopish" onClick={onClose} className="p-2"><X /></button>
        </div>
        <div id={id} className="w-full [&_video]:max-h-[60dvh] [&_video]:object-contain" />
        <div className="flex items-center gap-4 p-5">
          <p role="status" className="flex-1 text-sm">{status}</p>
          <button type="button" onClick={onClose} className="rounded-xl bg-white/10 px-3 py-2 text-sm">Qo‘lda kiritish</button>
        </div>
      </div>
    </div>, document.body);
}
