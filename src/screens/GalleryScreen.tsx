import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ImageFilePicker } from '../components/ImageFilePicker';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { ApiClientError, getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import { storesApi } from '../services/storesApi';
import { GalleryPhoto } from '../types';
import { imageFileError, MAX_STORE_PHOTOS, moveItem, toGalleryPhotos } from '../utils/storeMedia';

const TILE_BUTTON =
  'w-8 h-8 rounded-full bg-surface-container-lowest/90 text-on-surface flex items-center justify-center shadow-sm hover:bg-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';

const PhotoStatus: React.FC<{ photo: GalleryPhoto }> = ({ photo }) => {
  const text = photo.file
    ? 'Saqlanmagan'
    : photo.status === 'pending'
    ? 'Tekshiruvda'
    : photo.status === 'rejected'
    ? 'Rad etilgan'
    : '';
  if (!text) return null;
  return (
    <span
      title={photo.rejectionReason || undefined}
      className={`px-2 py-0.5 rounded-md text-white text-[11px] font-medium ${
        photo.status === 'rejected' && !photo.file ? 'bg-error' : 'bg-black/60'
      }`}
    >
      {text}
    </span>
  );
};

export const GalleryScreen: React.FC = () => {
  const { stores, selectedStoreId, applyStoreGallery, showToast, navigate } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeId = store?.id;

  // The first picture is the main one, the rest is the gallery.
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [uploadState, setUploadState] = useState<{ done: number; total: number } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const previewUrls = useRef<string[]>([]);
  const loadId = useRef(0);

  const mainPhoto = photos[0];
  const gridPhotos = photos.slice(1);
  const locked = isSaving || loadState !== 'ready';
  const freeSlots = MAX_STORE_PHOTOS - photos.length;

  const loadGallery = useCallback(async () => {
    if (!storeId) return;
    const current = ++loadId.current;
    setLoadState('loading');
    setPhotos([]);
    setRemovedIds([]);
    setIsDirty(false);
    try {
      const media = await storesApi.getStoreMedia(storeId);
      if (current !== loadId.current) return;
      setPhotos(toGalleryPhotos(media.gallery));
      setLogoUrl(media.logo_url);
      setLoadState('ready');
    } catch {
      if (current === loadId.current) setLoadState('error');
    }
  }, [storeId]);

  useEffect(() => {
    void loadGallery();
    return () => {
      loadId.current += 1;
    };
  }, [loadGallery]);

  useEffect(
    () => () => {
      previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    },
    []
  );

  const change = (next: GalleryPhoto[], removed?: GalleryPhoto) => {
    setPhotos(next);
    if (removed && !removed.file) setRemovedIds((prev) => [...prev, removed.id]);
    setIsDirty(true);
  };

  const draftsOf = (files: File[]): GalleryPhoto[] =>
    files.flatMap((file) => {
      const error = imageFileError(file);
      if (error) {
        showToast(error, 'error');
        return [];
      }
      const url = URL.createObjectURL(file);
      previewUrls.current.push(url);
      return [{ id: url, url, label: 'Yangi rasm', file }];
    });

  const addPhotos = (files: File[]) => {
    if (locked) return;
    if (files.length > freeSlots) {
      showToast(`Ko‘pi bilan ${MAX_STORE_PHOTOS} ta rasm qo‘yiladi`, 'error');
    }
    const drafts = draftsOf(files.slice(0, Math.max(0, freeSlots)));
    if (drafts.length > 0) change([...photos, ...drafts]);
  };

  /** The new picture takes the very same place. */
  const replacePhoto = (index: number, files: File[]) => {
    if (locked) return;
    const [draft] = draftsOf(files.slice(0, 1));
    if (draft) change(photos.map((p, i) => (i === index ? draft : p)), photos[index]);
  };

  const deletePhoto = (index: number) => {
    if (locked) return;
    change(photos.filter((_, i) => i !== index), photos[index]);
    if (index === 0 && photos.length > 1) {
      showToast('Galereyadagi birinchi rasm asosiy bo‘ldi', 'star');
    }
  };

  const movePhoto = (from: number, to: number) => {
    if (!locked) change(moveItem(photos, from, to));
  };

  /** The old main picture goes to the freed place in the gallery. */
  const makeMain = (index: number) => {
    if (locked) return;
    const next = [...photos];
    [next[0], next[index]] = [next[index], next[0]];
    change(next);
  };

  const handleSaveGallery = async () => {
    if (!storeId || locked || !isDirty) return;

    // Each finished step is written back to the screen, so pressing save again
    // after a failure continues from there and uploads nothing twice.
    const session = loadId.current;
    const isCurrent = () => session === loadId.current;
    let working = photos;
    const total = working.filter((p) => p.file).length;
    let uploaded = 0;
    setIsSaving(true);
    try {
      for (const photo of photos) {
        if (!photo.file) continue;
        setUploadState({ done: uploaded, total });
        const media = await storesApi.uploadGalleryImage(storeId, photo.file);
        uploaded += 1;
        const saved: GalleryPhoto = {
          ...photo,
          id: String(media.id),
          url: resolveMediaUrl(media.url),
          file: undefined,
          status: media.moderation_status,
        };
        working = working.map((p) => (p.id === photo.id ? saved : p));
        if (isCurrent()) setPhotos(working);
      }
      setUploadState(null);

      for (const id of removedIds) {
        try {
          await storesApi.deleteStoreMedia(storeId, id);
        } catch (err) {
          // Already deleted elsewhere: the result is the one asked for.
          if (!(err instanceof ApiClientError && err.status === 404)) throw err;
        }
        if (isCurrent()) setRemovedIds((prev) => prev.filter((r) => r !== id));
      }

      if (working.length > 0) {
        await storesApi.reorderGallery(storeId, working.map((p) => Number(p.id)));
      }

      const gallery = working.map((p, index) => ({
        ...p,
        label: p.label === 'Video' ? p.label : index === 0 ? 'Asosiy rasm' : `Rasm #${index + 1}`,
        isCover: index === 0,
      }));
      applyStoreGallery(storeId, gallery);
      if (isCurrent()) {
        setPhotos(gallery);
        setIsDirty(false);
      }
      showToast(
        uploaded > 0 && gallery.some((p) => p.status === 'pending')
          ? 'Rasmlar saqlandi. Yangilari admin tasdig‘iga yuborildi'
          : 'Rasmlar saqlandi',
        'check_circle'
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Rasmlarni saqlab bo‘lmadi'), 'error');
    } finally {
      setUploadState(null);
      setIsSaving(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Do‘kon rasmlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold tabular-nums">
          {photos.length} / {MAX_STORE_PHOTOS}
        </span>
      }
    >
      <div className="flex flex-col gap-6 pb-24">
        <button
          type="button"
          onClick={() => navigate('store-logo', { storeId })}
          className="flex items-center gap-3 p-3 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 shadow-sm text-left cursor-pointer"
        >
          <SafeImage
            src={logoUrl}
            alt="Logo"
            className="w-11 h-11 rounded-xl object-cover shrink-0"
            fallbackIcon="storefront"
          />
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-bold text-on-surface dark:text-white">Do‘kon logosi</span>
            <span className="block text-xs text-on-surface-variant dark:text-slate-400">
              Logo alohida sahifada o‘zgartiriladi
            </span>
          </span>
          <span className="material-symbols-outlined text-outline" aria-hidden="true">chevron_right</span>
        </button>

        {loadState === 'loading' && (
          <p className="text-sm text-center text-on-surface-variant dark:text-slate-400 py-4">
            Rasmlar yuklanmoqda...
          </p>
        )}
        {loadState === 'error' && (
          <div className="flex flex-col items-center gap-2 py-4">
            <p className="text-sm text-on-surface-variant dark:text-slate-400">
              Rasmlarni yuklab bo‘lmadi
            </p>
            <button
              type="button"
              onClick={() => void loadGallery()}
              className="px-4 h-10 rounded-lg bg-surface-container-high dark:bg-slate-800 text-primary text-sm font-semibold cursor-pointer"
            >
              Qayta urinish
            </button>
          </div>
        )}

        {loadState === 'ready' && (
          <>
            {/* Main picture */}
            <section className="flex flex-col gap-2">
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">Asosiy rasm</h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  Mijozlar do‘konlar ro‘yxatida shu rasmni ko‘radi. Tavsiya: 16:9, kamida 1200×675 px
                </p>
              </div>
              {mainPhoto ? (
                <div className="relative w-full aspect-video max-h-96 rounded-2xl overflow-hidden shadow-sm bg-surface-container">
                  <SafeImage
                    src={mainPhoto.url}
                    alt="Do‘konning asosiy rasmi"
                    className="w-full h-full object-cover"
                    fallbackIcon="photo"
                  />
                  <div className="absolute top-3 left-3">
                    <PhotoStatus photo={mainPhoto} />
                  </div>
                  <div className="absolute bottom-3 right-3 flex items-center gap-2">
                    <ImageFilePicker
                      onPick={(files) => replacePhoto(0, files)}
                      disabled={locked}
                      label="Asosiy rasmni almashtirish"
                      className="h-10 px-3.5 rounded-lg bg-surface-container-lowest/95 text-on-surface text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                    >
                      <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">edit</span>
                      Almashtirish
                    </ImageFilePicker>
                    <button
                      type="button"
                      aria-label="Asosiy rasmni o‘chirish"
                      disabled={locked}
                      onClick={() => deletePhoto(0)}
                      className="w-10 h-10 rounded-lg bg-error-container text-on-error-container flex items-center justify-center shadow-sm cursor-pointer disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[20px]">delete</span>
                    </button>
                  </div>
                </div>
              ) : (
                <ImageFilePicker
                  onPick={(files) => addPhotos(files.slice(0, 1))}
                  disabled={locked}
                  label="Asosiy rasmni qo‘shish"
                  className="w-full aspect-video max-h-72 rounded-2xl border-2 border-dashed border-outline-variant bg-surface-container-low dark:bg-slate-800 flex flex-col items-center justify-center gap-1.5 text-primary"
                >
                  <span className="material-symbols-outlined text-[34px]" aria-hidden="true">add_photo_alternate</span>
                  <span className="text-sm font-bold">Asosiy rasmni qo‘shish</span>
                  <span className="text-xs text-on-surface-variant dark:text-slate-400">10 MB gacha</span>
                </ImageFilePicker>
              )}
            </section>

            {/* Other pictures, each in its own field */}
            <section className="flex flex-col gap-2.5">
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">Galereya rasmlari</h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  {mainPhoto
                    ? 'Zal, vitrina, mahsulotlar. Tartibini strelkalar bilan yoki sudrab o‘zgartiring'
                    : 'Avval asosiy rasmni qo‘shing'}
                </p>
              </div>
              {mainPhoto && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                  {gridPhotos.map((photo, gridIndex) => {
                    const index = gridIndex + 1;
                    return (
                      <div
                        key={photo.id}
                        draggable={!locked}
                        onDragStart={() => setDragIndex(index)}
                        onDragEnd={() => setDragIndex(null)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragIndex !== null && dragIndex !== index) movePhoto(dragIndex, index);
                          setDragIndex(null);
                        }}
                        className={`relative rounded-xl overflow-hidden bg-surface-container shadow-sm aspect-square ${
                          dragIndex === index ? 'opacity-50' : ''
                        }`}
                      >
                        <SafeImage
                          src={photo.url}
                          alt={photo.label}
                          className="w-full h-full object-cover"
                          fallbackIcon={photo.label === 'Video' ? 'movie' : 'photo'}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/30 pointer-events-none" />
                        <div className="absolute top-2 inset-x-2 flex items-start justify-between gap-1">
                          <PhotoStatus photo={photo} />
                          <button
                            type="button"
                            aria-label={`${gridIndex + 1}-rasmni o‘chirish`}
                            disabled={locked}
                            onClick={() => deletePhoto(index)}
                            className="ml-auto w-8 h-8 rounded-full bg-error-container text-on-error-container flex items-center justify-center shadow-sm cursor-pointer disabled:opacity-60"
                          >
                            <span className="material-symbols-outlined text-[17px]">delete</span>
                          </button>
                        </div>
                        <div className="absolute bottom-2 inset-x-2 flex items-center justify-between">
                          <button
                            type="button"
                            aria-label={`${gridIndex + 1}-rasmni oldinga surish`}
                            disabled={locked || gridIndex === 0}
                            onClick={() => movePhoto(index, index - 1)}
                            className={TILE_BUTTON}
                          >
                            <span className="material-symbols-outlined text-[18px]">chevron_left</span>
                          </button>
                          <ImageFilePicker
                            onPick={(files) => replacePhoto(index, files)}
                            disabled={locked}
                            label={`${gridIndex + 1}-rasmni almashtirish`}
                            className={TILE_BUTTON}
                          >
                            <span className="material-symbols-outlined text-[17px]" aria-hidden="true">edit</span>
                          </ImageFilePicker>
                          <button
                            type="button"
                            title="Asosiy rasm qilish"
                            aria-label={`${gridIndex + 1}-rasmni asosiy qilish`}
                            disabled={locked || photo.label === 'Video'}
                            onClick={() => makeMain(index)}
                            className={TILE_BUTTON}
                          >
                            <span className="material-symbols-outlined text-[17px]">star</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`${gridIndex + 1}-rasmni keyinga surish`}
                            disabled={locked || gridIndex === gridPhotos.length - 1}
                            onClick={() => movePhoto(index, index + 1)}
                            className={TILE_BUTTON}
                          >
                            <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {freeSlots > 0 && (
                    <ImageFilePicker
                      onPick={addPhotos}
                      multiple
                      disabled={locked}
                      label="Galereyaga rasm qo‘shish"
                      className="aspect-square rounded-xl border-2 border-dashed border-outline-variant bg-surface-container-low dark:bg-slate-800 flex flex-col items-center justify-center gap-1 text-primary text-center px-2"
                    >
                      <span className="material-symbols-outlined text-[28px]" aria-hidden="true">add_photo_alternate</span>
                      <span className="text-xs font-bold">Rasm qo‘shish</span>
                      <span className="text-[11px] text-on-surface-variant dark:text-slate-400">
                        Yana {freeSlots} ta mumkin
                      </span>
                    </ImageFilePicker>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Sticky Bottom Save Bar */}
      <div className="fixed bottom-0 left-0 right-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-[0_-4px_16px_rgba(0,0,0,0.06)] px-4 py-3 border-t border-surface-container dark:border-slate-800 pb-safe">
        <div className="max-w-3xl mx-auto flex flex-col gap-1.5">
          <p className="text-xs text-center text-on-surface-variant dark:text-slate-400" aria-live="polite">
            {uploadState
              ? `Rasm yuklanmoqda: ${uploadState.done + 1} / ${uploadState.total}`
              : isDirty
              ? 'Saqlanmagan o‘zgarishlar bor'
              : 'Yangi rasmlar admin tasdig‘idan o‘tadi'}
          </p>
          <button
            type="button"
            onClick={() => void handleSaveGallery()}
            disabled={locked || !isDirty}
            className="disabled:opacity-60 disabled:cursor-not-allowed w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">check_circle</span>
            <span>{isSaving ? 'Saqlanmoqda...' : 'Rasmlarni saqlash'}</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
