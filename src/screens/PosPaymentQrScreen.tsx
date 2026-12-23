import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import { PaymentQrListDto, PaymentQrProvider, posApi } from '../services/posApi';
import { PAYMENT_QR_MAX_BYTES, PAYMENT_QR_PROVIDERS, pictureHasQr } from '../utils/paymentQr';

interface Draft {
  provider: PaymentQrProvider;
  file: File;
  previewUrl: string;
  readable: boolean;
}

export const PosPaymentQrScreen: React.FC = () => {
  const { stores, selectedStoreId, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId);
  const [data, setData] = useState<PaymentQrListDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<PaymentQrProvider | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<PaymentQrProvider | null>(null);

  const load = useCallback(async () => {
    if (!selectedStoreId) return;
    setError(null);
    try {
      setData(await posApi.getPaymentQrs(selectedStoreId));
    } catch (err) {
      setError(getReadableErrorMessage(err, 'QR kodlarni yuklab bo‘lmadi'));
    }
  }, [selectedStoreId]);

  useEffect(() => {
    setData(null);
    setDraft(null);
    setConfirmDelete(null);
    void load();
  }, [load]);

  useEffect(() => {
    if (!draft) return;
    return () => URL.revokeObjectURL(draft.previewUrl);
  }, [draft]);

  const choose = async (provider: PaymentQrProvider, file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('JPG yoki PNG rasm tanlang', 'warning');
      return;
    }
    if (file.size > PAYMENT_QR_MAX_BYTES) {
      showToast('Rasm hajmi 10 MB dan oshmasin', 'warning');
      return;
    }
    setBusy(provider);
    const readable = await pictureHasQr(file);
    setBusy(null);
    setConfirmDelete(null);
    setDraft({ provider, file, previewUrl: URL.createObjectURL(file), readable });
  };

  const upload = async () => {
    if (!draft) return;
    setBusy(draft.provider);
    try {
      await posApi.uploadPaymentQr(selectedStoreId, draft.provider, draft.file);
      setDraft(null);
      showToast('QR kod saqlandi va kassada chiqadi', 'check_circle');
      await load();
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'QR kodni saqlab bo‘lmadi'), 'error');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (provider: PaymentQrProvider) => {
    setBusy(provider);
    try {
      await posApi.deletePaymentQr(selectedStoreId, provider);
      setConfirmDelete(null);
      showToast('QR kod o‘chirildi', 'delete');
      await load();
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'QR kodni o‘chirib bo‘lmadi'), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <AppShell mode="stack" title="To‘lov QR kodlari">
      <div className="max-w-3xl mx-auto flex flex-col gap-4 pb-10">
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800">
          <div className="text-sm font-bold text-on-surface dark:text-white">
            {store?.name || 'Do‘kon'} uchun to‘lov QR kodi
          </div>
          <p className="mt-1 text-xs text-outline dark:text-slate-400">
            Click, Payme yoki bank ilovangizdagi do‘kon QR kodining rasmini yuklang. Kassada “Onlayn
            to‘lov” tanlanganda mijozga shu QR ko‘rsatiladi.
          </p>
        </div>

        {error && (
          <div className="rounded-2xl p-4 bg-error-container/40 text-sm text-error flex items-center justify-between gap-3">
            <span>{error}</span>
            <button type="button" onClick={() => void load()} className="font-bold cursor-pointer">
              Qayta urinish
            </button>
          </div>
        )}
        {!data && !error && <div className="h-40 rounded-2xl skeleton-shimmer" aria-label="Yuklanmoqda" />}
        {data && !data.can_edit && (
          <div className="rounded-2xl p-4 bg-amber-50 dark:bg-amber-950/50 text-xs font-semibold text-amber-800 dark:text-amber-300">
            QR kodni faqat do‘kon egasi yoki do‘konni tahrirlash huquqi bor xodim almashtira oladi.
          </div>
        )}

        {data && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PAYMENT_QR_PROVIDERS.map(({ id, label }) => {
              const saved = data.items.find((q) => q.provider === id);
              const pending = draft?.provider === id ? draft : null;
              const image = pending?.previewUrl ?? (saved ? resolveMediaUrl(saved.image_url) : null);
              const working = busy === id;
              return (
                <section
                  key={id}
                  aria-label={label}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-on-surface dark:text-white">{label}</span>
                    <span className="text-[11px] font-semibold text-outline">
                      {pending ? 'Hali saqlanmadi' : saved ? 'Kassada chiqadi' : 'Yuklanmagan'}
                    </span>
                  </div>
                  <div className="h-52 rounded-xl bg-white border border-surface-container flex items-center justify-center p-2">
                    {image ? (
                      <img
                        src={image}
                        alt={`${label} QR kodi`}
                        referrerPolicy="no-referrer"
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <span className="material-symbols-outlined text-[48px] text-slate-300">qr_code_2</span>
                    )}
                  </div>
                  {pending && !pending.readable && (
                    <p role="alert" className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                      Bu rasmda QR kod o‘qilmadi. Aniqroq rasm tanlang yoki telefoningiz bilan skanerlab
                      tekshirib ko‘ring.
                    </p>
                  )}
                  {data.can_edit &&
                    (pending ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={working}
                          onClick={() => setDraft(null)}
                          className="h-10 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold text-on-surface-variant dark:text-slate-300 cursor-pointer"
                        >
                          Bekor qilish
                        </button>
                        <button
                          type="button"
                          disabled={working}
                          onClick={() => void upload()}
                          className="h-10 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-40 cursor-pointer"
                        >
                          {working ? 'Saqlanmoqda...' : pending.readable ? 'Saqlash' : 'Baribir saqlash'}
                        </button>
                      </div>
                    ) : confirmDelete === id ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={working}
                          onClick={() => setConfirmDelete(null)}
                          className="h-10 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold text-on-surface-variant dark:text-slate-300 cursor-pointer"
                        >
                          Qoldirish
                        </button>
                        <button
                          type="button"
                          disabled={working}
                          onClick={() => void remove(id)}
                          className="h-10 rounded-xl bg-error text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                        >
                          {working ? 'O‘chirilmoqda...' : 'Ha, o‘chirish'}
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <label className="flex-1 h-10 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-primary">
                          <span className="material-symbols-outlined text-[18px]">upload</span>
                          <span>{working ? 'Tekshirilmoqda...' : saved ? 'Almashtirish' : 'QR yuklash'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={busy !== null}
                            className="sr-only"
                            aria-label={`${label} QR rasmini tanlash`}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              void choose(id, file);
                            }}
                          />
                        </label>
                        {saved && (
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => setConfirmDelete(id)}
                            aria-label={`${label} QR kodini o‘chirish`}
                            className="w-10 h-10 rounded-xl bg-surface-container-low dark:bg-slate-800 text-error flex items-center justify-center cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        )}
                      </div>
                    ))}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};
