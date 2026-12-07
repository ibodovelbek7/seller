import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { resolveExpenseMeta } from '../utils/expenseMeta';

type PeriodKey = 'today' | 'week' | 'month' | 'prev_month' | 'all';

const HISTORICAL_MONTHS = [
  { key: 'sen', label: 'Sen', total: 12100000 },
  { key: 'okt', label: 'Okt', total: 12800000 },
  { key: 'noy', label: 'Noy', total: 13500000 },
  { key: 'dek', label: 'Dek', total: 15200000 },
];

export const ExpenseAnalyticsScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenses,
    expenseCategories,
    setExpenseFilterOpen,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [period, setPeriod] = useState<PeriodKey>('month');
  const [sortDesc, setSortDesc] = useState(true);
  const [loadingPeriod, setLoadingPeriod] = useState(false);
  const [selectedBarKey, setSelectedBarKey] = useState<string>('fev');

  const storeExpenses = useMemo(
    () => expenses.filter((e) => e.storeId === store.id),
    [expenses, store.id]
  );

  const periodExpenses = useMemo(() => {
    switch (period) {
      case 'today':
        return storeExpenses.filter((e) => e.dateLabel.toLowerCase().includes('bugun'));
      case 'week':
        return storeExpenses.filter((e) => (e.monthKey || '2025-02') === '2025-02').slice(0, 5);
      case 'month':
        return storeExpenses.filter((e) => (e.monthKey || '2025-02') === '2025-02');
      case 'prev_month':
        return storeExpenses.filter((e) => (e.monthKey || '2025-02') === '2025-01');
      default:
        return storeExpenses;
    }
  }, [storeExpenses, period]);

  const totalAmount = useMemo(
    () => periodExpenses.reduce((acc, e) => acc + e.amount, 0),
    [periodExpenses]
  );

  const prevMonthAmount = useMemo(
    () =>
      storeExpenses
        .filter((e) => (e.monthKey || '2025-02') === '2025-01')
        .reduce((acc, e) => acc + e.amount, 0) || 6850000,
    [storeExpenses]
  );

  const febTotal = useMemo(
    () =>
      storeExpenses
        .filter((e) => (e.monthKey || '2025-02') === '2025-02')
        .reduce((acc, e) => acc + e.amount, 0),
    [storeExpenses]
  );

  const fixedTotal = useMemo(
    () => periodExpenses.filter((e) => e.isRecurring).reduce((acc, e) => acc + e.amount, 0),
    [periodExpenses]
  );
  const variableTotal = Math.max(0, totalAmount - fixedTotal);
  const fixedPct = totalAmount > 0 ? Math.round((fixedTotal / totalAmount) * 100) : 0;
  const variablePct = totalAmount > 0 ? 100 - fixedPct : 0;

  const paidTotal = useMemo(
    () =>
      periodExpenses.reduce((acc, e) => {
        const st = e.status || 'paid';
        const paid = e.paidAmount ?? (st === 'unpaid' ? 0 : e.amount);
        return acc + paid;
      }, 0),
    [periodExpenses]
  );
  const pendingTotal = Math.max(0, totalAmount - paidTotal);
  const paidRatio = totalAmount > 0 ? Math.round((paidTotal / totalAmount) * 100) : 100;

  const categoryRows = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        icon: string;
        bg: string;
        text: string;
        bar: string;
        amount: number;
        count: number;
      }
    >();

    periodExpenses.forEach((exp) => {
      const meta = resolveExpenseMeta(exp, expenseCategories);
      const prev = map.get(exp.category);
      if (prev) {
        prev.amount += exp.amount;
        prev.count += 1;
      } else {
        map.set(exp.category, {
          key: exp.category,
          name: meta.name,
          icon: meta.icon,
          bg: meta.style.bg,
          text: meta.style.text,
          bar: meta.style.bar,
          amount: exp.amount,
          count: 1,
        });
      }
    });

    const list = Array.from(map.values()).map((item) => ({
      ...item,
      pct: totalAmount > 0 ? Number(((item.amount / totalAmount) * 100).toFixed(1)) : 0,
    }));

    list.sort((a, b) => (sortDesc ? b.amount - a.amount : a.amount - b.amount));
    return list;
  }, [periodExpenses, expenseCategories, totalAmount, sortDesc]);

  const topCategory = categoryRows[0];

  const staffReport = useMemo(() => {
    const map = new Map<
      string,
      { name: string; role: string; amount: number; count: number; categories: Set<string> }
    >();
    periodExpenses.forEach((exp) => {
      const actor = exp.createdByName || 'Ruslan Aliyev';
      const role = exp.createdByRole || 'Do‘kon egasi';
      const meta = resolveExpenseMeta(exp, expenseCategories);
      const cur = map.get(actor);
      if (cur) {
        cur.amount += exp.amount;
        cur.count += 1;
        cur.categories.add(meta.name);
      } else {
        map.set(actor, {
          name: actor,
          role,
          amount: exp.amount,
          count: 1,
          categories: new Set([meta.name]),
        });
      }
    });
    return Array.from(map.values())
      .map((s) => ({
        ...s,
        pct: totalAmount > 0 ? ((s.amount / totalAmount) * 100).toFixed(1) : '0.0',
        summary: Array.from(s.categories).slice(0, 3).join(', '),
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [periodExpenses, expenseCategories, totalAmount]);

  const sixMonthSeries = useMemo(() => {
    const series = [
      ...HISTORICAL_MONTHS,
      { key: 'yan', label: 'Yan', total: prevMonthAmount },
      { key: 'fev', label: 'Fev', total: febTotal || 15640000 },
    ];
    const maxVal = Math.max(...series.map((s) => s.total), 1);
    const avgVal = Math.round(series.reduce((acc, s) => acc + s.total, 0) / series.length);
    return { series, maxVal, avgVal };
  }, [prevMonthAmount, febTotal]);

  const handlePeriodChange = (next: PeriodKey) => {
    setPeriod(next);
    setLoadingPeriod(true);
    setTimeout(() => setLoadingPeriod(false), 160);
  };

  const activeBar =
    sixMonthSeries.series.find((b) => b.key === selectedBarKey) ||
    sixMonthSeries.series[sixMonthSeries.series.length - 1];

  return (
    <AppShell
      mode="stack"
      title="Xarajatlar Analitikasi"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-surface-container-low dark:bg-slate-800 text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => showToast('Moliyaviy tahlil hisoboti eksport qilindi', 'download')}
            className="h-9 px-3 rounded-full bg-surface-container-low dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">download</span>
            <span className="hidden sm:inline">Eksport</span>
          </button>
          <button
            type="button"
            onClick={() => setExpenseFilterOpen(true)}
            aria-label="Filtr"
            className="w-9 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-16">
        {/* Period Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'today', label: 'Bugun' },
              { id: 'week', label: '7 kun' },
              { id: 'month', label: 'Shu oy (Fevral)' },
              { id: 'prev_month', label: 'O‘tgan oy (Yanvar)' },
              { id: 'all', label: 'Barcha davr' },
            ] as { id: PeriodKey; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handlePeriodChange(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-all ${
                period === t.id
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loadingPeriod ? (
          <div className="space-y-4">
            <KpiRowSkeleton count={2} />
            <ListRowSkeleton rows={3} />
          </div>
        ) : (
          <>
            {/* Top Bento: Hero KPI + Fixed vs Variable Split */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                      Jami xarajatlar miqdori
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-surface-container-low dark:bg-slate-800 text-xs font-bold tabular-nums">
                      {periodExpenses.length} ta order
                    </span>
                  </div>
                  <div className="text-3xl font-extrabold text-on-surface dark:text-white mt-1.5 tabular-nums">
                    {formatSum(totalAmount)}{' '}
                    <span className="text-sm font-medium text-outline">so‘m</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-outline mt-1 tabular-nums">
                    <span className="material-symbols-outlined text-[15px] text-secondary">
                      history
                    </span>
                    <span>O‘tgan oyda: {formatSum(prevMonthAmount)} so‘m</span>
                  </div>
                </div>

                {topCategory && (
                  <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${topCategory.bg} ${topCategory.text}`}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {topCategory.icon}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-outline truncate">Eng katta toifa</p>
                        <p className="text-xs font-bold truncate">{topCategory.name}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <span className="text-xs font-bold text-primary block">
                        {formatSum(topCategory.amount)} so‘m
                      </span>
                      <span className="text-[11px] text-outline">{topCategory.pct}% ulush</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-6 grid grid-cols-2 gap-3">
                <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="w-8 h-8 rounded-xl bg-surface-container-high dark:bg-slate-800 text-primary flex items-center justify-center">
                        <span className="material-symbols-outlined text-[18px]">lock_clock</span>
                      </span>
                      <span className="text-xs font-bold text-secondary tabular-nums">
                        {fixedPct}%
                      </span>
                    </div>
                    <p className="text-xs text-outline">Doimiy (Fiksirlangan)</p>
                    <p className="text-xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                      {formatSum(fixedTotal)}
                    </p>
                    <span className="text-xs text-outline">so‘m</span>
                  </div>
                  <p className="text-[11px] text-outline mt-3 pt-2 border-t border-surface-container/60 dark:border-slate-800">
                    Ijara, Maosh, Abonent to‘lovlar
                  </p>
                </div>

                <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="w-8 h-8 rounded-xl bg-secondary-container/50 text-secondary flex items-center justify-center">
                        <span className="material-symbols-outlined text-[18px]">tune</span>
                      </span>
                      <span className="text-xs font-bold text-outline tabular-nums">
                        {variablePct}%
                      </span>
                    </div>
                    <p className="text-xs text-outline">O‘zgaruvchan (Operatsion)</p>
                    <p className="text-xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                      {formatSum(variableTotal)}
                    </p>
                    <span className="text-xs text-outline">so‘m</span>
                  </div>
                  <p className="text-[11px] text-outline mt-3 pt-2 border-t border-surface-container/60 dark:border-slate-800">
                    Xaridlar, Qadoqlash, Reklama
                  </p>
                </div>
              </div>
            </div>

            {/* 6-Month Dynamics Chart + Payment Status Balance */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface dark:text-white">
                      Oylik xarajatlar dinamikasi
                    </h3>
                    <p className="text-xs text-outline">Oxirgi 6 oylik taqqoslama tahlili</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-bold text-primary tabular-nums">
                    {activeBar.label}: {formatSum(activeBar.total)} so‘m
                  </span>
                </div>

                <div className="relative h-44 pt-6 flex items-end justify-between gap-2.5 px-1">
                  {/* Average dashed line */}
                  <div
                    className="absolute inset-x-0 border-b border-dashed border-outline/40 pointer-events-none flex justify-end"
                    style={{
                      bottom: `${Math.round(
                        (sixMonthSeries.avgVal / sixMonthSeries.maxVal) * 75 + 15
                      )}%`,
                    }}
                  >
                    <span className="text-[10px] text-outline bg-surface-container-lowest dark:bg-slate-900 px-1.5 -translate-y-1/2 tabular-nums">
                      O‘rtacha: {(sixMonthSeries.avgVal / 1000000).toFixed(1)}M
                    </span>
                  </div>

                  {sixMonthSeries.series.map((bar) => {
                    const heightPct = Math.max(
                      18,
                      Math.round((bar.total / sixMonthSeries.maxVal) * 85)
                    );
                    const isSelected = bar.key === activeBar.key;
                    return (
                      <button
                        key={bar.key}
                        type="button"
                        onClick={() => setSelectedBarKey(bar.key)}
                        className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group"
                      >
                        <span
                          className={`text-[10px] font-bold tabular-nums transition-opacity ${
                            isSelected ? 'text-primary opacity-100' : 'text-outline opacity-75'
                          }`}
                        >
                          {(bar.total / 1000000).toFixed(1)}M
                        </span>
                        <div
                          className={`w-full max-w-[38px] rounded-t-lg transition-all ${
                            isSelected
                              ? 'bg-primary shadow-sm'
                              : 'bg-surface-variant dark:bg-slate-700 group-hover:bg-primary/60'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span
                          className={`text-[11px] font-bold ${
                            isSelected ? 'text-primary' : 'text-outline'
                          }`}
                        >
                          {bar.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between text-xs tabular-nums">
                  <span className="text-outline flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-primary">
                      equalizer
                    </span>
                    O‘rtacha oylik sarf-xarajat:
                  </span>
                  <span className="font-bold">{formatSum(sixMonthSeries.avgVal)} so‘m</span>
                </div>
              </div>

              <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-primary text-[19px]">
                      account_balance
                    </span>
                    To‘lov holati balansi
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-surface-container-low dark:bg-slate-800 text-[11px] font-bold tabular-nums">
                    {paidRatio}% to‘langan
                  </span>
                </div>

                <div className="w-full h-3.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden flex">
                  <div
                    className="h-full bg-primary transition-all duration-500"
                    style={{ width: `${paidRatio}%` }}
                  />
                  {pendingTotal > 0 && (
                    <div
                      className="h-full bg-error transition-all duration-500"
                      style={{ width: `${100 - paidRatio}%` }}
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80">
                    <div className="flex items-center gap-1.5 text-xs text-outline">
                      <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                      To‘langan
                    </div>
                    <p className="text-base font-extrabold text-primary mt-1 tabular-nums">
                      {formatSum(paidTotal)}
                    </p>
                    <span className="text-[11px] text-outline tabular-nums">
                      {paidRatio}% umumiy summadan
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30">
                    <div className="flex items-center gap-1.5 text-xs text-error">
                      <span className="w-2.5 h-2.5 rounded-full bg-error" />
                      Kutilmoqda (Qarz)
                    </div>
                    <p className="text-base font-extrabold text-error mt-1 tabular-nums">
                      {formatSum(pendingTotal)}
                    </p>
                    <span className="text-[11px] text-outline tabular-nums">
                      {100 - paidRatio}% qoldiq qism
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Category Breakdown & Staff Report */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold">Kategoriyalar kesimida taqsimot</h3>
                    <p className="text-xs text-outline">
                      {categoryRows.length} ta operatsion xarajat moddasi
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

                <div className="space-y-3">
                  {categoryRows.map((cat) => (
                    <div key={cat.key} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${cat.bg} ${cat.text}`}
                          >
                            <span className="material-symbols-outlined text-[17px]">
                              {cat.icon}
                            </span>
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{cat.name}</p>
                            <span className="text-[11px] text-outline">
                              {cat.count} ta operatsiya
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="text-xs font-bold">{formatSum(cat.amount)} so‘m</p>
                          <span className="text-[11px] font-bold text-primary">{cat.pct}%</span>
                        </div>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${cat.bar}`}
                          style={{ width: `${Math.max(4, cat.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold">Mas’ul xodimlar hisoboti</h3>
                      <p className="text-xs text-outline">Kim orqali rasmiylashtirilgan</p>
                    </div>
                    <span className="material-symbols-outlined text-[20px] text-outline">
                      badge
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {staffReport.map((st, idx) => {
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
                              className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                idx === 0
                                  ? 'bg-primary text-on-primary'
                                  : 'bg-secondary-container text-on-secondary-container'
                              }`}
                            >
                              {initials}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-bold truncate">{st.name}</p>
                                <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold">
                                  {st.role}
                                </span>
                              </div>
                              <p className="text-[11px] text-outline truncate mt-0.5">
                                {st.summary}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <p className="text-xs font-bold">{formatSum(st.amount)}</p>
                            <span className="text-[11px] text-secondary font-semibold">
                              {st.pct}% ulush
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      showToast('PDF Moliyaviy hisobot tayyorlandi', 'picture_as_pdf')
                    }
                    className="h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:bg-surface-container transition-colors"
                  >
                    <span className="material-symbols-outlined text-[17px] text-error">
                      picture_as_pdf
                    </span>
                    PDF Moliyaviy
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      showToast('Excel / 1C hisoboti eksport qilindi', 'table_chart')
                    }
                    className="h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:bg-surface-container transition-colors"
                  >
                    <span className="material-symbols-outlined text-[17px] text-emerald-600">
                      table_chart
                    </span>
                    Excel / 1C
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
};
