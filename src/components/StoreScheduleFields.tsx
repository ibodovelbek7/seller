import React from 'react';
import type { DaySchedule } from '../types';

interface Props {
  days: DaySchedule[];
  setDays: React.Dispatch<React.SetStateAction<DaySchedule[]>>;
  alwaysOpen: boolean;
  setAlwaysOpen: (value: boolean) => void;
}

export function StoreScheduleFields({ days, setDays, alwaysOpen, setAlwaysOpen }: Props) {
  function update(index: number, patch: Partial<DaySchedule>) {
    setDays(prev => prev.map((day, i) => i === index ? { ...day, ...patch } : day));
  }

  return (
    <fieldset className="min-w-0 rounded-2xl border border-outline-variant/60 px-3 pb-3">
      <legend className="px-1 font-bold">Ish vaqti</legend>
      <label className="flex items-center gap-2 py-3">
        <input type="checkbox" className="size-4 accent-primary" checked={alwaysOpen}
          onChange={e => setAlwaysOpen(e.target.checked)} />
        24/7 · Har kuni kecha-yu kunduz
      </label>
      {!alwaysOpen && <>
        <button type="button" className="mb-2 text-left text-primary font-semibold"
          disabled={!days[0].isOpen || !days[0].openTime || !days[0].closeTime}
          onClick={() => setDays(prev => prev.map(day => day.isOpen
            ? { ...day, openTime: prev[0].openTime, closeTime: prev[0].closeTime } : day))}>
          Dushanba vaqtini barcha ish kunlariga qo‘llash
        </button>
        {days.map((day, index) => (
          <div key={day.key} className="flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/40 py-2">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={day.isOpen} className="size-4 accent-primary"
                onChange={e => update(index, { isOpen: e.target.checked })} />
              {day.label}
            </label>
            {day.isOpen ? <div className="flex min-w-0 items-center gap-1.5">
              <input type="time" required aria-label={day.label + ' ochilish'} value={day.openTime}
                className="w-28 min-w-0 rounded-lg bg-surface-container-low dark:bg-slate-800 p-2"
                onChange={e => update(index, { openTime: e.target.value })} />
              <span>–</span>
              <input type="time" required aria-label={day.label + ' yopilish'} value={day.closeTime}
                className="w-28 min-w-0 rounded-lg bg-surface-container-low dark:bg-slate-800 p-2"
                onChange={e => update(index, { closeTime: e.target.value })} />
            </div> : <span className="text-xs text-outline">Dam olish kuni</span>}
          </div>
        ))}
        <p className="text-xs text-on-surface-variant">Yopilish vaqti ochilishdan oldin bo‘lsa, smena ertasi kuni tugaydi.</p>
      </>}
    </fieldset>
  );
}
