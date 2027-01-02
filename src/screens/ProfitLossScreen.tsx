import { getTashkentTodayIso } from '../utils/expenseMeta';
import React, { useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { ExportButtons } from '../components/ExportButtons';
import { Pager } from '../components/Pager';
import { ProfitBreakdown } from '../components/ProfitBreakdown';
import { UncostedSalesNotice } from '../components/UncostedSalesNotice';
import { useServerData } from '../hooks/useServerData';
import { financeAnalyticsApi, ProfitLossDto, ProfitLossLineKind } from '../services/financeAnalyticsApi';
import { ExpenseCategory } from '../types';
import { CATEGORY_FALLBACK } from '../utils/expenseMeta';
import { formatPeriodRange } from '../utils/analyticsPeriod';
import { monthOrYear, recallRange, rememberRange } from '../utils/screenRange';
import { buildProfitLossDateRange } from '../utils/reportNormalizers';

const UZ_MONTHS = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

const LINE_KINDS: Array<{ id: ProfitLossLineKind; label: string }> = [
  { id: 'online', label: 'Onlayn buyurtmalar' },
  { id: 'pos', label: 'Kassa cheklari' },
  { id: 'expenses', label: 'Xarajatlar' },
  { id: 'payroll', label: 'Ish haqi' },
];

type PosColumn = 'gross' | 'discount' | 'refunded' | 'net_sales' | 'debt' | 'cogs' | 'cogs_returned' | 'cogs_net';

const POS_COLUMNS: Array<{ id: PosColumn; label: string; minus?: boolean; strong?: boolean }> = [
  { id: 'gross', label: 'Yalpi savdo' },
  { id: 'discount', label: 'Chegirma', minus: true },
  { id: 'refunded', label: 'Qaytarilgan', minus: true },
  { id: 'net_sales', label: 'Sof savdo', strong: true },
  { id: 'debt', label: 'Nasiya' },
  { id: 'cogs', label: 'Tannarx' },
  { id: 'cogs_returned', label: 'Qaytgan tannarx', minus: true },
  { id: 'cogs_net', label: 'Sof tannarx', strong: true },
];

const cardClass =
  'bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800';

function statementRows(report: ProfitLossDto): Array<{ label: string; amount: number; strong?: boolean }> {
  const { online, pos } = report.revenue;
  return [
    { label: `Onlayn buyurtmalar (${online.orders_count} ta)`, amount: online.gross },
    { label: 'Onlayn chegirmalar', amount: -online.discounts },
    { label: `Kassa savdosi (${pos.sales_count} ta chek)`, amount: pos.gross },
    { label: 'Kassa chegirmalari', amount: -pos.discounts },
    { label: `Kassa qaytarishlari (${pos.refunds_count} ta)`, amount: -pos.refunds },
    { label: 'Jami savdo', amount: report.revenue.total, strong: true },
    { label: 'Tannarxi yo‘q savdo (foydaga kirmaydi)', amount: -report.uncosted.revenue },
    { label: 'Tannarxi bor savdo', amount: report.costed.revenue, strong: true },
    { label: 'Platforma komissiyasi', amount: -report.costed.commission },
    { label: 'Tannarx (COGS)', amount: -report.cogs.total },
    { label: 'Mahsulotlar foydasi', amount: report.gross_profit, strong: true },
    { label: 'Shundan kassa foydasi', amount: report.profit_by_channel.pos.profit },
    { label: 'Shundan platforma foydasi', amount: report.profit_by_channel.online.profit },
    { label: 'Operatsion xarajatlar', amount: -report.operating_expenses.total },
    { label: `Ish haqi (${report.payroll.payments_count} ta to‘lov)`, amount: -report.payroll.total },
    { label: 'Sof foyda', amount: report.net_profit, strong: true },
  ];
}

export const ProfitLossScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId);

  const [currentYear, currentMonth] = getTashkentTodayIso().split('-').map(Number);
  const [opened] = useState(() => recallRange('profit-loss'));
  const whole = monthOrYear(opened);
  const [year, setYear] = useState<number>(whole?.year ?? currentYear);
  const [month, setMonth] = useState<number | 'all'>(whole?.month ?? currentMonth);
  const [kind, setKind] = useState<ProfitLossLineKind>('online');
  // Biznes tahlilidan kelgan aniq oraliq; davr almashtirilsa yana oddiy oy yoki yil bo‘ladi.
  const [exact, setExact] = useState(() => (whole ? null : opened));
  const dateRange = exact ?? buildProfitLossDateRange(year, month);
  const { from, to } = dateRange;
  useEffect(() => rememberRange('profit-loss', { from, to }), [from, to]);
  const reportKey = store ? `${store.id}:${dateRange.from}:${dateRange.to}` : null;
  const linesKey = `${reportKey}:${kind}`;
  // Sahifa davr va bo‘lim bilan birga saqlanadi: ular almashsa yana 1-sahifadan boshlanadi.
  const [linesPage, setLinesPage] = useState({ scope: '', page: 1 });
  const page = linesPage.scope === linesKey ? linesPage.page : 1;

  const {
    data: summary,
    error,
    isLoading: loading,
    reload,
  } = useServerData(
    reportKey,
    (signal) => financeAnalyticsApi.getProfitLoss(store!.id, dateRange, signal),
    { errorText: 'Foyda va zarar (P&L) hisobotini yuklab bo‘lmadi' }
  );
  const lines = useServerData(
    reportKey && `${linesKey}:${page}`,
    (signal) =>
      financeAnalyticsApi.getProfitLossLines(store!.id, { ...dateRange, kind, page, limit: 30 }, signal),
    { errorText: 'Qatorlarni yuklab bo‘lmadi', scope: linesKey }
  );
  const isPos = kind === 'pos';
  const isSales = kind === 'online' || isPos;
  const totals = isPos ? lines.data?.totals : null;

  if (!store) {
    return (
      <AppShell mode="stack" title="Foyda va Zarar (P&L)" subtitle="Do‘kon tanlanmagan">
        <EmptyStateCard
          icon="receipt_long"
          title="Do‘kon topilmadi"
          description="P&L hisobotini ko‘rish uchun avval do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  const periodLabel = exact
    ? formatPeriodRange(exact.from, exact.to)
    : month === 'all' ? `${year}-yil (Barchasi)` : `${UZ_MONTHS[month - 1]} ${year}`;

  const handlePrev = () => {
    if (exact) {
      setExact(null);
      return;
    }
    if (month === 'all') {
      setYear((y) => y - 1);
      return;
    }
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth(month - 1);
    }
  };

  const handleNext = () => {
    if (exact) {
      setExact(null);
      return;
    }
    if (month === 'all') {
      setYear((y) => Math.min(currentYear, y + 1));
      return;
    }
    if (year > currentYear || (year === currentYear && month >= currentMonth)) {
      return;
    }
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth(month + 1);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Foyda va Zarar (P&L)"
      subtitle={`${store.name} • ${periodLabel}`}
    >
      <div className="space-y-5">
        {/* Period Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3 border border-surface-container/80 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              className="w-9 h-9 rounded-xl hover:bg-surface-container dark:hover:bg-slate-800 flex items-center justify-center text-on-surface dark:text-white cursor-pointer"
              aria-label="Oldingi davr"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_left</span>
            </button>
            <span className="px-3 text-sm font-bold text-on-surface dark:text-white tabular-nums min-w-[148px] text-center">
              {periodLabel}
            </span>
            <button
              type="button"
              onClick={handleNext}
              className="w-9 h-9 rounded-xl hover:bg-surface-container dark:hover:bg-slate-800 flex items-center justify-center text-on-surface dark:text-white cursor-pointer"
              aria-label="Keyingi davr"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_right</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline text-xs font-mono text-on-surface-variant dark:text-slate-400 tabular-nums mr-2">
              {dateRange.from} — {dateRange.to}
            </span>
            <button
              type="button"
              onClick={() => {
                setExact(null);
                setMonth(currentMonth);
              }}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                month !== 'all'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              Oylik
            </button>
            <button
              type="button"
              onClick={() => {
                setExact(null);
                setMonth('all');
              }}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                month === 'all'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              Yillik ({year})
            </button>
          </div>
        </div>

        {error && <ErrorRetryBanner message={error} onRetry={reload} />}

        {loading && !summary ? (
          <div className="space-y-4">
            <KpiRowSkeleton count={4} />
            <ListRowSkeleton rows={4} />
          </div>
        ) : summary ? (
          <>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  label: 'Jami savdo',
                  value: summary.revenue.total,
                  note: `Onlayn ${formatSum(summary.revenue.online.net)} · Kassa ${formatSum(summary.revenue.pos.net)}`,
                },
                {
                  label: 'Mahsulotlar foydasi',
                  value: summary.gross_profit,
                  note: `Tannarx: ${formatSum(summary.cogs.total)} · Komissiya: ${formatSum(summary.costed.commission)}`,
                },
                {
                  label: 'Xarajatlar va ish haqi',
                  value: summary.operating_expenses.total + summary.payroll.total,
                  note: `Ish haqi: ${formatSum(summary.payroll.total)}`,
                },
                {
                  label: summary.is_estimated ? 'Sof foyda (to‘liq emas)' : 'Sof foyda',
                  value: summary.net_profit,
                  note:
                    summary.net_margin_percent === null
                      ? 'Tannarxi bor savdo yo‘q'
                      : `Tannarxi bor savdoning ${summary.net_margin_percent}%`,
                },
              ].map((card) => (
                <div key={card.label} className={cardClass}>
                  <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                    {card.label}
                  </div>
                  <div
                    className={`mt-2 text-xl font-extrabold tabular-nums ${
                      card.value < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-on-surface dark:text-white'
                    }`}
                  >
                    {formatSum(card.value)}
                  </div>
                  <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                    {card.note}
                  </div>
                </div>
              ))}
            </section>

            <UncostedSalesNotice uncosted={summary.uncosted} />

            <ProfitBreakdown storeId={store.id} range={dateRange} by={month === 'all' ? 'month' : 'day'} />

            <section className={`${cardClass} space-y-3`}>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">Moddalar kesimi</h3>
              <div className="divide-y divide-surface-container dark:divide-slate-800">
                {statementRows(summary).map((row) => (
                  <div
                    key={row.label}
                    className={`py-3 flex items-center justify-between gap-4 text-sm ${
                      row.strong
                        ? 'font-bold text-on-surface dark:text-white'
                        : 'text-on-surface-variant dark:text-slate-300'
                    }`}
                  >
                    <span>{row.label}</span>
                    <span
                      className={`tabular-nums ${row.amount < 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}
                    >
                      {formatSum(row.amount)}
                    </span>
                  </div>
                ))}
              </div>
              {summary.revenue.cancelled_orders.count > 0 && (
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  Bekor qilingan {summary.revenue.cancelled_orders.count} ta buyurtma (
                  {formatSum(summary.revenue.cancelled_orders.amount)}) daromadga kirmagan.
                </p>
              )}
              <ExportButtons
                endpoint={`/api/v1/stores/${store.id}/finance/profit-loss/export`}
                query={dateRange}
                filename={`foyda-zarar-${dateRange.from}_${dateRange.to}`}
                formats={['xlsx']}
              />
            </section>

            <section className={`${cardClass} space-y-3.5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  Batafsil qatorlar
                  {lines.data ? ` (${lines.data.pagination.total_items} ta)` : ''}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {LINE_KINDS.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setKind(option.id)}
                      className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                        kind === option.id
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {isPos && (
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  Sof savdo = yalpi savdo − chegirma − qaytarilgan. Qaytarish puli qaytarilgan kunga yoziladi, shuning
                  uchun oldingi davrda sotilib shu davrda qaytarilgan chek ham ro‘yxatda turadi.
                </p>
              )}

              {lines.error ? (
                <ErrorRetryBanner message={lines.error} onRetry={lines.reload} />
              ) : !lines.data ? (
                <ListRowSkeleton rows={3} />
              ) : lines.data.items.length === 0 ? (
                <EmptyStateCard
                  icon="list_alt"
                  title="Qatorlar yo‘q"
                  description="Tanlangan davrda bu bo‘limda yozuv mavjud emas."
                />
              ) : (
                <div className="overflow-x-auto -mx-2 px-2">
                  <table className={`w-full text-left border-collapse text-xs ${isPos ? 'min-w-[860px]' : 'min-w-[600px]'}`}>
                    <thead>
                      <tr className="border-b border-surface-container dark:border-slate-800 text-[11px] uppercase tracking-wider text-on-surface-variant dark:text-slate-400">
                        {(isSales
                          ? isPos
                            ? ['Sana', 'Raqam', ...POS_COLUMNS.map((c) => c.label)]
                            : ['Sana', 'Raqam', 'Summa', 'Chegirma', 'Komissiya', 'Tannarx']
                          : ['Sana', 'Nomi', 'Kategoriya', 'Xodim', 'Summa']
                        ).map((title, index) => (
                          <th
                            key={title}
                            className={`py-2.5 pr-3 font-semibold ${
                              (isSales ? index > 1 : index === 4) ? 'text-right' : ''
                            }`}
                          >
                            {title}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container/70 dark:divide-slate-800/80 text-on-surface dark:text-white tabular-nums">
                      {lines.data.items.map((line, index) => (
                        <tr key={`${line.date}-${line.ref ?? line.title}-${index}`}>
                          <td className="py-3 pr-3 whitespace-nowrap">{formatDateShort(line.date)}</td>
                          {isPos ? (
                            <>
                              <td className="py-3 pr-3 font-semibold">
                                {line.ref}
                                {line.sold_earlier ? (
                                  <span className="block text-[11px] font-normal text-on-surface-variant dark:text-slate-400">
                                    oldingi davrda sotilgan
                                  </span>
                                ) : (
                                  (line.refunded ?? 0) > 0 && (
                                    <span className="block text-[11px] font-normal text-rose-600 dark:text-rose-400">
                                      {(line.net_sales ?? 0) > 0 ? 'qisman qaytarilgan' : 'to‘liq qaytarilgan'}
                                    </span>
                                  )
                                )}
                              </td>
                              {POS_COLUMNS.map((column) => (
                                <td
                                  key={column.id}
                                  className={`py-3 pr-3 text-right ${column.strong ? 'font-semibold' : ''} ${
                                    column.minus && line[column.id] ? 'text-rose-600 dark:text-rose-400' : ''
                                  }`}
                                >
                                  {formatSum((column.minus ? -1 : 1) * (line[column.id] ?? 0))}
                                  {column.id === 'cogs' && (line.missing_cost_items ?? 0) > 0 && (
                                    <span className="block text-[11px] text-amber-600 dark:text-amber-400">
                                      {line.missing_cost_items} ta mahsulotda kiritilmagan
                                    </span>
                                  )}
                                </td>
                              ))}
                            </>
                          ) : isSales ? (
                            <>
                              <td className="py-3 pr-3 font-semibold">{line.ref}</td>
                              <td className="py-3 pr-3 text-right">{formatSum(line.gross ?? 0)}</td>
                              <td className="py-3 pr-3 text-right">{formatSum(line.discount ?? 0)}</td>
                              <td className="py-3 pr-3 text-right">
                                {formatSum(line.commission ?? 0)}
                              </td>
                              <td className="py-3 pr-3 text-right">
                                {formatSum(line.cogs ?? 0)}
                                {(line.missing_cost_items ?? 0) > 0 && (
                                  <span className="block text-[11px] text-amber-600 dark:text-amber-400">
                                    {line.missing_cost_items} ta mahsulotda kiritilmagan
                                  </span>
                                )}
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="py-3 pr-3 font-semibold max-w-[220px] truncate">{line.title}</td>
                              <td className="py-3 pr-3">
                                {CATEGORY_FALLBACK[line.category as ExpenseCategory]?.name ?? line.category}
                              </td>
                              <td className="py-3 pr-3">{line.staff || '—'}</td>
                              <td className="py-3 pr-3 text-right font-semibold">
                                {formatSum(line.amount ?? 0)}
                              </td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                    {totals && (
                      <tfoot className="border-t-2 border-surface-container dark:border-slate-700 font-bold text-on-surface dark:text-white tabular-nums">
                        <tr>
                          <td className="py-3 pr-3" colSpan={2}>
                            Jami
                          </td>
                          {POS_COLUMNS.map((column) => (
                            <td key={column.id} className="py-3 pr-3 text-right">
                              {formatSum((column.minus ? -1 : 1) * (totals[column.id] ?? 0))}
                            </td>
                          ))}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              )}
              <Pager
                info={lines.data?.pagination}
                disabled={lines.isLoading}
                onPage={(next) => setLinesPage({ scope: linesKey, page: next })}
              />
            </section>
          </>
        ) : (
          <EmptyStateCard
            icon="receipt_long"
            title="P&L ma’lumotlari topilmadi"
            description="Tanlangan davr uchun hisobot hali shakllanmagan."
          />
        )}
      </div>
    </AppShell>
  );
};
