import React, { useCallback, useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { financeAnalyticsApi, type SettlementDetailDto } from '../services/financeAnalyticsApi';
import { downloadCsv, payoutMethodLabel, payoutStatusLabel } from '../utils/settlementLabels';

/** Bitta platforma to‘lovi: hamma raqam serverdagi to‘lov yozuvidan olinadi. */
export const SettlementDetailScreen: React.FC = () => {
  const { selectedStoreId, selectedSettlementId, navigate, showToast } = useApp();
  const [data, setData] = useState<SettlementDetailDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const payoutId = Number(selectedSettlementId);
  const valid = Boolean(selectedStoreId) && Number.isInteger(payoutId) && payoutId > 0;

  useEffect(() => {
    if (!valid) return;
    let active = true;
    setData(null);
    setError(null);
    financeAnalyticsApi
      .getSettlementDetail(selectedStoreId, payoutId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(getReadableErrorMessage(err, 'To‘lov ma’lumotini yuklab bo‘lmadi'));
      });
    return () => {
      active = false;
    };
  }, [valid, selectedStoreId, payoutId, attempt]);

  if (!valid || error || !data) {
    return (
      <AppShell mode="stack" title="To‘lov tafsilotlari">
        {!valid ? (
          <EmptyStateCard
            icon="receipt_long"
            title="To‘lov tanlanmagan"
            description="To‘lovni o‘tkazmalar tarixidan tanlang."
            actionLabel="Hisob-kitoblar"
            onAction={() => navigate('settlements')}
          />
        ) : error ? (
          <ErrorRetryBanner message={error} onRetry={retry} />
        ) : (
          <ListRowSkeleton rows={5} />
        )}
      </AppShell>
    );
  }

  const { settlement, orders, reconciliation } = data;
  const rows: { label: string; value: string }[] = [
    { label: 'Buyurtmalar summasi', value: `${formatSum(settlement.gross_amount)} so‘m` },
    { label: 'Platforma xizmat haqi', value: `${formatSum(settlement.platform_fee)} so‘m` },
    { label: 'Buyurtmalar soni', value: `${settlement.orders_count} ta` },
    { label: 'To‘langan vaqti', value: formatDateTime(settlement.paid_at) },
    { label: 'To‘lov usuli', value: payoutMethodLabel(settlement.payment_method) },
    { label: 'Hisob yoki karta', value: settlement.bank_card_masked || 'ko‘rsatilmagan' },
    { label: 'Tranzaksiya raqami', value: settlement.reference_number || 'ko‘rsatilmagan' },
  ];

  const handleDownload = () => {
    downloadCsv(`${settlement.payout_number.replace(/[^\w-]/g, '')}.csv`, [
      ['Buyurtma', 'Yakunlangan vaqti', 'Mahsulotlar summasi', 'Platforma haqi', 'To‘langan'],
      ...orders.map((o) => [
        o.order_number,
        formatDateTime(o.completed_at),
        o.order_amount,
        o.platform_fee,
        o.paid_amount,
      ]),
    ]);
    showToast('Hisobot yuklab olindi', 'download');
  };

  return (
    <AppShell mode="stack" title="To‘lov tafsilotlari" subtitle={settlement.payout_number}>
      <div className="flex flex-col gap-4 pb-10 max-w-3xl mx-auto">
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs text-on-surface-variant dark:text-slate-400">Do‘konga o‘tkazilgan summa</div>
              <div className="mt-1 text-3xl font-bold text-primary dark:text-emerald-400 tabular-nums">
                {formatSum(settlement.net_paid_amount)} <span className="text-base font-semibold">so‘m</span>
              </div>
              {settlement.period_label && (
                <div className="mt-1 text-xs text-on-surface-variant dark:text-slate-400">
                  {settlement.period_label}
                </div>
              )}
            </div>
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 shrink-0">
              {payoutStatusLabel(settlement.status)}
            </span>
          </div>
          <dl className="divide-y divide-surface-container dark:divide-slate-800 text-sm">
            {rows.map((row) => (
              <div key={row.label} className="py-2.5 flex items-center justify-between gap-3">
                <dt className="text-on-surface-variant dark:text-slate-400">{row.label}</dt>
                <dd className="font-semibold text-on-surface dark:text-white text-right tabular-nums">{row.value}</dd>
              </div>
            ))}
          </dl>
          {reconciliation.payout_difference !== 0 && (
            <p className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs">
              O‘tkazilgan summa buyurtmalar bo‘yicha hisobdan {formatSum(Math.abs(reconciliation.payout_difference))}{' '}
              so‘mga {reconciliation.payout_difference > 0 ? 'ko‘p' : 'kam'}. Sababini OlibKel ma’muriyatidan so‘rang.
            </p>
          )}
        </section>

        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800">
          <h3 className="text-sm font-bold text-on-surface dark:text-white">
            Biriktirilgan buyurtmalar ({orders.length})
          </h3>
          <div className="mt-2 divide-y divide-surface-container dark:divide-slate-800">
            {orders.map((o) => (
              <div key={o.order_id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-on-surface dark:text-white">{o.order_number}</div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    {formatDateTime(o.completed_at)}
                  </div>
                </div>
                <div className="text-sm font-bold text-on-surface dark:text-white tabular-nums shrink-0">
                  {formatSum(o.paid_amount)} so‘m
                </div>
              </div>
            ))}
          </div>
        </section>

        {orders.length > 0 && (
          <button
            type="button"
            onClick={handleDownload}
            className="w-full h-12 bg-primary text-on-primary text-sm font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">download</span>
            <span>Hisobotni yuklab olish (CSV)</span>
          </button>
        )}
      </div>
    </AppShell>
  );
};
