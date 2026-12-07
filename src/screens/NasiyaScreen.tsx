import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getDebtorDocuments } from '../store/nasiyaPosStore';
import { NasiyaRecord } from '../types';

type FilterTab = 'all' | 'overdue' | 'today' | 'upcoming_7d' | 'closed';
type SortMode = 'debt_desc' | 'due_asc' | 'name_asc';

export const NasiyaScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    nasiyaRecords,
    navigate,
    sendDebtReminder,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeRecords = useMemo(
    () => nasiyaRecords.filter((r) => r.storeId === store.id),
    [nasiyaRecords, store.id]
  );

  const [tab, setTab] = useState<FilterTab>('all');
  const [sortMode, setSortMode] = useState<SortMode>('debt_desc');
  const [search, setSearch] = useState('');
  const [listLoading, setListLoading] = useState(false);

  const triggerFilterLoading = (nextTab: FilterTab) => {
    if (nextTab === tab) return;
    setTab(nextTab);
    setListLoading(true);
    window.setTimeout(() => setListLoading(false), 180);
  };

  const stats = useMemo(() => {
    let totalRemaining = 0;
    let overdueRemaining = 0;
    let todayExpected = 0;
    let upcoming7d = 0;
    let collectedTotal = 0;
    let overdueCount = 0;
    let todayCount = 0;
    let upcomingCount = 0;
    let closedCount = 0;

    storeRecords.forEach((r) => {
      const rem = Math.max(0, r.totalDebt - r.paidAmount);
      totalRemaining += rem;
      collectedTotal += r.paidAmount;
      const docs = getDebtorDocuments(r);
      const hasOverdueDoc = docs.some((d) => d.status === 'overdue' && d.totalAmount - d.paidAmount > 0);
      const hasTodayDoc = docs.some((d) => d.status === 'due_today' && d.totalAmount - d.paidAmount > 0);

      if (rem === 0 || r.status === 'closed') {
        closedCount += 1;
      } else if (r.status === 'overdue' || r.dueBucket === 'overdue' || hasOverdueDoc) {
        overdueRemaining += rem;
        overdueCount += 1;
      } else if (r.dueBucket === 'today' || hasTodayDoc) {
        todayExpected += rem;
        todayCount += 1;
      } else {
        upcoming7d += rem;
        upcomingCount += 1;
      }
    });

    return {
      totalRemaining,
      overdueRemaining,
      todayExpected,
      upcoming7d,
      collectedTotal,
      overdueCount,
      todayCount,
      upcomingCount,
      closedCount,
      activeCount: storeRecords.filter((r) => r.totalDebt - r.paidAmount > 0).length,
    };
  }, [storeRecords]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = storeRecords.filter((r) => {
      const rem = Math.max(0, r.totalDebt - r.paidAmount);
      const docs = getDebtorDocuments(r);
      const isOverdue =
        rem > 0 &&
        (r.status === 'overdue' ||
          r.dueBucket === 'overdue' ||
          docs.some((d) => d.status === 'overdue' && d.totalAmount - d.paidAmount > 0));
      const isToday =
        rem > 0 &&
        (r.dueBucket === 'today' ||
          docs.some((d) => d.status === 'due_today' && d.totalAmount - d.paidAmount > 0));
      const isClosed = rem === 0 || r.status === 'closed';

      if (tab === 'overdue' && !isOverdue) return false;
      if (tab === 'today' && !isToday) return false;
      if (tab === 'upcoming_7d' && (isClosed || isOverdue || isToday)) return false;
      if (tab === 'closed' && !isClosed) return false;

      if (q) {
        const hit =
          r.customerName.toLowerCase().includes(q) ||
          r.customerPhone.toLowerCase().includes(q) ||
          r.itemsNote.toLowerCase().includes(q) ||
          docs.some((d) => d.docNumber.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const remA = Math.max(0, a.totalDebt - a.paidAmount);
      const remB = Math.max(0, b.totalDebt - b.paidAmount);
      if (sortMode === 'debt_desc') return remB - remA;
      if (sortMode === 'name_asc') return a.customerName.localeCompare(b.customerName);
      return (a.dueIsoDate || a.dueDate).localeCompare(b.dueIsoDate || b.dueDate);
    });
  }, [storeRecords, tab, search, sortMode]);

  const cycleSortMode = () => {
    const next: SortMode =
      sortMode === 'debt_desc' ? 'due_asc' : sortMode === 'due_asc' ? 'name_asc' : 'debt_desc';
    setSortMode(next);
    const labelMap: Record<SortMode, string> = {
      debt_desc: 'Eng katta qarz bo‘yicha',
      due_asc: 'Eng yaqin muddat bo‘yicha',
      name_asc: 'Alifbo bo‘yicha (A–Z)',
    };
    showToast(`Saralash: ${labelMap[next]}`, 'sort');
  };

  const getDebtorTone = (rec: NasiyaRecord) => {
    const rem = Math.max(0, rec.totalDebt - rec.paidAmount);
    if (rem === 0 || rec.status === 'closed') {
      return {
        label: 'Yopilgan',
        badgeCls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
        amountCls: 'text-emerald-600 dark:text-emerald-400',
        icon: 'task_alt',
      };
    }
    if (rec.status === 'overdue' || rec.dueBucket === 'overdue') {
      return {
        label: 'Muddati o‘tgan',
        badgeCls: 'bg-error-container text-error dark:bg-rose-950/60 dark:text-rose-300',
        amountCls: 'text-error dark:text-rose-400',
        icon: 'warning',
      };
    }
    if (rec.dueBucket === 'today') {
      return {
        label: 'Bugun to‘lanadi',
        badgeCls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
        amountCls: 'text-amber-600 dark:text-amber-400',
        icon: 'today',
      };
    }
    return {
      label: 'Faol',
      badgeCls: 'bg-secondary-container text-on-secondary-container dark:bg-emerald-950/50 dark:text-emerald-300',
      amountCls: 'text-on-surface dark:text-white',
      icon: 'schedule',
    };
  };

  return (
    <AppShell
      mode="stack"
      title="Qarzdorlar Dashboard"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigate('debt-calendar')}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-primary">calendar_month</span>
            <span className="hidden sm:inline">Taqvim</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('add-debt')}
            className="h-9 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <span className="material-symbols-outlined text-[17px]">add</span>
            <span className="hidden sm:inline">Yangi nasiya</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-12">
        {/* Hero Portfolio Overview Card */}
        <section className="rounded-3xl bg-gradient-to-br from-[#004127] via-[#005232] to-[#006B42] text-white p-5 sm:p-6 shadow-md">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-emerald-200 text-xs font-bold uppercase tracking-wider">
                <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
                <span>Jami Nasiya Balansi ({store.name})</span>
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold mt-2 tabular-nums tracking-tight">
                {formatSum(stats.totalRemaining)}{' '}
                <span className="text-base font-semibold text-emerald-100">so‘m</span>
              </div>
              <div className="text-xs text-emerald-100/90 mt-1.5">
                {stats.activeCount} ta faol qarzdor · Undirilgan: {formatSum(stats.collectedTotal)} so‘m
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('debt-calendar')}
              className="h-10 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">event_note</span>
              <span>To‘lov taqvimi</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-white/15">
            <div className="rounded-2xl bg-black/20 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-200">
                <span className="material-symbols-outlined text-[15px]">warning</span>
                <span>Muddati o‘tgan qarzlar</span>
              </div>
              <div className="text-lg font-extrabold text-white mt-1 tabular-nums">
                {formatSum(stats.overdueRemaining)} so‘m
              </div>
              <div className="text-[11px] text-rose-200/90 mt-0.5 tabular-nums">
                {stats.overdueCount} ta kechikkan mijoz
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-100">
                <span className="material-symbols-outlined text-[15px]">payments</span>
                <span>Bugun kutilayotgan tushum</span>
              </div>
              <div className="text-lg font-extrabold text-white mt-1 tabular-nums">
                {formatSum(stats.todayExpected)} so‘m
              </div>
              <div className="text-[11px] text-emerald-100/90 mt-0.5 tabular-nums">
                {stats.todayCount} ta rejalashtirilgan to‘lov
              </div>
            </div>
          </div>
        </section>

        {/* Micro-Metrics Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => triggerFilterLoading('today')}
            className="text-left p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 hover:border-primary/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                Bugun kutilmoqda
              </span>
              <span className="material-symbols-outlined text-[18px] text-amber-500">today</span>
            </div>
            <div className="text-lg font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
              {formatSum(stats.todayExpected)} so‘m
            </div>
            <div className="text-xs text-outline mt-0.5">{stats.todayCount} ta mijoz</div>
          </button>

          <button
            type="button"
            onClick={() => triggerFilterLoading('upcoming_7d')}
            className="text-left p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 hover:border-primary/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                Yaqin 7 kun
              </span>
              <span className="material-symbols-outlined text-[18px] text-primary">date_range</span>
            </div>
            <div className="text-lg font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
              {formatSum(stats.upcoming7d)} so‘m
            </div>
            <div className="text-xs text-outline mt-0.5">{stats.upcomingCount} ta faol hujjat</div>
          </button>

          <button
            type="button"
            onClick={() => triggerFilterLoading('overdue')}
            className="text-left p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 hover:border-error/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-error">
                Kechikkanlar
              </span>
              <span className="material-symbols-outlined text-[18px] text-error">notification_important</span>
            </div>
            <div className="text-lg font-extrabold text-error mt-1 tabular-nums">
              {formatSum(stats.overdueRemaining)} so‘m
            </div>
            <div className="text-xs text-error/80 mt-0.5">{stats.overdueCount} ta mijoz kechikmoqda</div>
          </button>
        </section>

        {/* Search + Sort + Filter Tabs */}
        <section className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Mijoz ismi, telefon yoki #QZ raqami..."
                className="w-full h-11 pl-10 pr-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Qidiruvni tozalash"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={cycleSortMode}
                className="h-11 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">sort</span>
                <span>
                  {sortMode === 'debt_desc'
                    ? 'Qarz: Yuqoridan'
                    : sortMode === 'due_asc'
                    ? 'Muddat: Yaqin'
                    : 'Ism: A–Z'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => showToast('Qarzdorlar ro‘yxati Excel (.xlsx) fayliga tayyorlandi', 'download')}
                className="h-11 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">table_view</span>
                <span className="hidden sm:inline">Excel</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                { id: 'all', label: `Barchasi (${storeRecords.length})` },
                { id: 'overdue', label: `Muddati o‘tgan (${stats.overdueCount})` },
                { id: 'today', label: `Bugun (${stats.todayCount})` },
                { id: 'upcoming_7d', label: `Yaqin 7 kun (${stats.upcomingCount})` },
                { id: 'closed', label: `Yopilganlar (${stats.closedCount})` },
              ] as { id: FilterTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => triggerFilterLoading(item.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        {/* Debtors List */}
        {listLoading ? (
          <ListRowSkeleton rows={4} />
        ) : filtered.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center space-y-3 border border-surface-container dark:border-slate-800">
            <span className="material-symbols-outlined text-[40px] text-outline">credit_score</span>
            <h3 className="text-sm font-bold">Qarzdorlar topilmadi</h3>
            <p className="text-xs text-outline max-w-sm mx-auto">
              Tanlangan filtr yoki qidiruv so‘rovi bo‘yicha nasiya yozuvlari mavjud emas.
            </p>
            <button
              type="button"
              onClick={() => navigate('add-debt')}
              className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">add</span>
              <span>Yangi nasiya qo‘shish</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filtered.map((rec) => {
              const remaining = Math.max(0, rec.totalDebt - rec.paidAmount);
              const pct = rec.totalDebt > 0 ? Math.round((rec.paidAmount / rec.totalDebt) * 100) : 100;
              const docs = getDebtorDocuments(rec);
              const activeDocCount = docs.filter((d) => d.totalAmount - d.paidAmount > 0).length;
              const tone = getDebtorTone(rec);

              return (
                <div
                  key={rec.id}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between gap-3.5"
                >
                  <div
                    onClick={() => navigate('debtor-profile', { debtorId: rec.id })}
                    className="space-y-3 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary dark:bg-emerald-950/60 dark:text-emerald-300 font-extrabold text-sm flex items-center justify-center shrink-0">
                          {rec.customerName
                            .split(' ')
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-base font-bold text-on-surface dark:text-white truncate">
                              {rec.customerName}
                            </h4>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tone.badgeCls}`}>
                              {tone.label}
                            </span>
                          </div>
                          <div className="text-xs text-outline mt-0.5 flex items-center gap-2">
                            <span>{rec.customerPhone}</span>
                            <span>·</span>
                            <span>{activeDocCount || docs.length} ta hujjat</span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-[11px] text-outline">Muddat: {rec.dueDate}</div>
                        <div className={`text-base font-extrabold tabular-nums ${tone.amountCls}`}>
                          {formatSum(remaining)} so‘m
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-on-surface-variant dark:text-slate-300 bg-surface-container-low dark:bg-slate-800/80 px-3 py-2 rounded-xl line-clamp-2">
                      {rec.itemsNote}
                    </p>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-outline tabular-nums">
                        <span>To‘langan: {formatSum(rec.paidAmount)} so‘m ({pct}%)</span>
                        <span>Jami: {formatSum(rec.totalDebt)} so‘m</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            remaining === 0
                              ? 'bg-emerald-500'
                              : rec.status === 'overdue'
                              ? 'bg-error'
                              : 'bg-primary'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Quick Actions */}
                  <div className="flex items-center gap-2 pt-2 border-t border-surface-container dark:border-slate-800">
                    <a
                      href={`tel:${rec.customerPhone.replace(/\s/g, '')}`}
                      onClick={() => showToast(`${rec.customerName}ga qo‘ng‘iroq qilinmoqda`, 'call')}
                      className="w-10 h-10 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 flex items-center justify-center shrink-0 hover:bg-surface-container-high transition-colors"
                      title="Qo‘ng‘iroq qilish"
                    >
                      <span className="material-symbols-outlined text-[18px]">call</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        sendDebtReminder({
                          storeId: store.id,
                          debtorId: rec.id,
                          channel: 'sms',
                        })
                      }
                      className="w-10 h-10 rounded-xl bg-surface-container dark:bg-slate-800 text-primary flex items-center justify-center shrink-0 hover:bg-surface-container-high transition-colors cursor-pointer"
                      title="SMS eslatma yuborish"
                    >
                      <span className="material-symbols-outlined text-[18px]">sms</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('debtor-profile', { debtorId: rec.id })}
                      className="flex-1 h-10 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">person</span>
                      <span>Profil</span>
                    </button>

                    {remaining > 0 && (
                      <button
                        type="button"
                        onClick={() => navigate('repay-debt', { debtorId: rec.id })}
                        className="flex-1 h-10 px-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[17px]">payments</span>
                        <span>To‘lov olish</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mobile Bottom Sticky CTA */}
      <div className="fixed bottom-4 inset-x-4 lg:hidden z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate('debt-calendar')}
          className="h-12 px-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-bold shadow-lg flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[19px] text-primary">calendar_month</span>
          <span>Taqvim</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('add-debt')}
          className="flex-1 h-12 rounded-xl bg-primary text-on-primary font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">add_card</span>
          <span>Yangi Nasiya Qo‘shish</span>
        </button>
      </div>
    </AppShell>
  );
};
