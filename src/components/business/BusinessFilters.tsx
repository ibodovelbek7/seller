import React from 'react';
import type { BusinessOverview, BusinessPayment, BusinessPeriod, BusinessSelection } from '../../services/businessApi';
import { formatPeriodRange } from '../../utils/analyticsPeriod';
import { PAYMENT_LABELS, rangeProblem, stepPeriod } from '../../utils/business';
import { getTashkentTodayIso } from '../../utils/expenseMeta';
import { chip, field, muted, panel } from './ui';

const PERIODS: Array<{ id: BusinessPeriod; label: string }> = [
  { id: 'today', label: 'Bugun' },
  { id: 'yesterday', label: 'Kecha' },
  { id: 'week', label: 'Shu hafta' },
  { id: 'month', label: 'Shu oy' },
  { id: 'year', label: 'Shu yil' },
  { id: 'custom', label: 'Oraliq' },
];

const CHANNELS = [
  { id: 'all', label: 'POS va onlayn' },
  { id: 'pos', label: 'Faqat POS' },
  { id: 'online', label: 'Faqat onlayn' },
] as const;

export const BusinessFilters: React.FC<{
  value: BusinessSelection;
  onChange: (next: BusinessSelection) => void;
  stores: Array<{ id: string; name: string }>;
  data: BusinessOverview | null;
  productName?: string | null;
}> = ({ value, onChange, stores, data, productName }) => {
  const today = getTashkentTodayIso();
  const bounds = data?.period;
  const set = (patch: Partial<BusinessSelection>) => onChange({ ...value, ...patch });
  const previous = bounds && stepPeriod(value, bounds, -1, today);
  const next = bounds && stepPeriod(value, bounds, 1, today);
  const options = data?.filters.options;
  const narrowed =
    value.channel !== 'all' || value.productId || value.categoryId || value.payment || value.staffId;
  const until = bounds?.previous_until?.slice(11, 16);
  const problem = rangeProblem(value);
  return (
    <section className={`${panel} p-3 space-y-3`}>
      <div className="flex gap-1.5 overflow-x-auto">
        <button
          type="button"
          aria-label="Oldingi davr"
          disabled={!previous}
          onClick={() => previous && onChange(previous)}
          className={`${chip(false)} disabled:opacity-40`}
        >
          <span className="material-symbols-outlined text-[18px] align-middle">chevron_left</span>
        </button>
        {PERIODS.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={value.period === p.id}
            onClick={() =>
              set(
                p.id === 'custom'
                  ? {
                      period: 'custom',
                      from: value.from ?? bounds?.from ?? `${today.slice(0, 8)}01`,
                      to: value.to ?? bounds?.to ?? today,
                    }
                  : { period: p.id, from: undefined, to: undefined }
              )
            }
            className={chip(value.period === p.id)}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          aria-label="Keyingi davr"
          disabled={!next}
          onClick={() => next && onChange(next)}
          className={`${chip(false)} disabled:opacity-40`}
        >
          <span className="material-symbols-outlined text-[18px] align-middle">chevron_right</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {value.period === 'custom' && (
          <>
            <input
              type="date"
              aria-label="Boshlanish sanasi"
              value={value.from ?? ''}
              max={today}
              aria-invalid={Boolean(problem)}
              onChange={(e) => set({ from: e.target.value })}
              className={field}
            />
            <input
              type="date"
              aria-label="Tugash sanasi"
              value={value.to ?? ''}
              max={today}
              aria-invalid={Boolean(problem)}
              onChange={(e) => set({ to: e.target.value })}
              className={field}
            />
          </>
        )}
        {stores.length > 1 && (
          <select
            aria-label="Do‘kon"
            value={value.storeId}
            onChange={(e) =>
              set({ storeId: e.target.value, categoryId: undefined, productId: undefined, staffId: undefined })
            }
            className={field}
          >
            <option value="all">Barcha do‘konlar ({stores.length})</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Savdo kanali"
          value={value.channel}
          onChange={(e) => set({ channel: e.target.value as BusinessSelection['channel'] })}
          className={field}
        >
          {CHANNELS.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Kategoriya"
          value={value.categoryId ?? ''}
          onChange={(e) => set({ categoryId: Number(e.target.value) || undefined })}
          className={field}
        >
          <option value="">Barcha kategoriyalar</option>
          {options?.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="To‘lov turi"
          value={value.payment ?? ''}
          onChange={(e) => set({ payment: (e.target.value || undefined) as BusinessPayment | undefined })}
          className={field}
        >
          <option value="">Barcha to‘lovlar</option>
          {(Object.keys(PAYMENT_LABELS) as BusinessPayment[]).map((p) => (
            <option key={p} value={p}>
              {PAYMENT_LABELS[p]}
            </option>
          ))}
        </select>
        <select
          aria-label="Xodim"
          value={value.staffId ?? ''}
          onChange={(e) => set({ staffId: Number(e.target.value) || undefined })}
          className={field}
        >
          <option value="">Barcha xodimlar</option>
          {value.staffId && !options?.staff.some((s) => s.id === value.staffId) && (
            <option value={value.staffId}>Tanlangan xodim</option>
          )}
          {options?.staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name || `Xodim ${s.id}`}
            </option>
          ))}
        </select>
        {value.productId && (
          <button type="button" className={chip(true)} onClick={() => set({ productId: undefined })}>
            {productName || 'Tanlangan mahsulot'} ✕
          </button>
        )}
        {narrowed && (
          <button
            type="button"
            className={chip(false)}
            onClick={() =>
              set({ channel: 'all', productId: undefined, categoryId: undefined, payment: undefined, staffId: undefined })
            }
          >
            Filtrlarni tozalash
          </button>
        )}
      </div>

      {problem && (
        <div role="alert" className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
          <span>{problem} Hisobot sanalar to‘g‘rilangach chiqadi.</span>
          {value.from && value.to && value.from > value.to && (
            <button type="button" className={chip(false)} onClick={() => set({ from: value.to, to: value.from })}>
              Sanalarni almashtirish
            </button>
          )}
        </div>
      )}
      {bounds && (
        <p className={`text-xs tabular-nums ${muted}`}>
          <b className="text-on-surface dark:text-white">{formatPeriodRange(bounds.from, bounds.to)}</b>
          {' · '}taqqoslash: {formatPeriodRange(bounds.previous_from, bounds.previous_to)}
          {until && ` (oxirgi kun soat ${until} gacha, chunki bugun hali tugamagan)`}
          {bounds.to > today && bounds.from <= today && '. Hali kelmagan kunlar taqqoslashga kirmaydi'} · Toshkent vaqti
        </p>
      )}
      {value.payment && ['cash', 'card', 'debt', 'unknown'].includes(value.payment) && (
        <p className={`text-xs ${muted}`}>
          Aralash to‘langan chekning faqat shu to‘lovga tegishli puli hisoblanadi. Mahsulot soni bo‘linmaydi,
          to‘liq ko‘rsatiladi.
        </p>
      )}
      {data && !data.expenses_included && (
        <p className="text-xs text-amber-800 dark:text-amber-300">
          Filtr savdoning bir qismini ko‘rsatyapti. Ijara va ish haqi butun do‘konga tegishli bo‘lgani uchun
          xarajat va sof foyda bu yerda hisoblanmaydi.
        </p>
      )}
    </section>
  );
};
