import React, { useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ExportButtons } from '../components/ExportButtons';
import { Pager } from '../components/Pager';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import { financeAnalyticsApi } from '../services/financeAnalyticsApi';
import { formatRate } from '../utils/orderPayment';
import { payoutMethodLabel, payoutStatusLabel } from '../utils/settlementLabels';

const PAGE_LIMIT = 20;
const cardClass =
  'bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800';

/** Bitta platforma to‘lovi: hamma raqam serverdagi to‘lov va buyurtma yozuvlaridan olinadi. */
export const SettlementDetailScreen: React.FC = () => {
  const { selectedStoreId, selectedSettlementId, navigate } = useApp();
  const payoutId = Number(selectedSettlementId);
  const valid = Boolean(selectedStoreId) && Number.isInteger(payoutId) && payoutId > 0;
  const scope = `${selectedStoreId}|${payoutId}`;
  const [pageState, setPageState] = useState({ scope, page: 1 });
  const page = pageState.scope === scope ? pageState.page : 1;

  const { data, error, errorStatus, isLoading, reload } = useServerData(
    valid ? `${scope}|${page}` : null,
    (signal) =>
      financeAnalyticsApi.getSettlementDetail(selectedStoreId, payoutId, { page, limit: PAGE_LIMIT }, signal),
    { errorText: 'To‘lov ma’lumotini yuklab bo‘lmadi', scope }
  );

  if (!valid || errorStatus === 404 || !data) {
    return (
      <AppShell mode="stack" title="To‘lov tafsilotlari">
        {!valid || errorStatus === 404 ? (
          <EmptyStateCard
            icon="receipt_long"
            title={valid ? 'Bu to‘lov topilmadi' : 'To‘lov tanlanmagan'}
            description={
              valid
                ? 'Tanlangan do‘konda bunday raqamli to‘lov yo‘q. To‘lovni o‘tkazmalar tarixidan tanlang.'
                : 'To‘lovni o‘tkazmalar tarixidan tanlang.'
            }
            actionLabel="Hisob-kitoblar"
            onAction={() => navigate('settlements')}
          />
        ) : error ? (
          <ErrorRetryBanner message={error} onRetry={reload} />
        ) : (
          <ListRowSkeleton rows={5} />
        )}
      </AppShell>
    );
  }

  const { settlement, orders, reconciliation, pagination, orders_summary: totals, delivery } = data;
  const rate = formatRate(settlement.platform_fee_percent);
  const linkedCount = pagination?.total_items ?? orders.length;
  const rows: { label: string; value: string }[] = [
    { label: 'Mahsulotlar summasi', value: `${formatSum(settlement.gross_amount)} so‘m` },
    {
      label: rate ? `Platforma xizmat haqi (amalda ${rate})` : 'Platforma xizmat haqi',
      value: settlement.platform_fee > 0 ? `-${formatSum(settlement.platform_fee)} so‘m` : 'olinmagan',
    },
    ...(totals?.discount_amount
      ? [{ label: 'Do‘kon chegirmasi', value: `-${formatSum(totals.discount_amount)} so‘m` }]
      : []),
    ...(delivery
      ? [
          {
            label: 'Yetkazib berish (logistika)',
            value:
              delivery.charged_to_store > 0 ? `-${formatSum(delivery.charged_to_store)} so‘m` : 'do‘kondan olinmagan',
          },
        ]
      : []),
    ...(delivery?.platform_subsidy
      ? [{ label: 'Platforma yetkazish subsidiyasi', value: `${formatSum(delivery.platform_subsidy)} so‘m` }]
      : []),
    { label: 'Buyurtmalar soni', value: `${settlement.orders_count} ta` },
    { label: 'To‘langan vaqti', value: formatDateTime(settlement.paid_at) },
    { label: 'To‘lov usuli', value: payoutMethodLabel(settlement.payment_method) },
    {
      label: 'Hisob yoki karta',
      value:
        [settlement.destination?.bank_name, settlement.bank_card_masked].filter(Boolean).join(', ') ||
        'ko‘rsatilmagan',
    },
    { label: 'Tranzaksiya raqami', value: settlement.reference_number || 'ko‘rsatilmagan' },
    ...(settlement.note ? [{ label: 'Izoh', value: settlement.note }] : []),
  ];

  return (
    <AppShell mode="stack" title="To‘lov tafsilotlari" subtitle={settlement.payout_number}>
      <div className="flex flex-col gap-4 pb-10 max-w-3xl mx-auto">
        <section className={`${cardClass} space-y-4`}>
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
            <span
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-md shrink-0 ${
                settlement.status === 'paid'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
              }`}
            >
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

        <section className={cardClass}>
          <h3 className="text-sm font-bold text-on-surface dark:text-white">Biriktirilgan buyurtmalar ({linkedCount})</h3>
          {error && (
            <div className="mt-3">
              <ErrorRetryBanner message={error} onRetry={reload} />
            </div>
          )}
          {linkedCount === 0 && (
            <p className="mt-3 text-xs text-on-surface-variant dark:text-slate-400">
              Bu to‘lovga buyurtma biriktirilmagan.
            </p>
          )}
          <div className={`mt-2 divide-y divide-surface-container dark:divide-slate-800 ${isLoading ? 'opacity-50' : ''}`}>
            {orders.map((o) => (
              <button
                key={o.order_id}
                type="button"
                onClick={() => navigate('order-detail', { orderId: String(o.order_id) })}
                className="w-full py-3 flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-on-surface dark:text-white">{o.order_number}</div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    {formatDateTime(o.completed_at)}
                  </div>
                  <div className="mt-0.5 text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                    {formatSum(o.order_amount)}
                    {o.platform_fee > 0 &&
                      `, platforma haqi ${formatSum(o.platform_fee)}${
                        formatRate(o.platform_fee_percent) && ` (${formatRate(o.platform_fee_percent)})`
                      }`}
                    {!!o.discount_amount && `, chegirma ${formatSum(o.discount_amount)}`}
                  </div>
                </div>
                <div className="text-sm font-bold text-on-surface dark:text-white tabular-nums shrink-0">
                  {formatSum(o.paid_amount)} so‘m
                </div>
              </button>
            ))}
          </div>
          <Pager info={pagination} disabled={isLoading} onPage={(next) => setPageState({ scope, page: next })} />
        </section>

        <section className={`${cardClass} space-y-3`}>
          <ExportButtons
            endpoint={`/api/v1/stores/${selectedStoreId}/finance/settlements/${payoutId}/export`}
            filename={settlement.payout_number.replace(/[^\w-]/g, '')}
            formats={['pdf', 'xlsx', 'csv']}
          />
          <p className="text-[11px] text-on-surface-variant dark:text-slate-400">
            PDF — OlibKel yozuvlaridan tuzilgan ma’lumotnoma. Bu rasmiy E-faktura emas.
          </p>
        </section>
      </div>
    </AppShell>
  );
};
