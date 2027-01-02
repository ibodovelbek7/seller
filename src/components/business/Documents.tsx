import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useServerData } from '../../hooks/useServerData';
import {
  businessApi,
  type BusinessDocument,
  type BusinessExpense,
  type BusinessFigures,
  type BusinessSelection,
  type CostSource,
  type DocumentKind,
  type TimeBasis,
} from '../../services/businessApi';
import { money, PAYMENT_LABELS, percentText, TIME_LABELS } from '../../utils/business';
import { formatDateShort, formatDateTime } from '../../utils/dateFormat';
import { formatQuantityWithUnit } from '../../utils/orderItems';
import { profitDateLabel } from '../../utils/profitBreakdown';
import { ErrorRetryBanner } from '../ApiStateNotice';
import { Pager } from '../Pager';
import { KpiRowSkeleton, ListRowSkeleton } from '../Skeleton';
import { ProductsTable, type ListStart } from './ProductsTable';
import { chip, Empty, Modal, muted, softButton, tone, usePage } from './ui';

const KINDS: Array<{ id: DocumentKind; label: string }> = [
  { id: 'all', label: 'Barcha savdolar' },
  { id: 'orders', label: 'Onlayn buyurtmalar' },
  { id: 'receipts', label: 'POS cheklar' },
  { id: 'refunds', label: 'Qaytarishlar' },
  { id: 'expenses', label: 'Xarajat va ish haqi' },
  { id: 'loss', label: 'Zararli' },
  { id: 'uncosted', label: 'Tannarxsiz' },
];
const KIND_LABEL = { sale: 'POS chek', order: 'Onlayn', refund: 'Qaytarish' };

const sourceText = (s: CostSource) => {
  const price = `${money(s.unit_cost)} so‘m`;
  if (s.invoice_number) return `${price}: nakladnoy ${s.invoice_number}, ${formatDateShort(s.received_at)}`;
  if (s.batch_id) return `${price}: qo‘lda kiritilgan qoldiq, ${formatDateShort(s.received_at)}`;
  return `${price}: partiyasi yozilmagan`;
};

const DocumentCard: React.FC<{ doc: BusinessDocument }> = ({ doc }) => {
  const { navigate } = useApp();
  const [open, setOpen] = useState(false);
  return (
    <li className="py-2.5 text-xs">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="w-full flex items-start justify-between gap-3 text-left cursor-pointer">
        <span className="min-w-0">
          <b className="block break-words">
            {KIND_LABEL[doc.kind]} {doc.number}
          </b>
          <span className={`block tabular-nums ${muted}`}>
            {doc.kind === 'refund'
              ? `qaytarilgan ${formatDateTime(doc.at)}, sotilgan ${formatDateTime(doc.sold_at)}`
              : doc.placed_at
                ? `buyurtma ${formatDateTime(doc.placed_at)}, yetkazilgan ${formatDateTime(doc.at)}`
                : formatDateTime(doc.at)}
            {doc.payments.length > 0 && ` · ${doc.payments.map((p) => PAYMENT_LABELS[p] ?? p).join(', ')}`}
            {doc.staff && ` · ${doc.staff}`}
          </span>
          <span className={`block tabular-nums ${muted}`}>
            {doc.quantities.map((q) => formatQuantityWithUnit(Math.abs(q.quantity), q.sale_unit)).join(', ')}
            {doc.kind === 'refund' && (doc.full_return ? ' · chek to‘liq qaytgan' : ' · chekning bir qismi qaytgan')}
          </span>
        </span>
        <span className="text-right tabular-nums whitespace-nowrap">
          <b className="block">{money(doc.net_sales)}</b>
          <span className={tone(doc.product_profit)}>
            foyda {money(doc.product_profit)}
            {!doc.profit_complete && doc.product_profit !== null && ' (qisman)'}
          </span>
        </span>
      </button>
      {open && (
        <div className="mt-2 p-3 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/60 space-y-2 overflow-x-auto">
          <table className="w-full tabular-nums">
            <thead className={muted}>
              <tr>
                {['Mahsulot', 'Miqdor', 'Savdo', 'Tannarx', 'Komissiya', 'Foyda'].map((h, i) => (
                  <th key={h} className={`font-medium pb-1 ${i ? 'text-right pl-3' : 'text-left'}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {doc.items.map((i, n) => (
                <tr key={n} className="align-top">
                  <td className="py-1 min-w-[150px]">
                    {i.name ?? 'Nomsiz mahsulot'}
                    {i.cost_from.map((s, k) => (
                      <span key={k} className={`block text-[11px] ${muted}`}>
                        {i.cost_from.length > 1 && `${formatQuantityWithUnit(s.quantity, i.sale_unit)} × `}
                        {sourceText(s)}
                      </span>
                    ))}
                  </td>
                  <td className="py-1 pl-3 text-right whitespace-nowrap">{formatQuantityWithUnit(i.quantity, i.sale_unit)}</td>
                  <td className="py-1 pl-3 text-right">{money(i.net_sales)}</td>
                  <td className="py-1 pl-3 text-right">{i.cogs === null ? 'kiritilmagan' : money(i.cogs)}</td>
                  <td className="py-1 pl-3 text-right">{i.commission ? money(i.commission) : '—'}</td>
                  <td className={`py-1 pl-3 text-right ${tone(i.product_profit)}`}>{money(i.product_profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {doc.discounts !== 0 && <p className={muted}>Chegirma: {money(doc.discounts)} so‘m</p>}
          <button
            type="button"
            className={softButton}
            onClick={() =>
              doc.kind === 'order'
                ? navigate('order-detail', { storeId: String(doc.store_id), orderId: String(doc.id) })
                : navigate('pos-transaction-detail', { storeId: String(doc.store_id), posTransactionId: String(doc.id) })
            }
          >
            {doc.kind === 'order' ? 'Buyurtmani ochish' : 'Chekni ochish'}
          </button>
        </div>
      )}
    </li>
  );
};

const ExpenseCard: React.FC<{ row: BusinessExpense }> = ({ row }) => (
  <li className="py-2.5 text-xs flex items-start justify-between gap-3">
    <span className="min-w-0">
      <b className="block break-words">{row.title}{row.staff ? ` · ${row.staff}` : ''}</b>
      <span className={`block tabular-nums ${muted}`}>
        {row.payroll_month
          ? `${profitDateLabel(`${row.payroll_month}-01`, 'month')} ish haqi`
          : `Davri: ${formatDateShort(row.expense_date)}`}
        {' · '}to‘langan: {formatDateShort(row.paid_date)}
        {row.bonus_month && ` · bonus ${profitDateLabel(`${row.bonus_month}-01`, 'month')} savdosidan`}
      </span>
    </span>
    <b className="tabular-nums whitespace-nowrap">{money(row.amount)}</b>
  </li>
);

const Totals: React.FC<{ t: BusinessFigures }> = ({ t }) => {
  const rows: Array<[string, string, number | null | undefined]> = [
    ['Sof savdo', money(t.net_sales), null],
    ['Tannarx', money(t.cogs), null],
    [t.profit_complete ? 'Mahsulot foydasi' : 'Foyda (ma’lum qismi)', money(t.product_profit), t.product_profit],
    ['Marja', percentText(t.product_margin_percent), t.product_margin_percent],
  ];
  if (t.net_profit !== null) {
    rows.push(['Xarajat va ish haqi', money((t.operating_expenses ?? 0) + (t.payroll ?? 0)), null]);
    rows.push([t.profit_complete ? 'Sof foyda' : 'Sof foyda (ma’lum qismi)', money(t.net_profit), t.net_profit]);
  }
  rows.push(['Savdolar', `${t.transactions} ta`, null]);
  rows.push(['Qaytarishlar', `${t.refunds_count} ta, ${money(t.refunds)}`, null]);
  return (
    <dl className="grid grid-cols-2 md:grid-cols-4 gap-2">
      {rows.map(([label, value, sign]) => (
        <div key={label} className="p-2.5 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/60 min-w-0">
          <dt className={`text-[11px] ${muted}`}>{label}</dt>
          <dd className={`text-sm font-bold tabular-nums break-words ${tone(sign)}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
};

export const DocumentsList: React.FC<{
  selection: BusinessSelection;
  kind: DocumentKind;
  totals?: boolean;
  time?: DocumentTime;
}> = ({ selection, kind, totals, time }) => {
  const scope = `${JSON.stringify(selection)}|${kind}|${JSON.stringify(time ?? null)}`;
  const [page, setPage] = usePage(scope);
  const { data, error, isLoading, reload } = useServerData(
    `${scope}|${page}`,
    (signal) => businessApi.documents(selection, { kind, page, limit: 20, time_basis: time?.basis, weekday: time?.weekday, hour: time?.hour }, signal),
    { errorText: 'Ro‘yxatni yuklab bo‘lmadi', scope }
  );
  return (
    <>
      {error && <ErrorRetryBanner message={error} onRetry={reload} />}
      {!data && isLoading && (
        <>
          {totals && <KpiRowSkeleton count={4} />}
          <ListRowSkeleton rows={4} />
        </>
      )}
      {data && totals && <Totals t={data.totals} />}
      {data && !data.items.length && <Empty>Bu bo‘limda yozuv yo‘q.</Empty>}
      {data && (
        <ul className="divide-y divide-surface-container dark:divide-slate-800">
          {data.items.map((row) =>
            'expense_id' in row ? <ExpenseCard key={row.expense_id} row={row} /> : <DocumentCard key={`${row.store_id}:${row.key}`} doc={row} />
          )}
        </ul>
      )}
      <Pager info={data?.pagination} onPage={setPage} disabled={isLoading} />
    </>
  );
};

export interface DocumentTime {
  basis: TimeBasis;
  weekday?: number;
  hour?: number;
}

export type DetailTab = DocumentKind | 'products';

export interface DetailRequest {
  title: string;
  note?: string;
  selection: BusinessSelection;
  tab: DetailTab;
  list?: ListStart;
  /** Issiqlik xaritasining bitta katagi. */
  time?: DocumentTime;
}

/** Kun, hafta, oy yoki ko‘rsatkich orqasidagi haqiqiy chek, buyurtma, xarajat va mahsulotlar. */
export const DetailModal: React.FC<{
  request: DetailRequest;
  expenses: boolean;
  onClose: () => void;
  onProduct: (p: { product_id: number; store_id: number; name: string | null }) => void;
}> = ({ request, expenses, onClose, onProduct }) => {
  const [tab, setTab] = useState<DetailTab>(request.tab);
  // Qaytarishni qaytgan kuni yoki dastlabki savdo kuni bo‘yicha ko‘rish mumkin.
  const [refundBasis, setRefundBasis] = useState<TimeBasis>('completed');
  const tabs: Array<{ id: DetailTab; label: string }> = request.time
    ? KINDS.filter((k) => k.id !== 'expenses' && k.id !== 'refunds')
    : [{ id: 'products', label: 'Mahsulotlar' }, ...KINDS.filter((k) => k.id !== 'expenses' || expenses)];
  return (
    <Modal title={request.title} note={request.note} onClose={onClose}>
      <div className="flex gap-1.5 overflow-x-auto">
        {tabs.map((t) => (
          <button key={t.id} type="button" aria-pressed={tab === t.id} className={chip(tab === t.id)} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'products' ? (
        <ProductsTable selection={request.selection} start={request.list} onProduct={onProduct} />
      ) : (
        <>
          {request.time && <p className={`text-xs ${muted}`}>{TIME_LABELS[request.time.basis]} bo‘yicha</p>}
          {tab === 'refunds' && (
            <div className="flex gap-1.5 overflow-x-auto">
              {(['completed', 'placed'] as const).map((b) => (
                <button key={b} type="button" aria-pressed={refundBasis === b} className={chip(refundBasis === b)} onClick={() => setRefundBasis(b)}>
                  {b === 'completed' ? 'Shu davrda qaytarilgan' : 'Shu davrda sotilib, qaytgan'}
                </button>
              ))}
            </div>
          )}
          <DocumentsList
            key={tab}
            selection={request.selection}
            kind={tab}
            totals
            time={request.time ?? (tab === 'refunds' ? { basis: refundBasis } : undefined)}
          />
        </>
      )}
    </Modal>
  );
};
