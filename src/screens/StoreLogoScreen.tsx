import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ImageFilePicker } from '../components/ImageFilePicker';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { ApiClientError, getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import { StoreMediaDto, storesApi } from '../services/storesApi';
import { imageFileError, splitLogos } from '../utils/storeMedia';

export const StoreLogoScreen: React.FC = () => {
  const { stores, selectedStoreId, applyStoreLogo, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeId = store?.id;

  const [current, setCurrent] = useState<StoreMediaDto | null>(null);
  const [waiting, setWaiting] = useState<StoreMediaDto | null>(null);
  const [fallbackUrl, setFallbackUrl] = useState('');
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [draft, setDraft] = useState<{ file: File; url: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const loadId = useRef(0);

  const loadLogo = useCallback(async () => {
    if (!storeId) return;
    const id = ++loadId.current;
    setLoadState('loading');
    setDraft(null);
    try {
      const media = await storesApi.getStoreMedia(storeId);
      if (id !== loadId.current) return;
      const logos = splitLogos(media);
      setCurrent(logos.current);
      setWaiting(logos.waiting);
      setFallbackUrl(logos.waiting?.url === media.logo_url ? '' : media.logo_url || '');
      setLoadState('ready');
    } catch {
      if (id === loadId.current) setLoadState('error');
    }
  }, [storeId]);

  useEffect(() => {
    void loadLogo();
    return () => {
      loadId.current += 1;
    };
  }, [loadLogo]);

  useEffect(() => () => {
    if (draft) URL.revokeObjectURL(draft.url);
  }, [draft]);

  const currentUrl = resolveMediaUrl(current?.url || fallbackUrl);
  const shownUrl = draft?.url || currentUrl;

  const pick = ([file]: File[]) => {
    const error = imageFileError(file);
    if (error) return showToast(error, 'error');
    setDraft({ file, url: URL.createObjectURL(file) });
  };

  const save = async () => {
    if (!storeId || !draft || busy) return;
    const id = loadId.current;
    setBusy(true);
    try {
      const media = await storesApi.uploadStoreLogo(storeId, draft.file);
      const accepted = media.moderation_status === 'approved';
      if (accepted) applyStoreLogo(storeId, resolveMediaUrl(media.url));
      showToast(
        accepted ? 'Logo saqlandi' : 'Logo saqlandi va admin tasdig‘iga yuborildi',
        'check_circle'
      );
      if (id !== loadId.current) return;
      if (accepted) setCurrent(media);
      setWaiting(accepted ? null : media);
      setDraft(null);
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Logoni saqlab bo‘lmadi'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const withdraw = async () => {
    if (!storeId || !waiting || busy) return;
    setBusy(true);
    try {
      await storesApi.deleteStoreMedia(storeId, waiting.id);
    } catch (err) {
      // Already gone: the result is the one asked for.
      if (!(err instanceof ApiClientError && err.status === 404)) {
        showToast(getReadableErrorMessage(err, 'Logoni o‘chirib bo‘lmadi'), 'error');
        setBusy(false);
        return;
      }
    }
    setBusy(false);
    showToast('Yuborilgan logo olib tashlandi', 'delete');
    void loadLogo();
  };

  return (
    <AppShell mode="stack" title="Do‘kon logosi">
      <div className="max-w-xl w-full mx-auto flex flex-col gap-4 pb-6">
        {loadState === 'loading' && (
          <p className="text-sm text-center text-on-surface-variant dark:text-slate-400 py-8">
            Logo yuklanmoqda...
          </p>
        )}
        {loadState === 'error' && (
          <div className="flex flex-col items-center gap-2 py-8">
            <p className="text-sm text-on-surface-variant dark:text-slate-400">
              Logoni yuklab bo‘lmadi
            </p>
            <button
              type="button"
              onClick={() => void loadLogo()}
              className="px-4 h-10 rounded-lg bg-surface-container-high dark:bg-slate-800 text-primary text-sm font-semibold cursor-pointer"
            >
              Qayta urinish
            </button>
          </div>
        )}
        {loadState === 'ready' && (
          <>
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 shadow-sm p-5 flex flex-col items-center gap-4">
              <div className="w-44 h-44 rounded-3xl p-1.5 bg-surface-container-low dark:bg-slate-800">
                <SafeImage
                  src={shownUrl}
                  alt={`${store?.name || 'Do‘kon'} logosi`}
                  className="w-full h-full rounded-[20px] object-cover"
                  fallbackIcon="storefront"
                  fallbackLabel="Logo qo‘yilmagan"
                />
              </div>
              <div className="text-center">
                <p className="text-base font-bold text-on-surface dark:text-white">{store?.name}</p>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-1">
                  {draft
                    ? 'Yangi logo hali saqlanmagan'
                    : 'Kvadrat rasm tanlang, kamida 512×512 px, 10 MB gacha'}
                </p>
              </div>
              <div className="w-full flex flex-col sm:flex-row gap-2.5">
                <ImageFilePicker
                  onPick={pick}
                  disabled={busy}
                  label="Logo uchun rasm tanlash"
                  className="w-full sm:flex-1 h-12 rounded-xl bg-surface-container dark:bg-slate-800 text-primary text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">photo_camera</span>
                  {shownUrl ? 'Boshqa rasm tanlash' : 'Rasm tanlash'}
                </ImageFilePicker>
                {draft && (
                  <button
                    type="button"
                    onClick={() => void save()}
                    disabled={busy}
                    className="w-full sm:flex-1 h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">check_circle</span>
                    {busy ? 'Saqlanmoqda...' : 'Logoni saqlash'}
                  </button>
                )}
              </div>
              {draft && (
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  disabled={busy}
                  className="text-xs font-semibold text-on-surface-variant dark:text-slate-400 cursor-pointer disabled:opacity-60"
                >
                  Bekor qilish
                </button>
              )}
            </section>

            {waiting && (
              <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 shadow-sm p-4 flex items-center gap-4">
                <SafeImage
                  src={waiting.url}
                  alt="Yuborilgan logo"
                  className="w-16 h-16 rounded-xl object-cover shrink-0"
                  fallbackIcon="storefront"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-on-surface dark:text-white">
                    {waiting.moderation_status === 'rejected' ? 'Logo rad etildi' : 'Yangi logo tekshiruvda'}
                  </p>
                  <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                    {waiting.moderation_status === 'rejected'
                      ? waiting.rejection_reason || 'Boshqa rasm yuklab, qayta yuboring'
                      : 'Admin tasdiqlagach, do‘koningizning asosiy logosi bo‘ladi'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Yuborilgan logoni olib tashlash"
                  onClick={() => void withdraw()}
                  disabled={busy}
                  className="w-10 h-10 rounded-lg bg-error-container text-on-error-container flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[20px]">delete</span>
                </button>
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
};
