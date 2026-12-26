import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { LocationPicker } from '../components/LocationPicker';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { StoreUpdateFields, storesApi, VenueTypeDto } from '../services/storesApi';

interface StoreForm {
  name: string;
  phone: string;
  address: string;
  description: string;
  venueTypeIds: number[];
}

const INPUT =
  'w-full px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary';
const LABEL = 'text-xs font-semibold text-on-surface-variant dark:text-slate-400 block mb-1';
const CARD =
  'bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800';

function changedFields(before: StoreForm, now: StoreForm): StoreUpdateFields {
  const changed: StoreUpdateFields = {};
  for (const key of ['name', 'phone', 'address', 'description'] as const) {
    if (now[key].trim() !== before[key].trim()) changed[key] = now[key].trim();
  }
  const ids = (list: number[]) => [...list].sort((a, b) => a - b).join(',');
  if (ids(now.venueTypeIds) !== ids(before.venueTypeIds)) changed.venueTypeIds = now.venueTypeIds;
  return changed;
}

export const EditStoreScreen: React.FC = () => {
  const { stores, selectedStoreId, updateStoreInfo, updateStoreLocation, navigate, goBack, showToast } =
    useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeId = store?.id;

  const [picking, setPicking] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState<StoreForm | null>(null);
  const [form, setForm] = useState<StoreForm | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [venueTypes, setVenueTypes] = useState<VenueTypeDto[]>([]);
  const loadId = useRef(0);

  const load = useCallback(async () => {
    if (!storeId) return;
    const id = ++loadId.current;
    setFailed(false);
    setForm(null);
    try {
      const [{ store: detail }, types] = await Promise.all([
        storesApi.getStoreDetail(storeId),
        storesApi.getVenueTypes().catch(() => [] as VenueTypeDto[]),
      ]);
      if (id !== loadId.current) return;
      const venueTypeIds = detail.venue_types.map((v) => v.id);
      const loaded: StoreForm = {
        name: detail.name || '',
        phone: detail.phone || '',
        address: detail.address || '',
        description: detail.description || '',
        venueTypeIds,
      };
      const kind = detail.store_type;
      setVenueTypes(
        kind
          ? types.filter(
              (v) => venueTypeIds.includes(v.id) || (v.store_types ?? [v.store_type]).includes(kind)
            )
          : types
      );
      setLogoUrl(detail.logo_url);
      setSaved(loaded);
      setForm(loaded);
    } catch {
      if (id === loadId.current) setFailed(true);
    }
  }, [storeId]);

  useEffect(() => {
    void load();
    return () => {
      loadId.current += 1;
    };
  }, [load]);

  const set = (patch: Partial<StoreForm>) => setForm((prev) => (prev ? { ...prev, ...patch } : prev));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeId || !form || !saved || saving) return;
    const changed = changedFields(saved, form);
    if (Object.keys(changed).length === 0) {
      showToast('O‘zgarish yo‘q', 'info');
      return;
    }
    if (changed.name === '') return showToast('Do‘kon nomini kiriting', 'error');
    if (changed.venueTypeIds?.length === 0) {
      return showToast('Kamida bitta faoliyat turini tanlang', 'error');
    }
    const category = venueTypes.find((v) => changed.venueTypeIds?.includes(v.id))?.name;
    const id = loadId.current;
    setSaving(true);
    const ok = await updateStoreInfo(storeId, changed, category);
    setSaving(false);
    if (ok && id === loadId.current) goBack();
  };

  const imageLinks = [
    {
      target: 'store-logo' as const,
      title: 'Do‘kon logosi',
      hint: 'Logoni ko‘rish va almashtirish',
      src: logoUrl || store?.logoImage,
    },
    {
      target: 'gallery' as const,
      title: 'Asosiy rasm va galereya',
      hint: 'Mijozlar ko‘radigan rasmlar',
      src: store?.coverImage,
    },
  ];

  return (
    <AppShell
      mode="stack"
      title="Do‘konni Tahrirlash"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store?.branchId}
        </span>
      }
    >
      <div className="flex flex-col gap-5 pb-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {imageLinks.map((link) => (
            <button
              key={link.target}
              type="button"
              onClick={() => navigate(link.target, { storeId })}
              className="flex items-center gap-3 p-3 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 shadow-sm text-left cursor-pointer"
            >
              <SafeImage
                src={link.src}
                alt=""
                className="w-14 h-14 rounded-xl object-cover shrink-0"
                fallbackIcon="photo"
              />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-on-surface dark:text-white">{link.title}</span>
                <span className="block text-xs text-on-surface-variant dark:text-slate-400">{link.hint}</span>
              </span>
              <span className="material-symbols-outlined text-outline" aria-hidden="true">chevron_right</span>
            </button>
          ))}
        </div>

        {failed && (
          <div className="flex flex-col items-center gap-2 py-6">
            <p className="text-sm text-on-surface-variant dark:text-slate-400">
              Do‘kon ma’lumotlarini yuklab bo‘lmadi
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className="px-4 h-10 rounded-lg bg-surface-container-high dark:bg-slate-800 text-primary text-sm font-semibold cursor-pointer"
            >
              Qayta urinish
            </button>
          </div>
        )}
        {!form && !failed && (
          <p className="text-sm text-center text-on-surface-variant dark:text-slate-400 py-6">
            Ma’lumotlar yuklanmoqda...
          </p>
        )}

        {form && (
          <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className={`lg:col-span-7 space-y-4 ${CARD}`}>
                <h3 className="text-sm font-bold text-on-surface dark:text-white">Asosiy ma’lumotlar</h3>
                <div>
                  <label htmlFor="store-name" className={LABEL}>Do‘kon nomi *</label>
                  <input
                    id="store-name"
                    type="text"
                    required
                    maxLength={100}
                    value={form.name}
                    onChange={(e) => set({ name: e.target.value })}
                    className={`${INPUT} h-11`}
                  />
                </div>
                <div>
                  <label htmlFor="store-phone" className={LABEL}>Aloqa telefoni</label>
                  <input
                    id="store-phone"
                    type="tel"
                    maxLength={20}
                    placeholder="+998 90 123 45 67"
                    value={form.phone}
                    onChange={(e) => set({ phone: e.target.value })}
                    className={`${INPUT} h-11`}
                  />
                </div>
                <div>
                  <label htmlFor="store-description" className={LABEL}>Do‘kon tavsifi</label>
                  <textarea
                    id="store-description"
                    rows={4}
                    value={form.description}
                    onChange={(e) => set({ description: e.target.value })}
                    className={`${INPUT} py-3 resize-y`}
                  />
                </div>
                {venueTypes.length > 0 && (
                  <fieldset>
                    <legend className={LABEL}>Faoliyat turlari</legend>
                    <div className="flex flex-wrap gap-2">
                      {venueTypes.map((v) => {
                        const active = form.venueTypeIds.includes(v.id);
                        return (
                          <button
                            key={v.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() =>
                              set({
                                venueTypeIds: active
                                  ? form.venueTypeIds.filter((id) => id !== v.id)
                                  : [...form.venueTypeIds, v.id],
                              })
                            }
                            className={`px-3 h-9 rounded-full text-xs font-semibold cursor-pointer ${
                              active
                                ? 'bg-primary text-on-primary'
                                : 'bg-surface-container dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                            }`}
                          >
                            {v.name}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
              </div>

              <div className={`lg:col-span-5 space-y-4 h-fit ${CARD}`}>
                <h3 className="text-sm font-bold text-on-surface dark:text-white">Manzil va joylashuv</h3>
                <div>
                  <label htmlFor="store-address" className={LABEL}>To‘liq manzil</label>
                  <input
                    id="store-address"
                    type="text"
                    maxLength={255}
                    value={form.address}
                    onChange={(e) => set({ address: e.target.value })}
                    className={`${INPUT} h-11`}
                  />
                </div>
                <div>
                  <p className={LABEL}>Xaritadagi nuqta</p>
                  <p className="text-sm tabular-nums mb-2">
                    {store.latitude != null && store.longitude != null
                      ? `${store.latitude.toFixed(6)}, ${store.longitude.toFixed(6)}`
                      : 'Belgilanmagan'}
                  </p>
                  <button
                    type="button"
                    disabled={savingLocation}
                    onClick={() => setPicking(true)}
                    className="w-full h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-primary text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">location_on</span>
                    {savingLocation ? 'Saqlanmoqda…' : 'Xaritada belgilash'}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={goBack}
                className="flex-1 sm:flex-none sm:px-6 h-12 rounded-xl bg-surface-container dark:bg-slate-800 text-sm font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-none sm:px-8 h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-sm cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saqlanmoqda...' : 'O‘zgarishlarni saqlash'}
              </button>
            </div>
          </form>
        )}
      </div>
      {picking && (
        <LocationPicker
          initial={store.latitude != null && store.longitude != null ? { lat: store.latitude, lng: store.longitude } : null}
          onClose={() => setPicking(false)}
          onConfirm={(point) => {
            setPicking(false);
            setSavingLocation(true);
            void updateStoreLocation(store.id, point.lat, point.lng).finally(() => setSavingLocation(false));
          }}
        />
      )}
    </AppShell>
  );
};
