import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { LocationPicker } from '../components/LocationPicker';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';

const STORE_CATEGORIES = [
  'Restoran & Fast Food',
  'Supermarket & Oziq-ovqat',
  'Dorixona & Tibbiyot',
  'Qahvaxona & Shirinliklar',
  'Elektronika & Aksessuarlar',
];

export const EditStoreScreen: React.FC = () => {
  const { stores, selectedStoreId, updateStoreInfo, updateStoreLocation, goBack } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [picking, setPicking] = useState(false);
  const [savingLocation, setSavingLocation] = useState(false);
  const [name, setName] = useState(store?.name || '');
  const [category, setCategory] = useState(store?.category || STORE_CATEGORIES[0]);
  const [phone, setPhone] = useState(store?.phone || '');
  const [address, setAddress] = useState(store?.address || '');
  const [landmark, setLandmark] = useState(store?.landmark || '');
  const [description, setDescription] = useState(store?.description || '');
  const [coverImage, setCoverImage] = useState(store?.coverImage || '');
  const [logoImage, setLogoImage] = useState(store?.logoImage || '');

  useEffect(() => {
    if (!store) return;
    setName(store.name || '');
    setCategory(store.category || STORE_CATEGORIES[0]);
    setPhone(store.phone || '');
    setAddress(store.address || '');
    setLandmark(store.landmark || '');
    setDescription(store.description || '');
    setCoverImage(store.coverImage || '');
    setLogoImage(store.logoImage || '');
  }, [store?.id, store?.phone, store?.address]);

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setter(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    updateStoreInfo(store.id, {
      name: name.trim(),
      category,
      phone: phone.trim(),
      address: address.trim(),
      landmark: landmark.trim(),
      description: description.trim(),
      coverImage,
      logoImage,
    });
    goBack();
  };

  return (
    <AppShell
      mode="stack"
      title="Do‘konni Tahrirlash"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
    >
      <form onSubmit={handleSave} className="flex flex-col gap-5 pb-12">
        {/* Cover & Logo Upload Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl overflow-hidden shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="relative h-40 lg:h-48 bg-surface-container-high">
            <SafeImage
              src={coverImage}
              alt={name}
              className="w-full h-full object-cover"
              fallbackIcon="storefront"
            />
            <div className="absolute inset-0 bg-black/30" />
            <label className="absolute top-3 right-3 px-3 py-1.5 rounded-xl bg-surface-container-lowest/90 text-on-surface text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm">
              <span className="material-symbols-outlined text-[16px]">photo_camera</span>
              <span>Muqovani almashtirish</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleImageUpload(e, setCoverImage)}
              />
            </label>
          </div>

          <div className="px-5 pb-5 flex items-end gap-4 -mt-10 relative z-10">
            <div className="relative w-20 h-20 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 p-1 shadow-md">
              <SafeImage
                src={logoImage}
                alt="Logo"
                className="w-full h-full rounded-xl object-cover"
                fallbackIcon="store"
              />
              <label className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md cursor-pointer">
                <span className="material-symbols-outlined text-[15px]">edit</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleImageUpload(e, setLogoImage)}
                />
              </label>
            </div>
            <div className="pb-1">
              <div className="text-sm font-bold text-on-surface dark:text-white">{name}</div>
              <div className="text-xs text-outline">Kod: {store.code}</div>
            </div>
          </div>
        </div>

        {/* Form Fields */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Asosiy ma’lumotlar
            </h3>

            <div>
              <label className="text-xs font-semibold text-on-surface-variant block mb-1">
                Do‘kon nomi *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-on-surface-variant block mb-1">
                  Kategoriya
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  {STORE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-on-surface-variant block mb-1">
                  Aloqa telefoni
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-on-surface-variant block mb-1">
                Do‘kon tavsifi
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
              />
            </div>
          </div>

          <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Manzil va joylashuv
            </h3>

            <div>
              <label className="text-xs font-semibold text-on-surface-variant block mb-1">
                To‘liq manzil
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-on-surface-variant block mb-1">
                Mo‘ljal
              </label>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <p className="text-xs font-semibold text-on-surface-variant mb-1">Xaritadagi nuqta</p>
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

        {/* Save Actions */}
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
            className="flex-1 sm:flex-none sm:px-8 h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-sm cursor-pointer"
          >
            O‘zgarishlarni saqlash
          </button>
        </div>
      </form>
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
