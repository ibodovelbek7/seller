import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { DaySchedule } from '../types';

const DEFAULT_WEEK_SCHEDULE: DaySchedule[] = [
  { key: 'mon', short: 'Du', label: 'Dushanba', isOpen: true, openTime: '09:00', closeTime: '22:00' },
  { key: 'tue', short: 'Se', label: 'Seshanba', isOpen: true, openTime: '09:00', closeTime: '22:00' },
  { key: 'wed', short: 'Ch', label: 'Chorshanba', isOpen: true, openTime: '09:00', closeTime: '22:00' },
  { key: 'thu', short: 'Pa', label: 'Payshanba', isOpen: true, openTime: '09:00', closeTime: '22:00' },
  { key: 'fri', short: 'Ju', label: 'Juma', isOpen: true, openTime: '09:00', closeTime: '22:00' },
  { key: 'sat', short: 'Sh', label: 'Shanba', isOpen: true, openTime: '09:00', closeTime: '22:00' },
  { key: 'sun', short: 'Ya', label: 'Yakshanba', isOpen: true, openTime: '10:00', closeTime: '21:00' },
];

export const WorkingHoursScreen: React.FC = () => {
  const { stores, selectedStoreId, saveStoreWorkingHours, goBack, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [is247, setIs247] = useState<boolean>(store?.is247 ?? false);
  const [days, setDays] = useState<DaySchedule[]>(() =>
    store && store.workingHours.length > 0
      ? store.workingHours.map((d) => ({ ...d }))
      : DEFAULT_WEEK_SCHEDULE.map((d) => ({ ...d }))
  );
  const [isModified, setIsModified] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!store) return;
    setIs247(store.is247);
    setDays(
      store.workingHours.length > 0
        ? store.workingHours.map((d) => ({ ...d }))
        : DEFAULT_WEEK_SCHEDULE.map((d) => ({ ...d }))
    );
    setIsModified(false);
  }, [store?.id, store?.hoursLabel, store?.workingHours]);

  if (!store) {
    return (
      <AppShell mode="stack" title="Ish Vaqtlari">
        <div className="p-6 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 text-center text-sm text-outline">
          Do‘kon ma’lumotlari yuklanmoqda...
        </div>
      </AppShell>
    );
  }

  const openDaysCount = days.filter((d) => d.isOpen).length;

  const handleToggle247 = (checked: boolean) => {
    setIs247(checked);
    setIsModified(true);
    if (checked) {
      setDays((prev) =>
        prev.map((d) => ({ ...d, isOpen: true, openTime: '00:00', closeTime: '23:59' }))
      );
    }
  };

  const source = days.find((d) => d.isOpen) ?? days[0];
  const handleCopyAll = () => {
    setIs247(false);
    setIsModified(true);
    setDays((prev) =>
      prev.map((d) => ({ ...d, isOpen: true, openTime: source.openTime, closeTime: source.closeTime }))
    );
    showToast(`Barcha kunlarga ${source.openTime} - ${source.closeTime} qo‘yildi`, 'content_copy');
  };

  const toggleDay = (key: string) => {
    setIsModified(true);
    setDays((prev) =>
      prev.map((d) => (d.key === key ? { ...d, isOpen: !d.isOpen } : d))
    );
  };

  const updateTime = (key: string, field: 'openTime' | 'closeTime', value: string) => {
    setIsModified(true);
    setDays((prev) => prev.map((d) => (d.key === key ? { ...d, [field]: value } : d)));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await saveStoreWorkingHours(store.id, is247, days);
      setIsModified(false);
    } catch {
      // toast already shown by AppContext
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Ish Vaqtlari"
      rightAction={
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="px-3 py-1.5 rounded-lg bg-primary-container disabled:opacity-60 text-on-primary-container text-xs font-semibold flex items-center gap-1 shadow-sm active:scale-95 transition-all cursor-pointer"
        >
          <span className={`material-symbols-outlined text-[17px] ${saving ? 'animate-spin' : ''}`}>
            {saving ? 'progress_activity' : 'done_all'}
          </span>
          <span>{saving ? 'Saqlanmoqda...' : 'Saqlash'}</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-20">
        {/* Top Subtle Status Sub-Bar */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex w-2.5 h-2.5 rounded-full bg-primary" />
            <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-300">
              Rejim: {is247 ? '24/7 Kechayu-kunduz' : 'Standart jadval'}
            </span>
          </div>
          <span className="text-xs font-semibold text-primary uppercase tracking-wider bg-secondary-container px-2.5 py-0.5 rounded-full">
            {openDaysCount} kun faol
          </span>
        </div>

        {/* Store Quick Config Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0 shadow-sm">
              <span className="material-symbols-outlined text-[26px]">{store.categoryIcon}</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="text-base font-bold text-on-surface dark:text-white truncate">
                  {store.name}
                </h2>
                <span className="material-symbols-outlined text-primary text-[18px]">
                  verified
                </span>
              </div>
              <p className="text-xs text-on-surface-variant dark:text-slate-400">
                ID: {store.code} • {store.category}
              </p>
            </div>
          </div>

          {/* 24/7 Global Toggle */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low dark:bg-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-surface-container-high dark:bg-slate-700 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[20px]">all_inclusive</span>
              </div>
              <div>
                <div className="text-sm font-semibold text-on-surface dark:text-white">
                  24/7 Kechayu-kunduz ishlash
                </div>
                <div className="text-xs text-on-surface-variant dark:text-slate-400">
                  Tanaffussiz avtomatik qabul
                </div>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={is247}
                onChange={(e) => handleToggle247(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-12 h-7 bg-surface-container-highest dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:start-[3px] after:bg-white after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-primary shadow-inner" />
            </label>
          </div>

          {/* Quick Bulk Action Button */}
          <button
            type="button"
            onClick={handleCopyAll}
            className="w-full py-2.5 px-4 rounded-lg bg-secondary-fixed text-on-secondary-fixed text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">content_copy</span>
            <span>{source.label} vaqtini barcha kunlarga qo‘yish ({source.openTime} - {source.closeTime})</span>
          </button>

          {/* Operational Notice */}
          <div className="flex gap-2.5 p-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300">
            <span className="material-symbols-outlined text-primary text-[20px] shrink-0 mt-0.5">
              info
            </span>
            <p className="text-xs leading-relaxed">
              Belgilangan ish vaqtida mijozlar OlibKel ilovasi orqali buyurtma bera oladilar. Do‘kon yopilganda buyurtma qabul qilish avtomatik to‘xtatiladi.
            </p>
          </div>
        </div>

        {/* Section Title */}
        <div className="flex items-center gap-2 pt-1">
          <span className="material-symbols-outlined text-primary text-[20px]">calendar_month</span>
          <h3 className="text-base font-bold text-on-surface dark:text-white">
            Haftalik ish tartibi
          </h3>
        </div>

        {/* 7-Day Schedule Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {days.map((day) => (
            <div
              key={day.key}
              className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 transition-all"
            >
              <div className="flex items-center justify-between pb-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                      day.key === 'fri' || day.key === 'juma'
                        ? 'bg-primary-fixed text-on-primary-fixed-variant'
                        : 'bg-secondary-container text-on-secondary-container'
                    }`}
                  >
                    {day.short}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-on-surface dark:text-white">
                      {day.label}
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${
                        day.isOpen
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-container-highest dark:bg-slate-800 text-on-surface-variant'
                      }`}
                    >
                      {day.isOpen ? 'Ochiq' : 'Yopiq'}
                    </span>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={day.isOpen}
                    onChange={() => toggleDay(day.key)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-highest dark:bg-slate-700 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary" />
                </label>
              </div>

              <div
                className={`flex flex-col gap-2.5 pt-1 transition-opacity ${
                  day.isOpen ? 'opacity-100' : 'opacity-40 pointer-events-none'
                }`}
              >
                <div className="flex items-center gap-2">
                  <label className="flex-1 flex items-center justify-between bg-surface-container-low dark:bg-slate-800 px-3 py-2 rounded-lg">
                    <span className="text-[11px] text-on-surface-variant dark:text-slate-400 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px] text-primary">
                        schedule
                      </span>
                      Ochilish
                    </span>
                    <input
                      type="time"
                      value={day.openTime}
                      onChange={(e) => updateTime(day.key, 'openTime', e.target.value)}
                      className="bg-transparent text-xs font-bold text-on-surface dark:text-white focus:outline-none tabular-nums"
                    />
                  </label>
                  <span className="text-on-surface-variant text-xs">—</span>
                  <label className="flex-1 flex items-center justify-between bg-surface-container-low dark:bg-slate-800 px-3 py-2 rounded-lg">
                    <span className="text-[11px] text-on-surface-variant dark:text-slate-400 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px] text-primary">
                        lock_clock
                      </span>
                      Yopilish
                    </span>
                    <input
                      type="time"
                      value={day.closeTime}
                      onChange={(e) => updateTime(day.key, 'closeTime', e.target.value)}
                      className="bg-transparent text-xs font-bold text-on-surface dark:text-white focus:outline-none tabular-nums"
                    />
                  </label>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 lg:left-72 z-40 bg-surface/95 dark:bg-slate-900/95 backdrop-blur-lg pb-safe px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] border-t border-surface-container dark:border-slate-800">
        <div className="max-w-3xl mx-auto flex flex-col gap-2">
          {isModified && (
            <div className="inline-flex items-center justify-center gap-1.5 py-1 px-3 rounded-full bg-secondary-container text-on-secondary-container mx-auto text-xs font-semibold">
              <span className="material-symbols-outlined text-[16px]">edit_note</span>
              <span>Saqlanmagan o‘zgarishlar mavjud</span>
            </div>
          )}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              className="flex-1 h-12 rounded-xl bg-surface-container-highest dark:bg-slate-800 text-on-surface dark:text-white text-sm font-semibold active:scale-95 transition-all cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="flex-[2] h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-60 text-on-primary text-sm font-semibold shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className={`material-symbols-outlined text-[20px] ${saving ? 'animate-spin' : ''}`}>
                {saving ? 'progress_activity' : 'check_circle'}
              </span>
              <span>{saving ? 'Saqlanmoqda...' : 'O‘zgarishlarni saqlash'}</span>
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
