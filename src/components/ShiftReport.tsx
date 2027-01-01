import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import { posApi, PosSalesHistoryResponseDto, PosShiftDetailDto } from '../services/posApi';
import { mapPosPaymentMethodLabelUz } from '../utils/posDebtsHelpers';
import { shiftOpenedByOther } from '../utils/shiftReport';
import { ErrorRetryBanner } from './ApiStateNotice';
import { ExportButtons } from './ExportButtons';
import { Pager } from './Pager';
import { ShiftDifferenceBadge } from './ShiftDifferenceBadge';
import { ListRowSkeleton } from './Skeleton';

export const cardClass =
  'rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4';

export const Line: React.FC<{ label: string; amount: number; minus?: boolean; strong?: boolean; sub?: boolean }> = ({
  label,
  amount,
  minus,
  strong,
  sub,
}) => (
  <div className={`flex items-center justify-between gap-3 py-2 ${strong ? 'text-sm font-extrabold' : 'text-xs'} ${sub ? 'pl-4' : ''}`}>
    <span className={strong ? '' : 'text-outline'}>{label}</span>
    <span className={`tabular-nums ${strong ? '' : 'font-bold'} ${minus && amount > 0 ? 'text-error' : ''}`}>
      {minus && amount > 0 ? '-' : ''}
      {formatSum(amount)} so‘m
    </span>
  </div>
);

/** Bitta smenaning to‘liq hisoboti. */
export const ShiftReport: React.FC<{ shift: PosShiftDetailDto }> = ({ shift }) => {
  const openedBy = shiftOpenedByOther(shift);
  return (
    <>
      <section className={`${cardClass} flex flex-wrap items-start justify-between gap-3`}>
        <div>
          <div className="text-base font-extrabold">{shift.cashier_name || 'Kassir'}</div>
          <div className="text-xs text-outline mt-1 space-y-0.5">
            <div>
              Ochilgan: {formatDateTime(shift.opened_at)}
              {openedBy && ` · ${openedBy}`}
            </div>
            {shift.closed_at && (
              <div>
                Yopilgan: {formatDateTime(shift.closed_at)}
                {shift.closed_by_name && ` · ${shift.closed_by_name}`}
              </div>
            )}
            {shift.note && <div>Izoh: {shift.note}</div>}
          </div>
        </div>
        <ShiftDifferenceBadge shift={shift} />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <section className={cardClass}>
          <h3 className="text-sm font-extrabold mb-1">Kassadagi naqd pul</h3>
          <div className="divide-y divide-surface-container dark:divide-slate-800">
            <Line label="Boshlang‘ich pul" amount={shift.opening_cash} />
            <Line label="Naqd savdo" amount={shift.cash_revenue} />
            <Line label="Naqd qaytarilgan" amount={shift.cash_refunds} minus />
            <Line label="Kassada bo‘lishi kerak" amount={shift.expected_cash} strong />
            {shift.actual_cash != null && <Line label="Sanalgan pul" amount={shift.actual_cash} strong />}
          </div>
        </section>
        <section className={cardClass}>
          <h3 className="text-sm font-extrabold mb-1">Savdo ({shift.sales_count} ta)</h3>
          <div className="divide-y divide-surface-container dark:divide-slate-800">
            <Line label="Naqd" amount={shift.cash_revenue} />
            <div>
              <Line label="Karta va QR" amount={shift.card_revenue} />
              {Boolean(shift.card_terminal_amount) && <Line sub label="Terminal" amount={shift.card_terminal_amount!} />}
              {Boolean(shift.card_qr_amount) && <Line sub label="QR (Click, Payme, Uzum)" amount={shift.card_qr_amount!} />}
              {Boolean(shift.card_unspecified_amount) && (
                <Line sub label="Turi yozilmagan" amount={shift.card_unspecified_amount!} />
              )}
            </div>
            <Line label="Nasiya" amount={shift.debt_revenue} />
            {shift.unallocated_revenue > 0 && <Line label="Taqsimlanmagan" amount={shift.unallocated_revenue} />}
            <Line label="Jami sotilgan" amount={shift.total_revenue} />
            <Line label="Shu smenada qaytarilgan" amount={shift.total_refunds} minus />
            <Line label="Sof savdo" amount={shift.net_revenue} strong />
          </div>
        </section>
      </div>

      {shift.sellers.length > 0 && (
        <section className={cardClass}>
          <h3 className="text-sm font-extrabold mb-1">Kim qancha sotdi (sof)</h3>
          <div className="divide-y divide-surface-container dark:divide-slate-800">
            {shift.sellers.map((seller) => (
              <div key={seller.id ?? 'none'} className="py-2 flex items-center justify-between gap-3 text-xs">
                <span className="font-bold">
                  {seller.name || 'Noma’lum'}{' '}
                  <span className="text-outline font-normal">
                    · {seller.sales_count} ta savdo
                    {seller.refunded_amount > 0 &&
                      ` · sotgan ${formatSum(seller.total_amount)}, qaytarilgan ${formatSum(seller.refunded_amount)}`}
                  </span>
                </span>
                <span className="font-bold tabular-nums">{formatSum(seller.net_amount)} so‘m</span>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
};

/** Smena yoki vaqt oralig‘idagi cheklar: bosilganda chek ochiladi. */
export const ShiftReceipts: React.FC<{
  storeId: string;
  title: string;
  emptyText: string;
  filter: { shift_id: number } | { from?: string; to?: string };
  filename: string;
  /** O‘zgarganda ro‘yxat qayta yuklanadi. */
  version?: number | string;
  onOpen?: () => void;
  onSummary?: (summary: PosSalesHistoryResponseDto['summary'] | undefined) => React.ReactNode;
}> = ({ storeId, title, emptyText, filter, filename, version = 0, onOpen, onSummary }) => {
  const { navigate } = useApp();
  const key = `receipts|${storeId}|${JSON.stringify(filter)}|${version}`;
  const [pageState, setPageState] = useState({ key, page: 1 });
  const page = pageState.key === key ? pageState.page : 1;
  const sales = useServerData(
    `${key}|${page}`,
    (signal) => posApi.getSalesHistory(storeId, { ...filter, page, limit: 20 }, signal),
    { errorText: 'Cheklarni yuklab bo‘lmadi', scope: key }
  );
  return (
    <>
      {onSummary?.(sales.data?.summary)}
      <section className={cardClass}>
        <h3 className="text-sm font-extrabold mb-1">
          {title}
          {sales.data && ` (${sales.data.pagination?.total_items ?? sales.data.items.length} ta)`}
        </h3>
        {sales.error && <ErrorRetryBanner message={sales.error} onRetry={sales.reload} />}
        {!sales.data ? (
          sales.error ? null : <ListRowSkeleton rows={4} />
        ) : sales.data.items.length === 0 ? (
          <p className="text-xs text-outline py-4">{emptyText}</p>
        ) : (
          <div
            className={`divide-y divide-surface-container dark:divide-slate-800 ${sales.isLoading ? 'opacity-50' : ''}`}
          >
            {sales.data.items.map((sale) => (
              <button
                key={sale.id}
                type="button"
                onClick={() => {
                  onOpen?.();
                  navigate('pos-transaction-detail', { posTransactionId: String(sale.id) });
                }}
                className="w-full py-3 flex items-center gap-3 text-left cursor-pointer hover:bg-surface-container-low dark:hover:bg-slate-800/60"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold font-mono truncate">{sale.receipt_number}</div>
                  <div className="text-[11px] text-outline mt-0.5">
                    {formatDateTime(sale.sold_at || sale.created_at)} · {sale.cashier?.name || 'Kassir'}
                    {sale.customer?.name && ` · ${sale.customer.name}`}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold tabular-nums">{formatSum(sale.refunded_amount > 0 ? sale.net_amount : sale.final_amount)} so‘m</div>
                  <div className="text-[11px] text-outline">
                    {mapPosPaymentMethodLabelUz(sale.payment_method, sale.card_channel)}
                  </div>
                  {sale.refunded_amount > 0 && (
                    <div className="text-[11px] text-error tabular-nums">
                      Sotilgan {formatSum(sale.final_amount)}, qaytarilgan {formatSum(sale.refunded_amount)}
                    </div>
                  )}
                </div>
                <span className="material-symbols-outlined text-[18px] text-outline">chevron_right</span>
              </button>
            ))}
          </div>
        )}
        <Pager
          info={sales.data?.pagination}
          disabled={sales.isLoading}
          onPage={(next) => setPageState({ key, page: next })}
        />
        <div className="pt-3">
          <ExportButtons
            endpoint={`/api/v1/stores/${storeId}/pos/sales/export`}
            query={filter}
            filename={filename}
            disabled={!sales.data?.items.length}
          />
        </div>
      </section>
    </>
  );
};
