import { getTashkentTodayIso } from '../utils/expenseMeta';
import React, { useCallback, useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { financeAnalyticsApi } from '../services/financeAnalyticsApi';
import {
  buildProfitLossDateRange,
  NormalizedProfitLossLines,
  normalizeProfitLoss,
  normalizeProfitLossLines,
  ProfitLossSummary,
} from '../utils/reportNormalizers';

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

export const ProfitLossScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [currentYear, currentMonth] = getTashkentTodayIso().split('-').map(Number);
  const [year, setYear] = useState<number>(currentYear);
  const [month, setMonth] = useState<number | 'all'>(currentMonth);
  const [page, setPage] = useState<number>(1);
  const [summary, setSummary] = useState<ProfitLossSummary | null>(null);
  const [lines, setLines] = useState<NormalizedProfitLossLines>({
    items: [],
    total: 0,
    page: 1,
    totalPages: 1,
    hasNext: false,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [linesLoading, setLinesLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const dateRange = buildProfitLossDateRange(year, month);

  const loadSummaryAndLines = useCallback(async () => {
    if (!store) return;
    setLoading(true);
    setError(null);
    const { from, to } = buildProfitLossDateRange(year, month);
    try {
      const [plRaw, linesRaw] = await Promise.all([
        financeAnalyticsApi.getProfitLoss(store.id, { from, to }),
        financeAnalyticsApi
          .getProfitLossLines(store.id, { from, to, page: 1, limit: 30 })
          .catch(() => ({ items: [] })),
      ]);
      setSummary(normalizeProfitLoss(plRaw));
      setLines(normalizeProfitLossLines(linesRaw));
      setPage(1);
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Foyda va zarar (P&L) hisobotini yuklab bo‘lmadi'));
    } finally {
      setLoading(false);
    }
  }, [store, year, month]);

  useEffect(() => {
    void loadSummaryAndLines();
  }, [loadSummaryAndLines]);

  const handleLoadPage = async (nextPage: number) => {
    if (!store || nextPage < 1) return;
    setLinesLoading(true);
    const { from, to } = buildProfitLossDateRange(year, month);
    try {
      const raw = await financeAnalyticsApi.getProfitLossLines(store.id, {
        from,
        to,
        page: nextPage,
        limit: 30,
      });
      setLines(normalizeProfitLossLines(raw));
      setPage(nextPage);
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Qatorlarni yuklab bo‘lmadi'), 'error');
    } finally {
      setLinesLoading(false);
    }
  };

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

  const periodLabel = month === 'all' ? `${year}-yil (Barchasi)` : `${UZ_MONTHS[month - 1]} ${year}`;

  const handlePrev = () => {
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

  const handleExportCsv = () => {
    if (!summary) return;
    const rows: string[][] = [
      ['Modda', 'Summa (UZS)'],
      ...summary.sections.map((s) => [s.label, s.amount !== null ? String(s.amount) : 'To‘liq emas']),
    ];
    if (lines.items.length > 0) {
      rows.push([], ['Sana', 'Manba', 'Nomi', 'Miqdor', 'Tushum', 'Tannarx', 'Foyda']);
      lines.items.forEach((l) => {
        rows.push([
          l.date,
          l.source,
          l.title,
          l.quantity !== null ? String(l.quantity) : '',
          String(l.revenue),
          l.cost !== null ? String(l.cost) : 'Yo‘q',
          l.profit !== null ? String(l.profit) : 'Yo‘q',
        ]);
      });
    }
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pnl-${store.slug || store.id}-${year}-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('P&L hisobot CSV yuklab olindi', 'success');
  };

  return (
    <AppShell
      mode="stack"
      title="Foyda va Zarar (P&L)"
      subtitle={`${store.name} • ${periodLabel}`}
      rightAction={
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={!summary}
          className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-xs font-semibold text-on-surface dark:text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[16px]">download</span>
          <span>CSV</span>
        </button>
      }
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
              onClick={() => setMonth(currentMonth)}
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
              onClick={() => setMonth('all')}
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

        {error && <ErrorRetryBanner message={error} onRetry={loadSummaryAndLines} />}

        {loading && !summary ? (
          <div className="space-y-4">
            <KpiRowSkeleton count={4} />
            <ListRowSkeleton rows={4} />
          </div>
        ) : summary ? (
          <>
            {/* Top 4 KPIs */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Jami daromad
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(summary.revenue)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  {summary.currency}
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Tannarx (COGS)
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {summary.cogs !== null ? formatSum(summary.cogs) : '—'}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  {summary.grossProfit !== null
                    ? `Yalpi foyda: ${formatSum(summary.grossProfit)}`
                    : 'Tannarx to‘liq emas'}
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Xarajatlar va komissiya
                </div>
                <div className="mt-2 text-xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                  {formatSum(summary.expenses + summary.platformFee)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  Xarajat: {formatSum(summary.expenses)}
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-emerald-500/30">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Sof foyda (Net P&amp;L)
                  </span>
                  {summary.marginPercent !== null && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {summary.marginPercent}%
                    </span>
                  )}
                </div>
                <div
                  className={`mt-2 text-xl font-extrabold tabular-nums ${
                    summary.netProfit !== null && summary.netProfit < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {summary.netProfit !== null ? formatSum(summary.netProfit) : 'To‘liq emas'}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  {summary.profitDataComplete ? 'Hisobot to‘liq' : 'Tannarx ma’lumotlari yetishmaydi'}
                </div>
              </div>
            </section>

            {/* Completeness Warning & Notes */}
            {(!summary.profitDataComplete || summary.accountingNotes.length > 0) && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 flex items-start gap-3">
                <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                  warning
                </span>
                <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  {!summary.profitDataComplete && (
                    <div className="font-semibold">
                      Ayrim sotuv qatorlarida mahsulot tannarxi mavjud emas
                      {summary.missingCostLinesCount > 0
                        ? ` (${summary.missingCostLinesCount} ta qator)`
                        : ''}
                      .
                    </div>
                  )}
                  {summary.accountingNotes.map((note, idx) => (
                    <div key={idx}>{note}</div>
                  ))}
                </div>
              </div>
            )}

            {/* Statement Breakdown */}
            <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                P&amp;L moddalar kesimi
              </h3>
              <div className="divide-y divide-surface-container dark:divide-slate-800">
                {summary.sections.map((row, idx) => {
                  const isFinal = idx === summary.sections.length - 1;
                  return (
                    <div
                      key={row.label}
                      className={`py-3 flex items-center justify-between gap-4 ${
                        isFinal ? 'pt-3.5 font-extrabold' : ''
                      }`}
                    >
                      <span
                        className={`text-sm ${
                          isFinal
                            ? 'font-bold text-on-surface dark:text-white'
                            : 'text-on-surface-variant dark:text-slate-300'
                        }`}
                      >
                        {row.label}
                      </span>
                      <span
                        className={`text-sm font-bold tabular-nums ${
                          row.amount === null
                            ? 'text-outline'
                            : row.tone === 'negative'
                            ? 'text-rose-600 dark:text-rose-400'
                            : isFinal
                            ? 'text-emerald-700 dark:text-emerald-400 text-base'
                            : 'text-on-surface dark:text-white'
                        }`}
                      >
                        {row.amount === null
                          ? 'Ma’lumot yo‘q'
                          : row.tone === 'negative' && row.amount > 0
                          ? `-${formatSum(row.amount)}`
                          : formatSum(row.amount)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Detailed P&L Lines */}
            <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-on-surface dark:text-white">
                    Batafsil P&amp;L qatorlari
                  </h3>
                  <p className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                    Jami {lines.total} ta yozuv
                  </p>
                </div>
                {lines.totalPages > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={page <= 1 || linesLoading}
                      onClick={() => void handleLoadPage(page - 1)}
                      className="h-8 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Oldingi
                    </button>
                    <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-400 tabular-nums px-1">
                      {page} / {lines.totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={!lines.hasNext || linesLoading}
                      onClick={() => void handleLoadPage(page + 1)}
                      className="h-8 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Keyingi
                    </button>
                  </div>
                )}
              </div>

              {linesLoading ? (
                <ListRowSkeleton rows={3} />
              ) : lines.items.length === 0 ? (
                <EmptyStateCard
                  icon="list_alt"
                  title="Batafsil qatorlar topilmadi"
                  description="Tanlangan davrda sotuv yoki xarajat qatorlari mavjud emas."
                />
              ) : (
                <div className="overflow-x-auto -mx-2 px-2">
                  <table className="w-full text-left border-collapse min-w-[600px]">
                    <thead>
                      <tr className="border-b border-surface-container dark:border-slate-800 text-[11px] uppercase tracking-wider text-on-surface-variant dark:text-slate-400">
                        <th className="py-2.5 pr-3 font-semibold">Sana / Manba</th>
                        <th className="py-2.5 pr-3 font-semibold">Mahsulot / Modda</th>
                        <th className="py-2.5 pr-3 font-semibold text-right">Miqdor</th>
                        <th className="py-2.5 pr-3 font-semibold text-right">Tushum</th>
                        <th className="py-2.5 pr-3 font-semibold text-right">Tannarx</th>
                        <th className="py-2.5 font-semibold text-right">Foyda</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container/70 dark:divide-slate-800/80 text-xs">
                      {lines.items.map((line) => (
                        <tr key={line.id} className="hover:bg-surface-container-low/50 dark:hover:bg-slate-800/40">
                          <td className="py-3 pr-3 whitespace-nowrap">
                            <div className="font-semibold text-on-surface dark:text-white tabular-nums">
                              {line.date}
                            </div>
                            <div className="text-[11px] text-on-surface-variant dark:text-slate-400">
                              {line.source}
                              {line.reference ? ` • ${line.reference}` : ''}
                            </div>
                          </td>
                          <td className="py-3 pr-3 font-medium text-on-surface dark:text-white max-w-[220px] truncate">
                            {line.title}
                          </td>
                          <td className="py-3 pr-3 text-right tabular-nums text-on-surface-variant dark:text-slate-300">
                            {line.quantity !== null ? line.quantity : '—'}
                          </td>
                          <td className="py-3 pr-3 text-right font-semibold tabular-nums text-on-surface dark:text-white">
                            {formatSum(line.revenue)}
                          </td>
                          <td className="py-3 pr-3 text-right tabular-nums">
                            {line.cost !== null ? (
                              <span className="text-on-surface-variant dark:text-slate-300">
                                {formatSum(line.cost)}
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                Kiritilmagan
                              </span>
                            )}
                          </td>
                          <td className="py-3 text-right font-bold tabular-nums">
                            {line.profit !== null ? (
                              <span
                                className={
                                  line.profit >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }
                              >
                                {formatSum(line.profit)}
                              </span>
                            ) : (
                              <span className="text-outline">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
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
