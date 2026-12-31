import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import { PaymentQrListDto, PaymentQrProvider, posApi } from '../services/posApi';
import { activePaymentQr, paymentQrLabel } from '../utils/paymentQr';

interface Props {
  /** True only while a QR the seller uploaded is really on the screen. */
  onReadyChange: (ready: boolean) => void;
}

export const PosPaymentQrPanel: React.FC<Props> = ({ onReadyChange }) => {
  const { selectedStoreId, navigate, posCheckoutDraft, updatePosCheckoutDraft } = useApp();
  const [data, setData] = useState<PaymentQrListDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<PaymentQrProvider | null>(null);
  const [shownUrl, setShownUrl] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await posApi.getPaymentQrs(selectedStoreId));
    } catch (err) {
      setError(getReadableErrorMessage(err, 'QR kodni yuklab bo‘lmadi'));
    }
  }, [selectedStoreId]);

  useEffect(() => {
    setData(null);
    void load();
  }, [load]);

  const active = activePaymentQr(data?.items ?? [], picked);
  const url = active ? resolveMediaUrl(active.image_url) : null;
  const ready = Boolean(url && shownUrl === url && !error);

  const provider = active?.provider;
  useEffect(() => {
    // The sale is reported under the app whose QR the customer has scanned.
    if (provider && posCheckoutDraft.cardChannel !== provider) updatePosCheckoutDraft({ cardChannel: provider });
  }, [provider, posCheckoutDraft.cardChannel]);

  useEffect(() => {
    onReadyChange(ready);
    return () => onReadyChange(false);
  }, [ready, onReadyChange]);

  const card =
    'bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/70 dark:border-slate-800 flex flex-col items-center text-center gap-3';

  if (error) {
    return (
      <div className={card} role="alert">
        <div className="text-sm font-bold text-error">{error}</div>
        <button
          type="button"
          onClick={() => void load()}
          className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
        >
          Qayta urinish
        </button>
      </div>
    );
  }
  if (!data) {
    return <div className="h-80 rounded-2xl skeleton-shimmer" aria-label="Yuklanmoqda" />;
  }
  if (!active || !url) {
    return (
      <div className={card}>
        <span className="material-symbols-outlined text-[44px] text-outline">qr_code_2</span>
        <div className="text-sm font-bold text-on-surface dark:text-white">To‘lov QR kodi yuklanmagan</div>
        <p className="text-xs text-outline dark:text-slate-400 max-w-sm">
          {data.can_edit
            ? 'Click, Payme yoki bank ilovangizdagi do‘kon QR rasmini bir marta yuklang, keyin u shu yerda chiqadi.'
            : 'Do‘kon egasi to‘lov QR kodini yuklagandan keyin u shu yerda chiqadi.'}
        </p>
        {data.can_edit && (
          <button
            type="button"
            onClick={() => navigate('pos-payment-qr')}
            className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">upload</span>
            <span>QR kod yuklash</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={card}>
      {data.items.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="To‘lov ilovasi">
          {data.items.map((q) => (
            <button
              key={q.provider}
              type="button"
              aria-pressed={q.provider === active.provider}
              onClick={() => setPicked(q.provider)}
              className={`h-10 px-4 rounded-xl text-xs font-bold cursor-pointer ${
                q.provider === active.provider
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              {paymentQrLabel(q.provider)}
            </button>
          ))}
        </div>
      )}
      <div className="w-full max-w-xs h-80 rounded-2xl bg-white p-3 border border-surface-container flex items-center justify-center">
        <img
          key={url}
          src={url}
          alt={`${paymentQrLabel(active.provider)} to‘lov QR kodi`}
          referrerPolicy="no-referrer"
          onLoad={() => setShownUrl(url)}
          onError={() => setError('QR rasmi ochilmadi. Internetni tekshiring.')}
          className="max-w-full max-h-full object-contain"
        />
      </div>
      <div className="text-sm font-bold text-on-surface dark:text-white">
        {active.provider === 'other'
          ? 'Mijoz to‘lov ilovasi orqali skanerlaydi'
          : `Mijoz ${paymentQrLabel(active.provider)} ilovasi orqali skanerlaydi`}
      </div>
      <p className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs font-semibold">
        Pul tushganini tizim o‘zi bilmaydi. Hisobingizga pul tushganini tekshirib, keyin tasdiqlang.
      </p>
      {data.can_edit && (
        <button
          type="button"
          onClick={() => navigate('pos-payment-qr')}
          className="text-xs font-bold text-primary dark:text-emerald-400 cursor-pointer"
        >
          QR kodlarni boshqarish
        </button>
      )}
    </div>
  );
};
