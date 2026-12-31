import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { mapExpenseDtoToItem, useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import {
  ExpenseAnalyticsDto,
  ExpenseMonthDto,
  expensesApi,
} from '../services/expensesApi';
import { ExpenseItem } from '../types';
import {
  buildExpensesCsv,
  formatMonthLabelUz,
  getPaymentMethodLabel,
  getTashkentTodayIso,
  resolveExpenseMeta,
  TONE_STYLES,
} from '../utils/expenseMeta';

type PeriodTab = 'today' | 'week' | 'month' | 'year' | 'custom';

function formatCompactSum(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}B`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}K`;
  return String(Math.round(val));
}

export const ExpenseAnalyticsScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenseCategories,
    refreshExpenses,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const todayIso = getTashkentTodayIso();

  const [period, setPeriod] = useState<PeriodTab>('month');
  const [customFrom, setCustomFrom] = useState(() => `${todayIso.slice(0, 7)}-01`);
  const [customTo, setCustomTo] = useState(() => todayIso);
  const [sortDesc, setSortDesc] = useState(true);

  const [analytics, setAnalytics] = useState<ExpenseAnalyticsDto | null>(null);
  const [months, setMonths] = useState<ExpenseMonthDto[]>([]);
  const [periodExpenses, setPeriodExpenses] = useState<ExpenseItem[]>([]);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string | null>(null);
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (!store?.id) return;
    if (period === 'custom' && (!customFrom || !customTo || customFrom > customTo)) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, monthsRes] = await Promise.all([
        expensesApi.getAnalytics(
          store.id,
          period === 'custom'
            ? { from: customFrom, to: customTo }
            : { period }
        ),
        expensesApi.getMonths(store.id),
        expenseCategories.length === 0 ? refreshExpenses(store.id) : Promise.resolve(),
      ]);

      setAnalytics(analyticsRes);
      const sortedMonths = [...(monthsRes.items || [])].sort(
        (a, b) => a.year - b.year || a.month - b.month
      );
      setMonths(sortedMonths);
      if (sortedMonths.length > 0) {
        const cur = sortedMonths.find((m) => m.is_current) || sortedMonths[sortedMonths.length - 1];
        setSelectedMonthKey((prev) => prev || `${cur.year}-${String(cur.month).padStart(2, '0')}`);
      }

      if (analyticsRes.from && analyticsRes.to) {
        const listRes = await expensesApi.getExpenses(store.id, {
          from: analyticsRes.from,
          to: analyticsRes.to,
          page: 1,
          limit: 100,
        });
        setPeriodExpenses(
          (listRes.items || []).map((dto) => mapExpenseDtoToItem(dto, store.id))
        );
      }
      setHoveredDayIdx(null);
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Xarajat analitikasini yuklab bo‘lmadi'));
    } finally {
      setLoading(false);
    }
  }, [store?.id, period, customFrom, customTo]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const sortedCategories = useMemo(() => {
    const list = [...(analytics?.by_category || [])];
    list.sort((a, b) => (sortDesc ? b.amount - a.amount : a.amount - b.amount));
    return list;
  }, [analytics?.by_category, sortDesc]);

  const topCategory = useMemo(() => {
    const list = [...(analytics?.by_category || [])].sort((a, b) => b.amount - a.amount);
    return list[0] || null;
  }, [analytics?.by_category]);

  const recurringVsOneTime = useMemo(() => {
    const recurringSum = periodExpenses
      .filter((e) => e.isRecurring)
      .reduce((acc, e) => acc + e.amount, 0);
    const total = periodExpenses.reduce((acc, e) => acc + e.amount, 0);
    const oneTimeSum = Math.max(0, total - recurringSum);
    const recurringPct = total > 0 ? Math.round((recurringSum / total) * 100) : 0;
    return {
      recurringSum,
      oneTimeSum,
      recurringPct,
      oneTimePct: total > 0 ? 100 - recurringPct : 0,
      total,
    };
  }, [periodExpenses]);

  const paymentMethodRows = useMemo(() => {
    const map = new Map<string, { key: string; label: string; amount: number; count: number }>();
    const total = periodExpenses.reduce((acc, e) => acc + e.amount, 0);
    for (const exp of periodExpenses) {
      const key = exp.paymentMethod || 'unspecified';
      const cur = map.get(key);
      if (cur) {
        cur.amount += exp.amount;
        cur.count += 1;
      } else {
        map.set(key, {
          key,
          label: getPaymentMethodLabel(exp.paymentMethod),
          amount: exp.amount,
          count: 1,
        });
      }
    }
    return Array.from(map.values())
      .map((row) => ({
        ...row,
        pct: total > 0 ? Number(((row.amount / total) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [periodExpenses]);

  const staffRows = useMemo(() => {
    const map = new Map<string, { name: string; amount: number; count: number; categories: Set<string> }>();
    const total = periodExpenses.reduce((acc, e) => acc + e.amount, 0);
    for (const exp of periodExpenses) {
      const actor = exp.createdByName?.trim() || 'Ko‘rsatilmagan';
      const meta = resolveExpenseMeta(exp, expenseCategories);
      const cur = map.get(actor);
      if (cur) {
        cur.amount += exp.amount;
        cur.count += 1;
        cur.categories.add(meta.name);
      } else {
        map.set(actor, {
          name: actor,
          amount: exp.amount,
          count: 1,
          categories: new Set([meta.name]),
        });
      }
    }
    return Array.from(map.values())
      .map((s) => ({
        ...s,
        pct: total > 0 ? ((s.amount / total) * 100).toFixed(1) : '0.0',
        summary: Array.from(s.categories).slice(0, 3).join(', '),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [periodExpenses, expenseCategories]);

  const monthlyStats = useMemo(() => {
    // Chizmada oxirgi 6 oy turadi: o‘rtacha ham shu oylardan, xarajatsiz oylarsiz.
    const shown = months.slice(-6);
    const spent = shown.filter((m) => m.total_amount > 0);
    const maxVal = Math.max(...shown.map((m) => m.total_amount), 1);
    const avgVal =
      spent.length > 0
        ? Math.round(spent.reduce((acc, m) => acc + m.total_amount, 0) / spent.length)
        : 0;
    return { maxVal, avgVal };
  }, [months]);

  const activeMonth = useMemo(() => {
    if (months.length === 0) return null;
    if (selectedMonthKey) {
      const found = months.find(
        (m) => `${m.year}-${String(m.month).padStart(2, '0')}` === selectedMonthKey
      );
      if (found) return found;
    }
    return months[months.length - 1];
  }, [months, selectedMonthKey]);

  const dailyChart = useMemo(() => {
    const pts = analytics?.daily_trend || [];
    if (pts.length === 0) return null;
    const width = 640;
    const height = 210;
    const padLeft = 48;
    const padRight = 16;
    const padTop = 18;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;
    const maxVal = Math.max(...pts.map((p) => p.amount), 1);

    const coords = pts.map((pt, idx) => {
      const x =
        pts.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (pts.length - 1)) * plotW;
      const y = padTop + plotH - (pt.amount / maxVal) * plotH;
      return { ...pt, x, y, idx };
    });

    const linePath = coords
      .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
      .join(' ');

    const areaPath =
      coords.length > 1
        ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
        : '';

    const yTicks = [0, 0.5, 1].map((ratio) => ({
      value: Math.round(maxVal * ratio),
      y: padTop + plotH - ratio * plotH,
    }));

    return { width, height, padLeft, padTop, plotH, coords, linePath, areaPath, yTicks };
  }, [analytics?.daily_trend]);

  const activeDayPoint =
    dailyChart && dailyChart.coords.length > 0
      ? dailyChart.coords[
          hoveredDayIdx !== null && hoveredDayIdx < dailyChart.coords.length
            ? hoveredDayIdx
            : dailyChart.coords.length - 1
        ]
      : null;

  const handleExportCsv = () => {
    if (!store || periodExpenses.length === 0) {
      showToast('Eksport qilish uchun ushbu davrda xarajatlar topilmadi', 'info');
      return;
    }
    const csv = buildExpensesCsv(periodExpenses);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const fromSlug = analytics?.from || 'start';
    const toSlug = analytics?.to || 'end';
    link.download = `expenses-analytics-${fromSlug}-to-${toSlug}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`${periodExpenses.length} ta xarajat CSV faylga yuklandi`, 'download');
  };

  if (!store) return null;

  const diffPct = analytics?.previous_period_diff_percent;

  return (
    <AppShell
      mode="stack"
      title="Xarajatlar Analitikasi"
      subtitle={
        analytics ? `${store.name} · ${formatDateShort(analytics.from)} — ${formatDateShort(analytics.to)}` : store.name
      }
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-surface-container whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">download</span>
            <span className="hidden sm:inline">CSV Eksport</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('expenses')}
            className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer hover:bg-surface-container whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[16px]">receipt_long</span>
            <span className="hidden sm:inline">Ro‘yxat</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-16">
        {/* Period Tabs */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'today', label: 'Bugun' },
                { id: 'week', label: 'Shu hafta' },
                { id: 'month', label: 'Shu oy' },
                { id: 'year', label: 'Shu yil' },
                { id: 'custom', label: 'Maxsus oraliq' },
              ] as { id: PeriodTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPeriod(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  period === t.id
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {period === 'custom' && (
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3.5 border border-surface-container/60 dark:border-slate-800 flex flex-wrap items-end gap-3">
              <div>
                <label className="text-[11px] font-semibold text-outline block mb-1">
                  Boshlanish sanasi
                </label>
                <input
                  type="date"
                  value={customFrom}
                  max={customTo || undefined}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold tabular-nums outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-outline block mb-1">
                  Tugash sanasi
                </label>
                <input
                  type="date"
                  value={customTo}
                  min={customFrom || undefined}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold tabular-nums outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadAnalytics()}
                className="h-9 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Yangilash
              </button>
            </div>
          )}
        </div>

        {error && <ErrorRetryBanner message={error} onRetry={loadAnalytics} />}

        {loading && !analytics ? (
          <div className="space-y-4">
            <KpiRowSkeleton count={3} />
            <ListRowSkeleton rows={3} />
          </div>
        ) : analytics ? (
          <>
            {/* Top KPI Bento */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-xs flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                      Tanlangan davr xarajati
                    </span>
                    <span className="text-xs font-bold text-outline tabular-nums">
                      {periodExpenses.length} ta yozuv
                    </span>
                  </div>
                  <div className="text-3xl font-extrabold text-on-surface dark:text-white mt-1.5 tabular-nums">
                    {formatSum(analytics.total_amount)}{' '}
                    <span className="text-sm font-medium text-outline">so‘m</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-outline mt-1.5 tabular-nums">
                    <span>
                      Oldingi davr ({formatDateShort(analytics.previous_from)} — {formatDateShort(analytics.previous_to)})
                      {analytics.previous_total_amount !== undefined &&
                        `: ${formatSum(analytics.previous_total_amount)} so‘m`}
                    </span>
                    {diffPct !== null && diffPct !== undefined && (
                      <span
                        className={`font-bold ${
                          diffPct > 0
                            ? 'text-error'
                            : diffPct < 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-outline'
                        }`}
                      >
                        {diffPct > 0 ? `+${diffPct}%` : `${diffPct}%`}
                      </span>
                    )}
                  </div>
                </div>

                {topCategory && (
                  <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: topCategory.color || TONE_STYLES.slate.hex }}
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] text-outline truncate">Eng katta kategoriya</p>
                        <p className="text-xs font-bold truncate">{topCategory.name}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <span className="text-xs font-bold text-primary block">
                        {formatSum(topCategory.amount)} so‘m
                      </span>
                      <span className="text-[11px] text-outline">
                        {topCategory.percentage.toFixed(1)}% ulush
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 grid grid-cols-2 gap-3">
                <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="w-8 h-8 rounded-xl bg-surface-container-low dark:bg-slate-800 text-primary flex items-center justify-center">
                        <span className="material-symbols-outlined text-[18px]">event_repeat</span>
                      </span>
                      <span className="text-xs font-bold text-secondary tabular-nums">
                        {recurringVsOneTime.recurringPct}%
                      </span>
                    </div>
                    <p className="text-xs text-outline">Takroriy xarajatlar</p>
                    <p className="text-xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                      {formatSum(recurringVsOneTime.recurringSum)}
                    </p>
                    <span className="text-xs text-outline">so‘m</span>
                  </div>
                  <p className="text-[11px] text-outline mt-3 pt-2 border-t border-surface-container/60 dark:border-slate-800">
                    Rejali va shablon orqali yaratilgan
                  </p>
                </div>

                <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="w-8 h-8 rounded-xl bg-surface-container-low dark:bg-slate-800 text-secondary flex items-center justify-center">
                        <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                      </span>
                      <span className="text-xs font-bold text-outline tabular-nums">
                        {recurringVsOneTime.oneTimePct}%
                      </span>
                    </div>
                    <p className="text-xs text-outline">Bir martalik xarajatlar</p>
                    <p className="text-xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                      {formatSum(recurringVsOneTime.oneTimeSum)}
                    </p>
                    <span className="text-xs text-outline">so‘m</span>
                  </div>
                  <p className="text-[11px] text-outline mt-3 pt-2 border-t border-surface-container/60 dark:border-slate-800">
                    Joriy operatsion chiqimlar
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive SVG Daily Trend + Monthly Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface dark:text-white">
                      Kunlik xarajat dinamikasi
                    </h3>
                    <p className="text-xs text-outline">
                      {formatDateShort(analytics.from)} — {formatDateShort(analytics.to)}
                    </p>
                  </div>
                  {activeDayPoint && (
                    <div className="px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-bold text-primary tabular-nums">
                      {formatDateShort(activeDayPoint.date)}: {formatSum(activeDayPoint.amount)} so‘m
                    </div>
                  )}
                </div>

                {dailyChart ? (
                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox={`0 0 ${dailyChart.width} ${dailyChart.height}`}
                      className="w-full min-w-[460px] h-52 overflow-visible"
                      role="img"
                      aria-label="Kunlik xarajat grafigi"
                    >
                      <defs>
                        <linearGradient id="expenseTrendGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                          <stop offset="100%" stopColor="currentColor" stopOpacity="0.01" />
                        </linearGradient>
                      </defs>

                      {dailyChart.yTicks.map((tick, i) => (
                        <g key={i}>
                          <line
                            x1={dailyChart.padLeft}
                            x2={dailyChart.width - 16}
                            y1={tick.y}
                            y2={tick.y}
                            stroke="currentColor"
                            strokeOpacity="0.12"
                            strokeDasharray="4 4"
                          />
                          <text
                            x={dailyChart.padLeft - 8}
                            y={tick.y + 4}
                            textAnchor="end"
                            className="fill-outline text-[10px] tabular-nums"
                          >
                            {formatCompactSum(tick.value)}
                          </text>
                        </g>
                      ))}

                      {dailyChart.areaPath && (
                        <path
                          d={dailyChart.areaPath}
                          fill="url(#expenseTrendGrad)"
                          className="text-primary"
                        />
                      )}

                      <path
                        d={dailyChart.linePath}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-primary transition-all duration-500"
                      />

                      {dailyChart.coords.map((pt) => {
                        const isActive = activeDayPoint?.idx === pt.idx;
                        const labelStep = Math.max(1, Math.ceil(dailyChart.coords.length / 7));
                        const showDateLabel =
                          pt.idx === 0 ||
                          pt.idx === dailyChart.coords.length - 1 ||
                          pt.idx % labelStep === 0;
                        return (
                          <g
                            key={pt.date}
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredDayIdx(pt.idx)}
                            onClick={() => setHoveredDayIdx(pt.idx)}
                          >
                            <circle cx={pt.x} cy={pt.y} r="12" fill="transparent" />
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isActive ? 5 : 3}
                              className={
                                isActive
                                  ? 'fill-primary stroke-white dark:stroke-slate-900 stroke-2'
                                  : 'fill-primary/75'
                              }
                            />
                            {showDateLabel && (
                              <text
                                x={pt.x}
                                y={dailyChart.height - 6}
                                textAnchor="middle"
                                className="fill-outline text-[10px] tabular-nums"
                              >
                                {pt.date.slice(5)}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                ) : (
                  <div className="h-44 flex items-center justify-center text-xs text-outline">
                    Ushbu davrda kunlik grafik ma’lumoti yo‘q
                  </div>
                )}
              </div>

              {/* Monthly Comparison from /expenses/months */}
              <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-xs flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface dark:text-white">
                      Oylik taqqoslama
                    </h3>
                    <p className="text-xs text-outline">
                      {months.length > 0
                        ? `${months.length} ta qayd etilgan oy`
                        : 'Oylik tarix hali shakllanmagan'}
                    </p>
                  </div>
                  {activeMonth && (
                    <span className="px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-bold text-primary tabular-nums">
                      {formatMonthLabelUz(activeMonth.year, activeMonth.month)}
                    </span>
                  )}
                </div>

                {months.length > 0 ? (
                  <>
                    <div className="relative h-40 pt-5 flex items-end justify-between gap-2 px-1">
                      <div
                        className="absolute inset-x-0 border-b border-dashed border-outline/40 pointer-events-none flex justify-end"
                        style={{
                          bottom: `${Math.min(
                            88,
                            Math.max(
                              14,
                              Math.round((monthlyStats.avgVal / monthlyStats.maxVal) * 76 + 12)
                            )
                          )}%`,
                        }}
                      >
                        <span className="text-[10px] text-outline bg-surface-container-lowest dark:bg-slate-900 px-1 -translate-y-1/2 tabular-nums">
                          O‘rtacha: {formatCompactSum(monthlyStats.avgVal)}
                        </span>
                      </div>

                      {months.slice(-6).map((m) => {
                        const key = `${m.year}-${String(m.month).padStart(2, '0')}`;
                        const isSelected =
                          activeMonth &&
                          activeMonth.year === m.year &&
                          activeMonth.month === m.month;
                        const heightPct =
                          m.total_amount > 0
                            ? Math.max(4, Math.round((m.total_amount / monthlyStats.maxVal) * 84))
                            : 0;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => setSelectedMonthKey(key)}
                            className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group"
                          >
                            <span
                              className={`text-[10px] font-bold tabular-nums ${
                                isSelected ? 'text-primary' : 'text-outline opacity-80'
                              }`}
                            >
                              {formatCompactSum(m.total_amount)}
                            </span>
                            <div
                              className={`w-full max-w-[36px] rounded-t-lg transition-all ${
                                isSelected
                                  ? 'bg-primary'
                                  : 'bg-surface-variant dark:bg-slate-700 group-hover:bg-primary/60'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                            <span
                              className={`text-[11px] font-bold tabular-nums ${
                                isSelected ? 'text-primary' : 'text-outline'
                              }`}
                            >
                              {String(m.month).padStart(2, '0')}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {activeMonth && (
                      <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between text-xs tabular-nums">
                        <span className="text-outline">
                          {activeMonth.transactions_count} ta operatsiya
                        </span>
                        <span className="font-bold text-on-surface dark:text-white">
                          {formatSum(activeMonth.total_amount)} so‘m
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="h-40 flex items-center justify-center text-xs text-outline">
                    Oylar bo‘yicha ma’lumot topilmadi
                  </div>
                )}
              </div>
            </div>

            {/* Category Breakdown & Payment Methods */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold">Kategoriyalar bo‘yicha taqsimot</h3>
                    <p className="text-xs text-outline">
                      {sortedCategories.length} ta kategoriya
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSortDesc((v) => !v)}
                    className="h-8 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">sort</span>
                    {sortDesc ? 'Kamayish' : 'O‘sish'}
                  </button>
                </div>

                {sortedCategories.length === 0 ? (
                  <p className="text-xs text-outline py-6 text-center">
                    Tanlangan davrda xarajatlar yo‘q
                  </p>
                ) : (
                  <div className="space-y-3">
                    {sortedCategories.map((cat) => {
                      const barColor = cat.color || TONE_STYLES.slate.hex;
                      return (
                        <div key={cat.category_id} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className="w-3 h-3 rounded-full shrink-0"
                                style={{ backgroundColor: barColor }}
                              />
                              <p className="text-xs font-bold truncate">{cat.name}</p>
                            </div>
                            <div className="text-right shrink-0 tabular-nums">
                              <span className="text-xs font-bold mr-2">
                                {formatSum(cat.amount)} so‘m
                              </span>
                              <span className="text-[11px] font-bold text-primary">
                                {cat.percentage.toFixed(1)}%
                              </span>
                            </div>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${Math.max(3, cat.percentage)}%`,
                                backgroundColor: barColor,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-xs space-y-4">
                <div>
                  <h3 className="text-sm font-bold">To‘lov usullari kesimida</h3>
                  <p className="text-xs text-outline">
                    Davr ichidagi haqiqiy tranzaksiyalar asosida
                  </p>
                </div>

                {paymentMethodRows.length === 0 ? (
                  <p className="text-xs text-outline py-6 text-center">
                    To‘lov usuli bo‘yicha ma’lumot yo‘q
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {paymentMethodRows.map((pm) => (
                      <div
                        key={pm.key}
                        className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{pm.label}</p>
                          <p className="text-[11px] text-outline tabular-nums">
                            {pm.count} ta operatsiya
                          </p>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="text-xs font-bold">{formatSum(pm.amount)} so‘m</p>
                          <span className="text-[11px] font-semibold text-primary">{pm.pct}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Staff Attribution & Largest Expenses */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold">Mas’ul foydalanuvchilar</h3>
                    <p className="text-xs text-outline">Yozuvlarni kiritgan hisoblar kesimida</p>
                  </div>
                  <span className="material-symbols-outlined text-[20px] text-outline">badge</span>
                </div>

                {staffRows.length === 0 ? (
                  <p className="text-xs text-outline py-6 text-center">Ma’lumot yo‘q</p>
                ) : (
                  <div className="space-y-2.5">
                    {staffRows.map((st, idx) => {
                      const initials = st.name
                        .split(' ')
                        .map((p) => p[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase();
                      return (
                        <div
                          key={st.name}
                          className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                idx === 0
                                  ? 'bg-primary text-on-primary'
                                  : 'bg-secondary-container text-on-secondary-container'
                              }`}
                            >
                              {initials || '?'}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold truncate">{st.name}</p>
                              <p className="text-[11px] text-outline truncate">
                                {st.count} ta yozuv · {st.summary}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <p className="text-xs font-bold">{formatSum(st.amount)}</p>
                            <span className="text-[11px] text-primary font-semibold">
                              {st.pct}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold">Eng yirik xarajatlar</h3>
                    <p className="text-xs text-outline">Tanlangan davrdagi top 5 yozuv</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('expense-categories')}
                    className="text-xs font-bold text-primary hover:underline cursor-pointer"
                  >
                    Kategoriyalar →
                  </button>
                </div>

                {periodExpenses.length === 0 ? (
                  <p className="text-xs text-outline py-6 text-center">
                    Bu davrda xarajat yozuvlari yo‘q
                  </p>
                ) : (
                  <div className="space-y-2">
                    {[...periodExpenses]
                      .sort((a, b) => b.amount - a.amount)
                      .slice(0, 5)
                      .map((exp) => (
                        <button
                          key={exp.id}
                          type="button"
                          onClick={() => navigate('expense-detail', { expenseId: exp.id })}
                          className="w-full text-left p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 hover:bg-surface-container flex items-center justify-between gap-3 cursor-pointer transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-on-surface dark:text-white truncate">
                              {exp.title}
                            </p>
                            <p className="text-[11px] text-outline mt-0.5 tabular-nums truncate">
                              {exp.categoryLabel} · {exp.expenseDateIso} ·{' '}
                              {getPaymentMethodLabel(exp.paymentMethod)}
                            </p>
                          </div>
                          <span className="text-xs font-extrabold text-primary shrink-0 tabular-nums">
                            {formatSum(exp.amount)} so‘m
                          </span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <EmptyStateCard
            icon="analytics"
            title="Analitika yuklanmadi"
            description="Xarajatlar analitikasini ko‘rish uchun qayta urinib ko‘ring."
            actionLabel="Qayta yuklash"
            onAction={() => void loadAnalytics()}
          />
        )}
      </div>
    </AppShell>
  );
};
