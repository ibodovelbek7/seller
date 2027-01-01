import React, { useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ExportButtons } from '../components/ExportButtons';
import { Pager } from '../components/Pager';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import { posApi } from '../services/posApi';
import { mapPosPaymentMethodLabelUz } from '../utils/posDebtsHelpers';
import { shiftOpenedByOther } from '../utils/shiftReport';
import { ShiftDifferenceBadge } from './PosShiftsScreen';

const cardClass =
  'rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4';

const Line: React.FC<{ label: string; amount: number; minus?: boolean; strong?: boolean; sub?: boolean }> = ({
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

export const PosShiftDetailScreen: React.FC = () => {
  const { stores, selectedStoreId, selectedPosShiftId, navigate } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const key = store?.id && selectedPosShiftId ? `shift|${store.id}|${selectedPosShiftId}` : null;
  const report = useServerData(key, (signal) => posApi.getShift(store!.id, selectedPosShiftId!, signal), {
    errorText: 'Smena hisobotini yuklab bo‘lmadi',
  });
  const [pageState, setPageState] = useState({ key, page: 1 });
  const page = pageState.key === key ? pageState.page : 1;
  const sales = useServerData(
    key && `${key}|${page}`,
    (signal) => posApi.getSalesHistory(store!.id, { shift_id: selectedPosShiftId!, page, limit: 20 }, signal),
    { errorText: 'Smena savdolarini yuklab bo‘lmadi', scope: key ?? '' }
  );
  const shift = report.data;
  const openedBy = shift && shiftOpenedByOther(shift);

  return (
    <AppShell mode="stack" title={selectedPosShiftId ? `Smena #${selectedPosShiftId}` : 'Smena hisoboti'}>
      <div className="flex flex-col gap-4 pb-20 lg:pb-12">
        {!key && (
          <button type="button" onClick={() => navigate('pos-shifts')} className="text-sm font-bold text-primary cursor-pointer">
            Smenalar ro‘yxatini ochish
          </button>
        )}
        {report.error && <ErrorRetryBanner message={report.error} onRetry={report.reload} />}
        {!shift ? (
          report.error || !key ? null : <ListRowSkeleton rows={4} />
        ) : (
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
        )}

        {key && shift && (
          <section className={cardClass}>
            <h3 className="text-sm font-extrabold mb-1">Smenadagi savdolar</h3>
            {sales.error && <ErrorRetryBanner message={sales.error} onRetry={sales.reload} />}
            {!sales.data ? (
              sales.error ? null : <ListRowSkeleton rows={4} />
            ) : sales.data.items.length === 0 ? (
              <p className="text-xs text-outline py-4">Bu smenada savdo bo‘lmagan.</p>
            ) : (
              <div
                className={`divide-y divide-surface-container dark:divide-slate-800 ${sales.isLoading ? 'opacity-50' : ''}`}
              >
                {sales.data.items.map((sale) => (
                  <button
                    key={sale.id}
                    type="button"
                    onClick={() => navigate('pos-transaction-detail', { posTransactionId: String(sale.id) })}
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
                      <div className="text-sm font-extrabold tabular-nums">{formatSum(sale.final_amount)} so‘m</div>
                      <div className="text-[11px] text-outline">
                        {mapPosPaymentMethodLabelUz(sale.payment_method, sale.card_channel)}
                      </div>
                      {sale.refunded_amount > 0 && (
                        <div className="text-[11px] text-error tabular-nums">
                          Qaytarilgan: {formatSum(sale.refunded_amount)}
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
                endpoint={`/api/v1/stores/${store!.id}/pos/sales/export`}
                query={{ shift_id: selectedPosShiftId! }}
                filename={`smena-${selectedPosShiftId}-savdolari`}
                disabled={!sales.data?.items.length}
              />
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
};
