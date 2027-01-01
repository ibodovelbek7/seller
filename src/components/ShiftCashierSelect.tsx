import React from 'react';
import { useServerData } from '../hooks/useServerData';
import { posApi } from '../services/posApi';

/**
 * Yangi smena kimga yozilishini tanlash. Tanlash huquqi bo‘lmasa yoki sotuvchi xodim bo‘lmasa
 * ko‘rinmaydi: smena uni ochgan odamga yoziladi.
 */
export const ShiftCashierSelect: React.FC<{
  storeId: string;
  /** null — smenani ochayotgan odamning o‘zi. */
  value: number | null;
  onChange: (cashierId: number | null) => void;
}> = ({ storeId, value, onChange }) => {
  const { data } = useServerData(`shift-cashiers|${storeId}`, (signal) =>
    posApi.getShiftCashiers(storeId, signal)
  );
  const people = data?.items ?? [];
  if (people.length < 2) return null;
  return (
    <div>
      <label htmlFor="shift-cashier" className="text-xs font-semibold block mb-1">
        Smena kassiri
      </label>
      <select
        id="shift-cashier"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
        className="w-full h-12 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-primary cursor-pointer"
      >
        {people.map((p) => (
          <option key={p.user_id} value={p.is_me ? '' : p.user_id}>
            {p.is_me ? `O‘zim (${p.full_name || 'men'})` : `${p.full_name || 'Xodim'} · ${p.role || 'Do‘kon egasi'}`}
          </option>
        ))}
      </select>
      <p className="text-[11px] text-outline mt-1">
        Kassadagi pul uchun shu odam javob beradi. Savdolar esa kim sotgan bo‘lsa, o‘sha akkauntga yoziladi.
      </p>
    </div>
  );
};
