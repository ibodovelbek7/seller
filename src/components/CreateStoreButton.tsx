import React, { useEffect, useRef, useState } from 'react';
import { mapWorkingHoursFromServer, mapWorkingHoursToServer } from '../utils/apiMappers';
import { StoreScheduleFields } from './StoreScheduleFields';
import { createPortal } from 'react-dom';
import { useApp } from '../context/AppContext';
import { getReadableErrorMessage } from '../services/apiClient';
import { storesApi, type StoreKind, type StoreRegion, type VenueTypeDto } from '../services/storesApi';

const kinds: Record<StoreKind, string> = {
  grocery: 'Oziq-ovqat do‘koni', restaurant: 'Restoran yoki kafe',
  pharmacy: 'Dorixona', shop: 'Boshqa do‘kon',
};
const field = 'block mt-1 w-full min-w-0 rounded-xl bg-surface-container-low dark:bg-slate-800 px-3 py-3 text-base font-normal outline-none focus:ring-2 focus:ring-primary';
const primary = 'rounded-xl bg-primary text-on-primary font-semibold px-4 py-3 disabled:opacity-50 cursor-pointer';

export function CreateStoreButton() {
  const { userRole, authUser } = useApp();
  const [open, setOpen] = useState(false);
  const role = (authUser?.role || userRole || '').toUpperCase();
  if (!['SELLER', 'ADMIN', 'SUPER_ADMIN'].includes(role)) return null;

  return <>
    <button type="button" className={primary + ' flex items-center justify-center gap-2 self-start'}
      onClick={() => setOpen(true)}>
      <span className="material-symbols-outlined" aria-hidden="true">add_business</span>
      Yangi do‘kon
    </button>
    {open && createPortal(<CreateStoreDialog close={() => setOpen(false)} />, document.body)}
  </>;
}

function CreateStoreDialog({ close }: { close: () => void }) {
  const { refreshStores, authUser, showToast, navigate } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<StoreKind>('grocery');
  const [venues, setVenues] = useState<VenueTypeDto[]>([]);
  const [formats, setFormats] = useState<number[]>([]);
  const [regions, setRegions] = useState<StoreRegion[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [days, setDays] = useState(() => mapWorkingHoursFromServer([]));
  const [alwaysOpen, setAlwaysOpen] = useState(false);
  const [created, setCreated] = useState<Awaited<ReturnType<typeof storesApi.createStore>> | null>(null);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [error, setError] = useState('');
  const available = venues.filter(v => (v.store_types?.length ? v.store_types : [v.store_type]).includes(kind));
  const districts = regions.filter(r => r.type === 'district');
  const submitting = useRef(false);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setFailed(false);
    Promise.all([storesApi.getVenueTypes(), storesApi.getServiceRegions()])
      .then(([list, areas]) => {
        if (!live) return;
        setVenues(list);
        setRegions(areas);
      })
      .catch(() => { if (live) setFailed(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [attempt]);

  function locate() {
    if (!navigator.geolocation) return setError('Qurilmada joylashuvni aniqlash imkoni yo‘q.');
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLat(coords.latitude.toFixed(6));
      setLng(coords.longitude.toFixed(6));
      setLocating(false);
    }, () => {
      setLocating(false);
      setError('Joylashuv aniqlanmadi. Hududni tanlang yoki koordinatalarni qo‘lda kiriting.');
    }, { enableHighAccuracy: true, timeout: 12000 });
  }

  function dismiss() {
    if (saving) return;
    if (created) {
      void refreshStores();
      navigate('stores');
      showToast('Do‘kon yaratildi. Ish vaqtini do‘kon sozlamalarida saqlang.', 'schedule');
    }
    close();
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting.current || loading || failed || locating) return;
    if (!alwaysOpen && days.some(d => d.isOpen && (!d.openTime || !d.closeTime || d.openTime === d.closeTime))) {
      return setError('Ochilish va yopilish vaqtlarini tekshiring. Kecha-yu kunduz ishlash uchun 24/7 ni tanlang.');
    }
    const body = new FormData(e.currentTarget);
    if (!created) {
      for (const [key, value] of Array.from(body.entries())) {
        if (typeof value === 'string') {
          if (value.trim()) body.set(key, value.trim());
          else body.delete(key);
        } else if (!value.size) body.delete(key);
      }
      if (!body.has('name') || !body.has('phone') || !body.has('address')) {
        return setError('Nom, telefon va manzilni kiriting.');
      }
      if (available.length && !formats.length) return setError('Kamida bitta faoliyat turini tanlang.');
      if (formats.length) body.set('venue_type_ids', JSON.stringify(formats));
      if (Boolean(lat) !== Boolean(lng)) return setError('Ikkala koordinatani ham kiriting.');
      if (!body.has('region_id') && !lat) return setError('Xizmat hududini tanlang yoki do‘kon joylashuvini kiriting.');
    }
    setError('');
    submitting.current = true;
    setSaving(true);
    let store = created;
    try {
      if (!store) {
        store = await storesApi.createStore(kind, body);
        setCreated(store);
      }
      const schedule = alwaysOpen
        ? days.map(day => ({ ...day, isOpen: true, openTime: '00:00', closeTime: '00:00' }))
        : days;
      await storesApi.updateWorkingHours(store.id, mapWorkingHoursToServer(schedule));
    } catch (err) {
      setError(store
        ? 'Do‘kon yaratildi, ammo ish vaqti saqlanmadi. Jadvalni qayta yuboring.'
        : getReadableErrorMessage(err, 'Do‘konni yaratib bo‘lmadi.'));
      submitting.current = false;
      setSaving(false);
      return;
    }
    await refreshStores();
    close();
    navigate('stores');
    showToast(store.is_verified ? 'Do‘kon va ish jadvali saqlandi' : 'Do‘kon yaratildi va tekshiruvga yuborildi', 'check_circle');
  }

  return (
    <dialog ref={dialog} aria-labelledby="create-store-title" onCancel={e => { e.preventDefault(); dismiss(); }}
      className="m-auto max-h-[92dvh] w-[94vw] max-w-xl rounded-3xl bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white shadow-xl backdrop:bg-black/50">
      <form onSubmit={submit} className="flex max-h-[92dvh] flex-col text-sm">
        <header className="flex items-center justify-between px-5 py-4 border-b border-outline-variant/40">
          <h2 id="create-store-title" className="text-lg font-bold">Yangi do‘kon</h2>
          <button type="button" disabled={saving} onClick={dismiss} aria-label="Yopish" className="material-symbols-outlined p-1">close</button>
        </header>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-5">
          {loading ? <p role="status">Hudud va faoliyat turlari yuklanmoqda…</p> : failed ?
            <p role="alert">Ma’lumotlar yuklanmadi. <button type="button" className="text-primary font-bold" onClick={() => setAttempt(n => n + 1)}>Qayta urinish</button></p> :
            <fieldset disabled={saving} className="min-w-0 space-y-4 font-medium">
              {created ? <p>{created.name} · Ish vaqtini saqlash</p> : <>
              <label className="block">Do‘kon nomi *
                <input name="name" required maxLength={150} autoComplete="organization" className={field} />
              </label>
              <label className="block">Yo‘nalish *
                <select className={field} value={kind} onChange={e => {
                  setKind(e.target.value as StoreKind); setFormats([]); setError('');
                }}>
                  {Object.entries(kinds).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
                </select>
              </label>
              {!!available.length && <fieldset>
                <legend>Faoliyat turi * · {formats.length} ta tanlandi</legend>
                <div className="mt-2 max-h-40 overflow-y-auto rounded-xl border border-outline-variant/50 p-2">
                  {available.map(v => <label key={v.id} className="flex items-center gap-3 p-2 cursor-pointer">
                    <input type="checkbox" className="h-4 w-4 accent-primary" checked={formats.includes(v.id)}
                      onChange={e => setFormats(e.target.checked ? [...formats, v.id] : formats.filter(id => id !== v.id))} />
                    {v.name}
                  </label>)}
                </div>
              </fieldset>}
              <div className="grid gap-3 sm:grid-cols-2">
                <label>Telefon *<input type="tel" required name="phone" defaultValue={authUser?.phone_number || ''} placeholder="+998 90 123 45 67" maxLength={24} className={field} /></label>
                <label>Email<input type="email" name="email" className={field} /></label>
              </div>
              <label className="block">Xizmat hududi
                <select name="region_id" className={field} defaultValue="">
                  <option value="">Koordinatalardan aniqlash</option>
                  {districts.map(d => <option key={d.id} value={d.id}>
                    {[regions.find(r => r.id === d.parent_id)?.name, d.name].filter(Boolean).join(' · ')}
                  </option>)}
                </select>
              </label>
              <label className="block">Manzil *<input name="address" autoComplete="street-address" required className={field} /></label>
              <button type="button" disabled={locating} className="flex gap-2 text-primary font-semibold items-center" onClick={locate}>
                <span className="material-symbols-outlined">my_location</span>
                {locating ? 'Aniqlanmoqda…' : 'Hozirgi joylashuvni olish'}
              </button>
              <div className="grid grid-cols-2 gap-3">
                <label>Kenglik<input name="latitude" type="number" min="-90" max="90" step="any" className={field} value={lat} onChange={e => setLat(e.target.value)} /></label>
                <label>Uzunlik<input name="longitude" type="number" min="-180" max="180" step="any" className={field} value={lng} onChange={e => setLng(e.target.value)} /></label>
              </div>
              {kind === 'shop' && <label className="block">Do‘kon ixtisosligi
                <input name="shop_type" maxLength={50} placeholder="Masalan, elektronika" className={field} />
              </label>}
              {kind === 'restaurant' && <label className="block">Oshxona turi
                <input name="cuisine_type" placeholder="Masalan, o‘zbek taomlari" className={field} />
              </label>}
              {kind === 'restaurant' && <label className="block">O‘rtacha tayyorlash vaqti (daqiqa)
                <input type="number" min="1" name="average_prep_time" className={field} />
              </label>}
              <label className="block">Tavsif<textarea name="description" rows={2} className={field} /></label>
              <label className="block">Do‘kon rasmi<input type="file" name="image" accept="image/jpeg,image/png,image/webp" className={field} /></label>
              </>}
              <StoreScheduleFields days={days} setDays={setDays} alwaysOpen={alwaysOpen} setAlwaysOpen={setAlwaysOpen} />
            </fieldset>}
        </div>
        <footer className="border-t border-outline-variant/40 px-5 py-4">
          {error && <p role="alert" className="text-error mb-2">{error}</p>}
          <button disabled={saving || locating || loading || failed} className={primary + ' w-full'} type="submit">
            {saving ? 'Saqlanmoqda…' : created ? 'Jadvalni qayta saqlash' : 'Do‘kon yaratish'}
          </button>
        </footer>
      </form>
    </dialog>
  );
}
