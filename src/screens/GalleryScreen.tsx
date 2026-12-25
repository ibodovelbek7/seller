import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { ApiClientError, getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import { StoreMediaDto, storesApi } from '../services/storesApi';
import { GalleryPhoto } from '../types';

const MAX_PHOTOS = 15;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const STATUS_LABELS: Partial<Record<NonNullable<GalleryPhoto['status']>, string>> = {
  pending: 'Tekshiruvda',
  rejected: 'Rad etilgan',
};

function toPhoto(media: StoreMediaDto, index: number): GalleryPhoto {
  return {
    id: String(media.id),
    url: resolveMediaUrl(media.url),
    label: media.media_type === 'video' ? 'Video' : `Rasm #${index + 1}`,
    isCover: index === 0,
    status: media.moderation_status,
    rejectionReason: media.rejection_reason,
  };
}

function coverFirst(photos: GalleryPhoto[]): GalleryPhoto[] {
  const cover = photos.find((p) => p.isCover) || photos[0];
  return cover ? [cover, ...photos.filter((p) => p.id !== cover.id)] : [];
}

function photoTag(photo: GalleryPhoto): string {
  if (photo.file) return 'Saqlanmagan';
  return (photo.status && STATUS_LABELS[photo.status]) || photo.label;
}

export const GalleryScreen: React.FC = () => {
  const { stores, selectedStoreId, applyStoreGallery, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeId = store?.id;

  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [uploadState, setUploadState] = useState<{ fileName: string; progress: number } | null>(
    null
  );
  const [isSaving, setIsSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const previewUrls = useRef<string[]>([]);
  const loadId = useRef(0);

  const coverPhoto = photos.find((p) => p.isCover) || photos[0];
  const gridPhotos = photos.filter((p) => p.id !== coverPhoto?.id);
  const locked = isSaving || loadState !== 'ready';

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
      setPhotos(media.gallery.map(toPhoto));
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

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, asCover = false) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || locked) return;
    if (file.type && !file.type.startsWith('image/')) {
      showToast('Faqat rasm tanlang', 'error');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      showToast('Rasm hajmi 10 MB dan oshmasligi kerak', 'error');
      return;
    }
    if (photos.length >= MAX_PHOTOS) {
      showToast(`Galereyaga ko‘pi bilan ${MAX_PHOTOS} ta rasm qo‘shiladi`, 'error');
      return;
    }

    const url = URL.createObjectURL(file);
    previewUrls.current.push(url);
    setPhotos((prev) => {
      const isCover = asCover || prev.length === 0;
      const added: GalleryPhoto = { id: url, url, label: 'Yangi rasm', isCover, file };
      return [...prev.map((p) => (isCover ? { ...p, isCover: false } : p)), added];
    });
    setIsDirty(true);
    showToast('Rasm qo‘shildi. Yuborish uchun «Galereyani saqlash»ni bosing', 'add_photo_alternate');
  };

  const handleDeletePhoto = (id: string) => {
    if (locked) return;
    const photo = photos.find((p) => p.id === id);
    if (!photo) return;
    if (!photo.file) setRemovedIds((prev) => [...prev, id]);
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (next.length > 0 && !next.some((p) => p.isCover)) {
        next[0] = { ...next[0], isCover: true };
      }
      return next;
    });
    setIsDirty(true);
  };

  const handleSetCover = (id: string) => {
    if (locked) return;
    setPhotos((prev) => prev.map((p) => ({ ...p, isCover: p.id === id })));
    setIsDirty(true);
  };

  const moveGridPhoto = (fromIdx: number, toIdx: number) => {
    if (locked || toIdx < 0 || toIdx >= gridPhotos.length) return;
    const reordered = [...gridPhotos];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    setPhotos(coverPhoto ? [coverPhoto, ...reordered] : reordered);
    setIsDirty(true);
  };

  const handleSaveGallery = async () => {
    if (!storeId || locked) return;
    if (!isDirty) {
      showToast('O‘zgarish yo‘q', 'info');
      return;
    }

    // Each finished step is written back to the screen, so pressing save again
    // after a failure continues from there and uploads nothing twice.
    const session = loadId.current;
    const isCurrent = () => session === loadId.current;
    let working = coverFirst(photos);
    const newCount = working.filter((p) => p.file).length;
    let uploaded = 0;
    setIsSaving(true);
    try {
      for (const photo of working) {
        if (!photo.file) continue;
        setUploadState({
          fileName: photo.file.name,
          progress: Math.round(((uploaded + 0.5) / newCount) * 100),
        });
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

      for (const id of removedIds) {
        try {
          await storesApi.deleteGalleryMedia(storeId, id);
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
        label: p.label === 'Video' ? p.label : `Rasm #${index + 1}`,
        isCover: index === 0,
      }));
      applyStoreGallery(storeId, gallery);
      if (isCurrent()) {
        setPhotos(gallery);
        setIsDirty(false);
      }
      const hasPending = uploaded > 0 && gallery.some((p) => p.status === 'pending');
      showToast(
        hasPending
          ? 'Galereya saqlandi. Yangi rasmlar admin tasdig‘iga yuborildi'
          : 'Galereya saqlandi',
        'check_circle'
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Galereyani saqlab bo‘lmadi'), 'error');
    } finally {
      setUploadState(null);
      setIsSaving(false);
    }
  };

  return (
    <AppShell mode="stack" title="Do‘kon Galereyasi">
      <div className="flex flex-col gap-5 pb-20">
        {/* Sub-Header Status Action Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-on-surface dark:text-white">
              {(store?.name || '').split(' ').slice(0, 2).join(' ')}
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-xs font-semibold tabular-nums">
              {photos.length} / {MAX_PHOTOS} ta rasm
            </span>
          </div>
          <button
            type="button"
            onClick={handleSaveGallery}
            disabled={locked}
            className="disabled:opacity-60 disabled:cursor-not-allowed px-3 py-1.5 rounded-lg bg-surface-container-high dark:bg-slate-800 text-primary hover:bg-surface-container-highest transition-colors text-xs font-semibold flex items-center gap-1 active:scale-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">cloud_done</span>
            <span>{isSaving ? 'Saqlanmoqda...' : 'Saqlash'}</span>
          </button>
        </div>

        {/* Upload Guidance & Zone */}
        <div className="rounded-xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm p-4 flex flex-col gap-4 border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-secondary-fixed flex items-center justify-center shrink-0 text-on-secondary-fixed-variant">
              <span className="material-symbols-outlined text-[22px]">lightbulb</span>
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-sm font-semibold text-on-surface dark:text-white">
                Mijozlarni jalb qilish siri
              </span>
              <p className="text-xs text-on-surface-variant dark:text-slate-400 leading-relaxed">
                Do‘koningiz va taomlaringizning sifatli rasmlari mijozlar ishonchini oshiradi va buyurtmalarni{' '}
                <span className="font-bold text-primary">+30%</span> gacha ko‘paytiradi. Tavsiya: 16:9 yoki 4:3, kamida 1200×800px.
              </p>
            </div>
          </div>

          <label className="relative flex flex-col items-center justify-center text-center p-6 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container transition-all cursor-pointer shadow-inner group border border-dashed border-outline-variant/60">
            <input
              accept="image/*"
              type="file"
              onChange={handleFileUpload}
              className="sr-only"
            />
            <div className="w-14 h-14 rounded-full bg-surface-container-lowest dark:bg-slate-900 shadow-sm flex items-center justify-center text-primary group-hover:scale-105 transition-transform mb-2">
              <div className="flex items-center -space-x-1">
                <span className="material-symbols-outlined text-[24px]">photo_camera</span>
                <span className="material-symbols-outlined text-[20px] text-tertiary">
                  add_photo_alternate
                </span>
              </div>
            </div>
            <span className="text-sm font-bold text-primary">+ Yangi rasm qo‘shish</span>
            <span className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
              Kamera yoki galereyadan tanlang (Maks: 10 MB)
            </span>
          </label>
        </div>

        {/* Upload Progress */}
        {uploadState && (
          <div className="rounded-xl bg-surface-container-lowest dark:bg-slate-900 p-3 shadow-sm flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-secondary-fixed flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[18px] text-primary">
                    cloud_upload
                  </span>
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-semibold text-on-surface dark:text-white truncate">
                    {uploadState.fileName}
                  </span>
                  <span className="text-[11px] text-on-surface-variant">
                    {uploadState.progress}% yuklanmoqda...
                  </span>
                </div>
              </div>
            </div>
            <div className="w-full bg-surface-container rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-primary h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${uploadState.progress}%` }}
              />
            </div>
          </div>
        )}

        {loadState === 'loading' && (
          <p className="text-sm text-center text-on-surface-variant dark:text-slate-400 py-4">
            Galereya yuklanmoqda...
          </p>
        )}
        {loadState === 'error' && (
          <div className="flex flex-col items-center gap-2 py-4">
            <p className="text-sm text-on-surface-variant dark:text-slate-400">
              Galereyani yuklab bo‘lmadi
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

        {/* Main Cover Photo */}
        {coverPhoto && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-base font-bold text-on-surface dark:text-white">
                Asosiy muqova rasmi
              </span>
              <span className="text-xs text-on-surface-variant dark:text-slate-400">
                Katalogda birinchi ko‘rinadi
              </span>
            </div>
            <div className="relative w-full h-56 lg:h-72 rounded-xl overflow-hidden shadow-md group bg-surface-container">
              <SafeImage
                src={coverPhoto.url}
                alt="Restoran asosiy muqovasi"
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
                fallbackIcon="photo"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 pointer-events-none" />
              <div className="absolute top-3 left-3 bg-surface-container-lowest/90 backdrop-blur-md px-3 py-1 rounded-full shadow-sm flex items-center gap-1.5 text-primary">
                <span className="material-symbols-outlined material-symbols-filled text-[16px] text-amber-500">
                  star
                </span>
                <span className="text-xs font-semibold text-on-surface">
                  Asosiy muqova
                  {coverPhoto.file || coverPhoto.status !== 'approved'
                    ? ` · ${photoTag(coverPhoto)}`
                    : ''}
                </span>
              </div>
              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <label className="h-10 px-3.5 rounded-lg bg-surface-container-lowest/90 backdrop-blur-md text-on-surface hover:bg-white text-xs font-semibold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer">
                  <span className="material-symbols-outlined text-[18px] text-primary">edit</span>
                  <span>O‘zgartirish</span>
                  <input
                    accept="image/*"
                    type="file"
                    onChange={(e) => handleFileUpload(e, true)}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  aria-label="Muqovani o'chirish"
                  onClick={() => handleDeletePhoto(coverPhoto.id)}
                  className="w-10 h-10 rounded-lg bg-error-container/90 backdrop-blur-md text-on-error-container hover:bg-error-container flex items-center justify-center shadow-sm active:scale-95 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">delete</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* All Photos Grid */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold text-on-surface dark:text-white">
                Barcha fotosuratlar
              </span>
              <span className="text-xs text-on-surface-variant dark:text-slate-400">
                ({gridPhotos.length} ta rasm)
              </span>
            </div>
            <div className="flex items-center gap-1 text-on-surface-variant dark:text-slate-400">
              <span className="material-symbols-outlined text-[16px]">drag_indicator</span>
              <span className="text-xs font-medium">Tartiblash faol</span>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {gridPhotos.map((photo, index) => (
              <div
                key={photo.id}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null && dragIndex !== index) {
                    moveGridPhoto(dragIndex, index);
                  }
                  setDragIndex(null);
                }}
                className="relative rounded-xl overflow-hidden bg-surface-container shadow-sm flex flex-col group aspect-square"
              >
                <SafeImage
                  src={photo.url}
                  alt={photo.label}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  fallbackIcon="photo"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/40 pointer-events-none" />

                {/* Top Row */}
                <div className="absolute top-2 inset-x-2 flex items-center justify-between">
                  <span
                    title={photo.rejectionReason || undefined}
                    className="px-2 py-0.5 rounded-md bg-black/45 backdrop-blur-md text-white text-[11px] font-medium">
                    {photoTag(photo)}
                  </span>
                  <button
                    type="button"
                    title="Oldinga siljitish"
                    onClick={() => moveGridPhoto(index, index === 0 ? gridPhotos.length - 1 : index - 1)}
                    className="w-7 h-7 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white cursor-grab active:cursor-grabbing shadow-sm"
                  >
                    <span className="material-symbols-outlined text-[16px]">drag_indicator</span>
                  </button>
                </div>

                {/* Bottom Row */}
                <div className="absolute bottom-2 inset-x-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-white drop-shadow tabular-nums">
                    #{index + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Asosiy muqova qilish"
                      onClick={() => handleSetCover(photo.id)}
                      className="w-7 h-7 rounded-full bg-surface-container-lowest/85 backdrop-blur-md text-on-surface flex items-center justify-center hover:bg-white cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">star_border</span>
                    </button>
                    <button
                      type="button"
                      aria-label="O'chirish"
                      onClick={() => handleDeletePhoto(photo.id)}
                      className="w-7 h-7 rounded-full bg-error-container/85 backdrop-blur-md text-on-error-container flex items-center justify-center hover:bg-error-container cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sticky Bottom Save Bar */}
      <div className="fixed bottom-0 left-0 right-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-[0_-4px_16px_rgba(0,0,0,0.06)] px-4 py-3 border-t border-surface-container dark:border-slate-800 pb-safe">
        <div className="max-w-3xl mx-auto flex flex-col gap-1.5">
          <div className="flex items-center justify-center gap-1.5 text-on-surface-variant dark:text-slate-400">
            <span className="material-symbols-outlined text-[16px] text-primary">touch_app</span>
            <span className="text-xs">
              Rasmlar ketma-ketligini sudrab o‘zgartirishingiz mumkin
            </span>
          </div>
          <button
            type="button"
            onClick={handleSaveGallery}
            disabled={locked}
            className="disabled:opacity-60 disabled:cursor-not-allowed w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">check_circle</span>
            <span>{isSaving ? 'Saqlanmoqda...' : 'Galereyani saqlash'}</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
