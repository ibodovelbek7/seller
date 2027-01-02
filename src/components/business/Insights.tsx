import React, { useState } from 'react';
import { useServerData } from '../../hooks/useServerData';
import {
  businessApi,
  type AttentionItem,
  type AttentionSort,
  type BusinessOverview,
  type BusinessSelection,
  type DayMark,
  type HeatCell,
  type RankedProduct,
  type TimeBasis,
} from '../../services/businessApi';
import { ATTENTION_LABELS, changeText, money, PAYMENT_LABELS, percentText, TIME_LABELS, trendTone, emptyDaysText, WEEKDAY_NAMES } from '../../utils/business';
import { useApp } from '../../context/AppContext';
import { formatDateShort } from '../../utils/dateFormat';
import { CATEGORY_FALLBACK } from '../../utils/expenseMeta';
import { formatQuantityWithUnit } from '../../utils/orderItems';
import { profitDateLabel } from '../../utils/profitBreakdown';
import { ErrorRetryBanner } from '../ApiStateNotice';
import { Pager } from '../Pager';
import { ListRowSkeleton } from '../Skeleton';
import { Block, chip, Empty, field, Modal, muted, panel, ProductImage, softButton, tone, usePage } from './ui';

// ---------------------------------------------------------------- diqqat

const SEVERITY = {
  high: { icon: 'error', color: 'text-rose-600 dark:text-rose-400', label: 'Muhim' },
  medium: { icon: 'warning', color: 'text-amber-600 dark:text-amber-400', label: 'E’tibor bering' },
  low: { icon: 'inventory', color: 'text-sky-700 dark:text-sky-400', label: 'Ombor' },
  info: { icon: 'info', color: 'text-on-surface-variant dark:text-slate-400', label: 'Ma’lumot' },
};

const AttentionCard: React.FC<{
  item: AttentionItem;
  onOpen: (item: AttentionItem) => void;
  onFixCost: (item: AttentionItem) => void;
}> = ({ item, onOpen, onFixCost }) => {
  const look = SEVERITY[item.severity];
  return (
    <li
      className="p-3 rounded-xl border border-surface-container dark:border-slate-800 flex gap-2.5 min-w-0"
    >
      <span className={`material-symbols-outlined text-[20px] ${look.color}`} title={look.label}>
        {look.icon}
      </span>
      <div className="min-w-0 flex-1 text-xs space-y-1">
        <p className="font-bold text-on-surface dark:text-white break-words">{item.title}</p>
        <p className={`break-words ${muted}`}>{item.reason}</p>
        <p className={`tabular-nums ${muted}`}>
          {item.amount !== null && (
            <b className={item.amount < 0 ? tone(item.amount) : 'text-on-surface dark:text-white'}>
              {money(item.amount)} so‘m ·{' '}
            </b>
          )}
          {formatDateShort(item.from)}
          {item.to !== item.from && ` – ${formatDateShort(item.to)}`}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className={softButton} onClick={() => onOpen(item)}>
            Ko‘rish
          </button>
          {item.code === 'suspicious_cost' && item.product_id && item.store_id && (
            <button type="button" className={softButton} onClick={() => onFixCost(item)}>
              Tannarxni tekshirish
            </button>
          )}
        </div>
      </div>
    </li>
  );
};

export const Attention: React.FC<{
  data: BusinessOverview;
  onOpen: (item: AttentionItem) => void;
  onFixCost: (item: AttentionItem) => void;
  onAll: () => void;
}> = ({ data, onOpen, onFixCost, onAll }) => {
  const items = data.attention;
  const total = Object.values(data.attention_counts).reduce((a, b) => a + b, 0);
  return (
    <Block
      title="Diqqat talab qiladi"
      note="Faqat bazadagi haqiqiy savdo va qoldiqlardan chiqarilgan, taxmin emas. Har turdan eng kattalari ko‘rsatiladi"
      action={
        total > 0 && (
          <button type="button" className={softButton} onClick={onAll}>
            Hammasini ko‘rish ({total})
          </button>
        )
      }
    >
      {!items.length && <Empty>Bu davrda e’tibor talab qiladigan holat topilmadi.</Empty>}
      <ul className="grid md:grid-cols-2 gap-2.5">
        {items.map((item, i) => (
          <AttentionCard key={`${item.code}-${item.product_id}-${i}`} item={item} onOpen={onOpen} onFixCost={onFixCost} />
        ))}
      </ul>
    </Block>
  );
};

const ATTENTION_SORTS: Array<{ id: AttentionSort; label: string }> = [
  { id: 'severity', label: 'Muhimligi bo‘yicha' },
  { id: 'amount', label: 'Summasi bo‘yicha' },
  { id: 'percent', label: 'Qaytarish foizi bo‘yicha' },
  { id: 'name', label: 'Nomi bo‘yicha' },
];

export const AttentionModal: React.FC<{
  selection: BusinessSelection;
  note: string;
  onClose: () => void;
  onOpen: (item: AttentionItem) => void;
  onFixCost: (item: AttentionItem) => void;
}> = ({ selection, note, onClose, onOpen, onFixCost }) => {
  const [code, setCode] = useState('');
  const [sort, setSort] = useState<AttentionSort>('severity');
  const base = JSON.stringify(selection);
  const scope = [base, code, sort].join('|');
  const [page, setPage] = usePage(scope);
  const { data, error, isLoading, reload } = useServerData(
    `${scope}|${page}`,
    (signal) => businessApi.attention(selection, { code: code || undefined, sort, page, limit: 20 }, signal),
    { errorText: 'Ogohlantirishlarni yuklab bo‘lmadi', scope: base }
  );
  const counts = Object.entries(data?.counts ?? {});
  return (
    <Modal title="Barcha ogohlantirishlar" note={note} onClose={onClose}>
      <div className="flex gap-1.5 overflow-x-auto">
        <button type="button" aria-pressed={!code} className={chip(!code)} onClick={() => setCode('')}>
          Hammasi {counts.reduce((a, [, n]) => a + n, 0)}
        </button>
        {counts.map(([id, n]) => (
          <button key={id} type="button" aria-pressed={code === id} className={chip(code === id)} onClick={() => setCode(id)}>
            {ATTENTION_LABELS[id] ?? id} {n}
          </button>
        ))}
      </div>
      <select aria-label="Saralash" value={sort} onChange={(e) => setSort(e.target.value as AttentionSort)} className={field}>
        {ATTENTION_SORTS.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <ErrorRetryBanner message={error} onRetry={reload} />}
      {!data && isLoading && <ListRowSkeleton rows={4} />}
      {data && !data.items.length && <Empty>Ogohlantirish yo‘q.</Empty>}
      <ul className={`grid md:grid-cols-2 gap-2.5 ${isLoading ? 'opacity-60' : ''}`}>
        {data?.items.map((item, i) => (
          <AttentionCard key={`${item.code}-${item.product_id}-${i}`} item={item} onOpen={onOpen} onFixCost={onFixCost} />
        ))}
      </ul>
      <Pager info={data?.pagination} onPage={setPage} disabled={isLoading} />
    </Modal>
  );
};

// ---------------------------------------------------------------- TOP

const UNIT_TITLES: Record<string, string> = { piece: 'Dona', kg: 'Kilogramm', liter: 'Litr' };
export const unitTitle = (unit: string) => UNIT_TITLES[unit] ?? unit;

type Rank = 'quantity' | 'revenue' | 'profit' | 'margin' | 'loss';
const RANKS: Array<{ id: Rank; label: string; note: string }> = [
  { id: 'quantity', label: 'Ko‘p sotilgan', note: 'Miqdor bo‘yicha. Dona, kg va litr alohida: ular bir-biri bilan solishtirilmaydi' },
  { id: 'revenue', label: 'Ko‘p tushum', note: 'Sof savdo summasi bo‘yicha' },
  { id: 'profit', label: 'Ko‘p foyda', note: 'Mahsulot foydasi bo‘yicha: savdo − tannarx − komissiya' },
  { id: 'margin', label: 'Yuqori marja', note: 'Har 100 so‘m savdodan qolgan foyda' },
  { id: 'loss', label: 'Zarar keltirgan', note: 'Eng katta zarardan boshlab' },
];

export const Rankings: React.FC<{ data: BusinessOverview; onProduct: (p: RankedProduct) => void }> = ({
  data,
  onProduct,
}) => {
  const [rank, setRank] = useState<Rank>('quantity');
  const chosen = RANKS.find((r) => r.id === rank)!;
  const groups =
    rank === 'quantity' ? data.rankings.quantity : [{ sale_unit: '', items: data.rankings[rank] }];
  const main = (p: RankedProduct) =>
    rank === 'quantity'
      ? formatQuantityWithUnit(p.quantity, p.sale_unit)
      : rank === 'revenue'
        ? money(p.net_sales)
        : rank === 'margin'
          ? percentText(p.margin_percent)
          : money(p.product_profit);
  return (
    <Block title="TOP mahsulotlar" note={chosen.note}>
      <div className="flex gap-1.5 overflow-x-auto">
        {RANKS.map((r) => (
          <button key={r.id} type="button" aria-pressed={rank === r.id} className={chip(rank === r.id)} onClick={() => setRank(r.id)}>
            {r.label}
          </button>
        ))}
      </div>
      {!groups.some((g) => g.items.length) && (
        <Empty>{rank === 'loss' ? 'Zarar keltirgan mahsulot yo‘q.' : 'Bu davrda mos mahsulot yo‘q.'}</Empty>
      )}
      {groups.map((g) => (
        <div key={g.sale_unit || rank}>
          {g.sale_unit && <h3 className={`text-xs font-bold mb-1 ${muted}`}>{unitTitle(g.sale_unit)}</h3>}
          <ol className="divide-y divide-surface-container dark:divide-slate-800">
            {g.items.map((p, i) => (
              <li key={p.product_id}>
                <button
                  type="button"
                  onClick={() => onProduct(p)}
                  className="w-full py-2 flex items-center gap-2.5 text-left text-xs cursor-pointer hover:bg-surface-container-low dark:hover:bg-slate-800 rounded-lg"
                >
                  <span className={`w-5 text-right tabular-nums ${muted}`}>{i + 1}</span>
                  <ProductImage src={p.image_url} name={p.name} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-on-surface dark:text-white break-words">
                      {p.name ?? 'Nomsiz mahsulot'}
                    </span>
                    <span className={`block tabular-nums ${muted}`}>
                      {formatQuantityWithUnit(p.quantity, p.sale_unit)} · savdo {money(p.net_sales)} · foyda{' '}
                      {money(p.product_profit)}
                      {!p.profit_complete && p.product_profit !== null && ' (qisman)'}
                    </span>
                  </span>
                  <b
                    className={`tabular-nums text-right ${
                      (rank === 'profit' || rank === 'loss') ? tone(p.product_profit) : 'text-on-surface dark:text-white'
                    }`}
                  >
                    {main(p)}
                  </b>
                </button>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </Block>
  );
};

// ---------------------------------------------------------------- kunlar va soatlar

const WEEKDAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
type HeatKey = 'transactions' | 'net_sales' | 'product_profit';
const HEAT: Array<{ id: HeatKey; label: string }> = [
  { id: 'transactions', label: 'Savdolar soni' },
  { id: 'net_sales', label: 'Savdo summasi' },
  { id: 'product_profit', label: 'Foyda' },
];

const Mark: React.FC<{ title: string; mark: DayMark | null; by: 'net_sales' | 'product_profit'; onDay: (d: string) => void }> = ({
  title,
  mark,
  by,
  onDay,
}) => (
  <div className="p-3 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/60 min-w-0">
    <p className={`text-[11px] ${muted}`}>{title}</p>
    {mark ? (
      <button type="button" onClick={() => onDay(mark.date)} className="text-left text-xs cursor-pointer hover:underline">
        <b className="block text-on-surface dark:text-white">{profitDateLabel(mark.date, 'day')}</b>
        <span className={`tabular-nums font-semibold ${by === 'product_profit' ? tone(mark[by]) : ''}`}>{money(mark[by])} so‘m</span>
      </button>
    ) : (
      <p className={`text-xs ${muted}`}>Solishtirish uchun kamida 2 savdo kuni kerak</p>
    )}
  </div>
);

export const DaysAndHours: React.FC<{
  data: BusinessOverview;
  onDay: (date: string) => void;
  onCell: (cell: HeatCell, basis: TimeBasis) => void;
}> = ({ data, onDay, onCell }) => {
  const [basis, setBasis] = useState<TimeBasis>('placed');
  const [key, setKey] = useState<HeatKey>('transactions');
  const [active, setActive] = useState('');
  const { days } = data;
  const heatmap = basis === 'placed' ? data.heatmap : data.heatmap_completed;
  const cells = new Map(heatmap.cells.map((c) => [`${c.weekday}-${c.hour}`, c]));
  const hours = heatmap.cells.map((c) => c.hour);
  const first = Math.min(...hours, 9);
  const last = Math.max(...hours, 20);
  const columns = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const top = Math.max(1, ...heatmap.cells.map((c) => Math.abs(c[key] ?? 0)));
  const picked = cells.get(active);
  const emptyDays = emptyDaysText(days);
  return (
    <Block id="business-heatmap" title="Kunlar va soatlar" note="Toshkent vaqti bo‘yicha. Katak bosilsa shu soatdagi savdolar ochiladi">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <Mark title="Eng yaxshi kun (savdo)" mark={days.best_by_sales} by="net_sales" onDay={onDay} />
        <Mark title="Savdo bo‘lgan kunlar ichida eng past savdo" mark={days.worst_by_sales} by="net_sales" onDay={onDay} />
        <Mark title={(days.best_by_profit?.product_profit ?? 0) < 0 ? 'Eng kam zararli kun' : 'Eng yaxshi kun (foyda)'} mark={days.best_by_profit} by="product_profit" onDay={onDay} />
        <Mark title="Savdo bo‘lgan kunlar ichida eng past foyda" mark={days.worst_by_profit} by="product_profit" onDay={onDay} />
      </div>
      <p className={`text-xs tabular-nums ${muted}`}>
        {days.days_count} kundan {days.days_with_sales} kunida savdo bo‘lgan, {days.days_without_sales} kunida
        bo‘lmagan{emptyDays && ` (${emptyDays})`}. Kuniga o‘rtacha savdo {money(days.average_daily_sales)}, mahsulot foydasi{' '}
        {money(days.average_daily_product_profit)} so‘m.
      </p>
      <div className="flex gap-1.5 overflow-x-auto" role="group" aria-label="Qaysi vaqt bo‘yicha">
        {(['placed', 'completed'] as const).map((b) => (
          <button
            key={b}
            type="button"
            aria-pressed={basis === b}
            className={chip(basis === b)}
            onClick={() => {
              setBasis(b);
              setActive('');
            }}
          >
            {TIME_LABELS[b]}
          </button>
        ))}
      </div>
      <p className={`text-xs tabular-nums ${muted}`}>
        {basis === 'placed'
          ? 'Mijoz shu davrda bergan buyurtmalar, keyinroq yetkazilgan bo‘lsa ham. Talabni bilish uchun.'
          : 'Puli shu davrda savdoga kirgan cheklar va yetkazilgan buyurtmalar. Moliyaviy hisob bilan bir xil.'}{' '}
        Jami {heatmap.totals.transactions} ta savdo, {money(heatmap.totals.net_sales)} so‘m (qaytarishlar ayirilmagan).
        {basis === 'placed' &&
          data.open_orders &&
          data.open_orders.count > 0 &&
          ` Yana ${data.open_orders.count} ta buyurtma (${money(data.open_orders.amount)} so‘m) hali yetkazilmagan va bu yerga kirmagan.`}
      </p>
      <div className="flex gap-1.5 overflow-x-auto">
        {HEAT.map((h) => (
          <button key={h.id} type="button" aria-pressed={key === h.id} className={chip(key === h.id)} onClick={() => setKey(h.id)}>
            {h.label}
          </button>
        ))}
      </div>
      <p className={`min-h-5 text-xs tabular-nums ${muted}`} aria-live="polite">
        {picked
          ? `${WEEKDAY_NAMES[picked.weekday]}, ${picked.hour}:00–${picked.hour + 1}:00: ${picked.transactions} ta savdo, ${money(
              picked.net_sales
            )} so‘m, foyda ${money(picked.product_profit)}`
          : 'Rang qanchalik to‘q bo‘lsa, qiymat shuncha katta; qizil katak zarar.'}
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] table-fixed border-separate border-spacing-[2px] text-[10px]">
          <thead className={muted}>
            <tr>
              <th aria-label="Hafta kuni" className="w-7" />
              {columns.map((h) => (
                <th key={h} className="font-medium tabular-nums">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {WEEKDAYS.map((name, weekday) => (
              <tr key={name}>
                <th className={`pr-1 font-medium text-left ${muted}`}>{name}</th>
                {columns.map((hour) => {
                  const id = `${weekday}-${hour}`;
                  const cell = cells.get(id);
                  const value = cell?.[key] ?? 0;
                  return (
                    <td
                      key={id}
                      onMouseEnter={() => setActive(id)}
                      className="h-7 p-0 rounded bg-surface-container-low dark:bg-slate-800"
                    >
                      {cell && (
                        <button
                          type="button"
                          aria-label={`${WEEKDAY_NAMES[weekday]} ${hour}:00, ${cell.transactions} ta savdoni ochish`}
                          onFocus={() => setActive(id)}
                          onClick={() => onCell(cell, basis)}
                          className={`block w-full h-full rounded cursor-pointer ${value < 0 ? 'bg-rose-500' : 'bg-[#257de0] dark:bg-[#338ced]'}`}
                          style={{ opacity: 0.25 + 0.75 * (Math.abs(value) / top) }}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Block>
  );
};

// ---------------------------------------------------------------- kanallar, do‘konlar, tannarx, pul

export const Channels: React.FC<{ data: BusinessOverview }> = ({ data }) => (
  <Block title="Kanal va to‘lovlar">
    <div className="grid sm:grid-cols-2 gap-2.5">
      {data.channels.map((c) => (
        <div key={c.channel} className="p-3 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/60 text-xs tabular-nums space-y-0.5">
          <p className="font-bold text-on-surface dark:text-white">{c.channel === 'pos' ? 'POS kassa' : 'Onlayn buyurtmalar'}</p>
          <p>Savdo: {money(c.net_sales)} ({c.transactions} ta)</p>
          <p className={muted}>Tannarx: {money(c.cogs)}</p>
          <p className={muted}>Komissiya: {money(c.commission)}</p>
          <p>
            Foyda: <b className={tone(c.product_profit)}>{money(c.product_profit)}</b>
            {!c.profit_complete && ' (qisman)'}
          </p>
        </div>
      ))}
    </div>
    {data.payments.length > 0 && (
      <ul className="text-xs tabular-nums divide-y divide-surface-container dark:divide-slate-800">
        {data.payments.map((p) => (
          <li key={p.payment} className="py-1.5 flex justify-between gap-3">
            <span>{PAYMENT_LABELS[p.payment] ?? p.payment}</span>
            <b>{money(p.net_sales)}</b>
          </li>
        ))}
      </ul>
    )}
    {data.cancelled_orders && data.cancelled_orders.count > 0 && (
      <p className={`text-xs ${muted}`}>
        Bekor qilingan {data.cancelled_orders.count} ta buyurtma ({money(data.cancelled_orders.amount)} so‘m) savdoga
        ham, foydaga ham kirmagan. Mahsuloti omborga qaytgan.
      </p>
    )}
  </Block>
);

export const StoresTable: React.FC<{ data: BusinessOverview; onStore: (id: number) => void }> = ({ data, onStore }) => (
  <Block title="Do‘konlar taqqoslashi" note="Do‘konni tanlasangiz, butun sahifa shu do‘kon bo‘yicha ochiladi">
    <div className="overflow-x-auto">
      <table className="w-full text-xs tabular-nums whitespace-nowrap">
        <thead className={muted}>
          <tr>
            {['Do‘kon', 'Sof savdo', 'O‘zgarish', 'Mahsulot foydasi', 'Xarajat', 'Ish haqi', 'Sof foyda', 'O‘zgarish'].map((h, i) => (
              <th key={i} className={`py-2 font-medium ${i ? 'text-right pl-3' : 'text-left'}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-container dark:divide-slate-800">
          {data.stores.map((s) => (
            <tr key={s.store_id} onClick={() => onStore(s.store_id)} className="cursor-pointer hover:bg-surface-container-low dark:hover:bg-slate-800">
              <td className="py-2.5 font-semibold">
                <button type="button" className="cursor-pointer text-left">{s.store_name}</button>
              </td>
              <td className="pl-3 text-right">{money(s.net_sales)}</td>
              <td className={`pl-3 text-right ${trendTone(s.sales_growth.trend)}`}>{changeText(s.sales_growth)}</td>
              <td className={`pl-3 text-right ${tone(s.product_profit)}`}>
                {money(s.product_profit)}
                {!s.profit_complete && ' (qisman)'}
              </td>
              <td className="pl-3 text-right">{money(s.operating_expenses)}</td>
              <td className="pl-3 text-right">{money(s.payroll)}</td>
              <td className={`pl-3 text-right font-bold ${tone(s.net_profit)}`}>{money(s.net_profit)}</td>
              <td className={`pl-3 text-right ${trendTone(s.profit_growth.trend)}`}>{changeText(s.profit_growth)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </Block>
);

export const CostGaps: React.FC<{
  data: BusinessOverview;
  onProducts: () => void;
  onDocuments: () => void;
  onProduct: (p: RankedProduct) => void;
}> = ({ data, onProducts, onDocuments, onProduct }) => {
  const gaps = data.cost_gaps;
  if (!gaps.lines_count) return null;
  return (
    <section className={`${panel} p-4 sm:p-5 space-y-3 !border-amber-300 dark:!border-amber-800`}>
      <h2 className="text-sm font-bold text-on-surface dark:text-white">Foyda to‘liq emas: ayrim savdolarning tannarxi yo‘q</h2>
      <p className={`text-xs tabular-nums ${muted}`}>
        {money(gaps.uncosted_sales)} so‘mlik savdoning tannarxi noma’lum ({gaps.products_count} ta mahsulot,{' '}
        {gaps.documents_count} ta chek). U nol tannarx deb olinmagan: foydaga umuman qo‘shilmagan. Ko‘rsatilgan foyda
        savdoning {percentText(gaps.coverage_percent)} qismiga tegishli.
      </p>
      <div className="h-2 rounded-full bg-amber-200 dark:bg-amber-900/60 overflow-hidden">
        <div className="h-full bg-emerald-600" style={{ width: `${Math.max(0, Math.min(100, gaps.coverage_percent ?? 0))}%` }} />
      </div>
      <ul className="text-xs divide-y divide-surface-container dark:divide-slate-800">
        {gaps.products.slice(0, 5).map((p) => (
          <li key={p.product_id}>
            <button type="button" onClick={() => onProduct(p)} className="w-full py-1.5 flex justify-between gap-3 text-left cursor-pointer hover:underline">
              <span className="min-w-0 break-words">{p.name ?? 'Nomsiz mahsulot'}</span>
              <b className="tabular-nums whitespace-nowrap">{money(p.uncosted_sales)} so‘m</b>
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={softButton} onClick={onProducts}>Hamma mahsulotlar</button>
        <button type="button" className={softButton} onClick={onDocuments}>Chek va buyurtmalar</button>
      </div>
    </section>
  );
};

const Row: React.FC<{ label: string; value: number; strong?: boolean }> = ({ label, value, strong }) => (
  <li className={`py-1.5 flex justify-between gap-3 ${strong ? 'font-bold' : ''}`}>
    <span className="min-w-0">{label}</span>
    <span className={`tabular-nums whitespace-nowrap ${strong ? tone(value) : ''}`}>{money(value)}</span>
  </li>
);

const monthLabel = (month: string | null) => (month ? profitDateLabel(`${month}-01`, 'month') : '—');

/** P&L savdo va xarajat qaysi davrga tegishli ekanini, pul oqimi esa pul qachon ko‘chganini ko‘rsatadi. */
export const ProfitAndCash: React.FC<{ data: BusinessOverview; storeId: string; onExpenses: () => void }> = ({
  data,
  storeId,
  onExpenses,
}) => {
  const { navigate } = useApp();
  const t = data.totals;
  const cash = data.cash_flow;
  if (!cash || t.net_profit === null || t.operating_expenses === null || t.payroll === null) return null;
  const openReport = () => {
    navigate('profit-loss', { storeId, range: data.period });
  };
  return (
    <Block
      title="Foyda va pul oqimi"
      note="Bular ikki xil hisob: foyda davrga tegishli summalardan, pul oqimi esa pul berilgan yoki olingan kundan chiqadi"
      action={
        <div className="flex gap-2">
          <button type="button" className={softButton} onClick={onExpenses}>Xarajatlar</button>
          {storeId !== 'all' && (
            <button type="button" className={softButton} onClick={openReport}>P&L hisoboti</button>
          )}
        </div>
      }
    >
      <div className="grid md:grid-cols-2 gap-x-8 gap-y-4 text-xs">
        <div>
          <h3 className="font-bold mb-1">Foyda va zarar</h3>
          <ul className="divide-y divide-surface-container dark:divide-slate-800">
            <Row label="Sof savdo" value={t.net_sales} />
            {t.uncosted_sales !== 0 && <Row label="Tannarxsiz savdo (foydaga kirmaydi)" value={-t.uncosted_sales} />}
            <Row label="Sotilgan mahsulot tannarxi" value={-t.cogs} />
            <Row label="Platforma komissiyasi" value={-t.commission} />
            <Row label="Mahsulot foydasi" value={t.product_profit ?? 0} strong />
            {data.expenses.map((e) => (
              <Row key={e.category} label={CATEGORY_FALLBACK[e.category as keyof typeof CATEGORY_FALLBACK]?.name ?? e.category} value={-e.amount} />
            ))}
            <Row label="Ish haqi" value={-t.payroll} />
            <Row label={t.profit_complete ? 'Sof foyda' : 'Sof foyda (ma’lum qismi)'} value={t.net_profit} strong />
          </ul>
        </div>
        <div>
          <h3 className="font-bold mb-1">Pul oqimi</h3>
          <ul className="divide-y divide-surface-container dark:divide-slate-800">
            <Row label="Kassada olingan (qaytarish ayirilgan)" value={cash.pos_collected_at_checkout} />
            <Row label="Undirilgan nasiyalar" value={cash.debts_collected} />
            <Row label="Platformadan kelgan to‘lovlar" value={cash.payouts_received} />
            <Row label="To‘langan xarajat va ish haqi" value={-cash.expenses_paid} />
            <Row label="Ta’minotchilarga to‘langan" value={-cash.suppliers_paid} />
            <Row label="Sof pul oqimi" value={cash.net_cash} strong />
          </ul>
          <h3 className="font-bold mt-3 mb-1">Hali olinmagan pul</h3>
          <ul className="divide-y divide-surface-container dark:divide-slate-800">
            <Row label="Shu davrda nasiyaga sotilgan (qaytarish ayirilgan)" value={cash.pos_credit_sales} />
            <Row label="Mijozlar nasiya qoldig‘i (bugun)" value={cash.debts_outstanding} />
            <Row label="Platformadan kutilayotgan (bugun)" value={cash.platform_pending} />
          </ul>
        </div>
      </div>
      {data.payroll.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-xs tabular-nums whitespace-nowrap">
            <thead className={muted}>
              <tr>
                {['Xodim', 'Summa', 'Qaysi oy ish haqi', 'Bonus qaysi oy savdosidan', 'Berilgan kun'].map((h, i) => (
                  <th key={h} className={`py-2 font-medium ${i ? 'text-right pl-3' : 'text-left'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container dark:divide-slate-800">
              {data.payroll.map((p) => (
                <tr key={p.expense_id}>
                  <td className="py-2">{p.staff ?? p.title}</td>
                  <td className="pl-3 text-right font-bold">{money(p.amount)}</td>
                  <td className="pl-3 text-right">{monthLabel(p.payroll_month)}</td>
                  <td className="pl-3 text-right">{monthLabel(p.bonus_month)}</td>
                  <td className="pl-3 text-right">{formatDateShort(p.paid_date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <details className={`text-xs ${muted}`}>
        <summary className="cursor-pointer font-semibold">Qanday hisoblanadi?</summary>
        <ul className="mt-2 space-y-1 list-disc pl-4">
          <li>Ish haqi bir marta ayiriladi: «Ish haqi» qatorida bor to‘lov «xarajatlar» ichida takrorlanmaydi.</li>
          <li>Dekabr ijarasi yanvarda to‘lansa, foyda hisobida dekabrga, pul oqimida yanvarga tushadi.</li>
          <li>Foizli bonus tugagan oldingi oyning savdosidan olinadi, lekin o‘zi ish haqi oyiga yoziladi.</li>
          <li>Nasiya savdo kuni foydaga kiradi, pul oqimiga esa mijoz to‘lagan kuni kiradi.</li>
          <li>Ta’minotchiga to‘lov foydadan ayirilmaydi: mahsulot sotilganda uning tannarxi ayiriladi.</li>
        </ul>
      </details>
    </Block>
  );
};
