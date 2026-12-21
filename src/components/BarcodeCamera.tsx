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

export function BarcodeCamera({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const id = 'barcode-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [status, setStatus] = useState('Kameraga ruxsat bering…');
  const callbacks = useRef({ onCode, onClose });
  callbacks.current = { onCode, onClose };

  useEffect(() => {
    let disposed = false;
    let detected = false;
    let starting = false;
    const host = document.getElementById(id)!;
    const close = () => callbacks.current.onClose();
    const keydown = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    const hide = () => { if (document.hidden) close(); };
    document.addEventListener('keydown', keydown);
    document.addEventListener('visibilitychange', hide);

    async function start() {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setStatus('Kamera uchun saytni HTTPS orqali Chrome yoki Safari brauzerida oching.');
        return;
      }
      const { Html5Qrcode } = await import('html5-qrcode');
      if (disposed) return;
      const reader = new Html5Qrcode(id);
      // Scan the full video so long barcodes fit on narrow phones.
      starting = true;
      await reader.start({ facingMode: 'environment' }, { fps: 10 }, (raw) => {
        const code = raw.trim();
        if (disposed || detected || !code) return;
        detected = true;
        close();
        callbacks.current.onCode(code);
      }, () => {});
      starting = false;
      if (!disposed) setStatus('Shtrix-kodni to‘liq kadrga joylang.');
      return reader;
    }

    const started = start().catch(error => {
      starting = false;
      if (!disposed) setStatus(cameraError(error));
    });
    return () => {
      disposed = true;
      document.removeEventListener('keydown', keydown);
      document.removeEventListener('visibilitychange', hide);
      // If permission arrives after closing, let play() settle before stopping it.
      const pending = starting;
      void started.then(async reader => {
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
  }, [id]);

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
