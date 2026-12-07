import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { StaffAuditCategory } from '../types';

type DateFilter = 'all' | 'today' | 'yesterday' | '7d';

const CATEGORY_META: Record<
  StaffAuditCategory,
  { label: string; icon: string; dot: string; badgeCls: string }
> = {
  pos: {
    label: 'POS Savdo',
    icon: 'shopping_cart_checkout',
    dot: 'bg-primary',
    badgeCls: 'bg-secondary-container text-on-secondary-container',
  },
  nasiya: {
    label: 'Nasiya',
    icon: 'post_add',
    dot: 'bg-tertiary-container',
    badgeCls: 'bg-tertiary-fixed text-on-tertiary-fixed',
  },
  debt_payment: {
    label: 'Qarz to‘lovi',
    icon: 'account_balance_wallet',
    dot: 'bg-secondary-fixed-dim',
    badgeCls: 'bg-tertiary-fixed text-on-tertiary-fixed',
  },
  expense: {
    label: 'Xarajat',
    icon: 'payments',
    dot: 'bg-error',
    badgeCls: 'bg-error-container text-on-error-container',
  },
  inventory: {
    label: 'Inventar',
    icon: 'qr_code_scanner',
    dot: 'bg-outline',
    badgeCls: 'bg-surface-container text-on-surface-variant dark:bg-slate-800 dark:text-slate-300',
  },
  shift: {
    label: 'Smena',
    icon: 'lock_open',
    dot: 'bg-primary',
    badgeCls: 'bg-surface-container-high text-on-surface-variant dark:bg-slate-800 dark:text-slate-300',
  },
};

export const StaffAuditScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    selectedStaffId,
    staffAuditEvents,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeStaff = useMemo(
    () => staffMembers.filter((m) => m.storeId === store.id),
    [staffMembers, store.id]
  );

  const [activeStaffId, setActiveStaffId] = useState<string>(
    selectedStaffId && storeStaff.some((m) => m.id === selectedStaffId)
      ? selectedStaffId
      : storeStaff[0]?.id || 'all'
  );
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | StaffAuditCategory>('all');
  const [refreshing, setRefreshing] = useState(false);

  const activeMember = storeStaff.find((m) => m.id === activeStaffId) || storeStaff[0];

  const triggerFilterRefresh = (fn: () => void) => {
    setRefreshing(true);
    fn();
    window.setTimeout(() => setRefreshing(false), 160);
  };

  const baseStaffEvents = useMemo(
    () =>
      staffAuditEvents.filter(
        (ev) =>
          ev.storeId === store.id &&
          (activeStaffId === 'all' || ev.staffId === activeStaffId)
      ),
    [staffAuditEvents, store.id, activeStaffId]
  );

  const filteredEvents = useMemo(
    () =>
      baseStaffEvents.filter((ev) => {
        if (dateFilter !== 'all' && ev.datePeriod !== dateFilter) return false;
        if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
        return true;
      }),
    [baseStaffEvents, dateFilter, categoryFilter]
  );

  const groupedByDay = useMemo(() => {
    const groups: { day: string; items: typeof filteredEvents }[] = [];
    filteredEvents.forEach((ev) => {
      const existing = groups.find((g) => g.day === ev.dayGroupLabel);
      if (existing) existing.items.push(ev);
      else groups.push({ day: ev.dayGroupLabel, items: [ev] });
    });
    return groups;
  }, [filteredEvents]);

  const handleExportCsv = () => {
    const rows = [
      ['ID', 'Kod', 'Sarlavha', 'Tavsif', 'Vaqt', 'Sana', 'Summa'].join(','),
      ...filteredEvents.map((e) =>
        [
          e.id,
          e.referenceCode,
          `"${e.title}"`,
          `"${e.description}"`,
          e.timeLabel,
          `"${e.dayGroupLabel}"`,
          `"${e.amountLabel || e.diffLabel || '-'}"`,
        ].join(',')
      ),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xodim-auditi-${activeMember?.fullName.replace(/\s+/g, '-') || 'filial'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Audit hisoboti .CSV formatda yuklandi', 'download');
  };

  const initials = activeMember
    ? activeMember.fullName
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
    : 'OK';

  return (
    <AppShell
      mode="stack"
      title="Xodim Faoliyati Auditi"
      rightAction={
        <button
          type="button"
          onClick={handleExportCsv}
          className="px-3 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">download</span>
          <span className="hidden sm:inline">.CSV</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-12 max-w-4xl mx-auto">
        {/* Staff Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => triggerFilterRefresh(() => setActiveStaffId('all'))}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
              activeStaffId === 'all'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant border border-surface-container dark:border-slate-800'
            }`}
          >
            Barcha xodimlar
          </button>
          {storeStaff.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => triggerFilterRefresh(() => setActiveStaffId(st.id))}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                activeStaffId === st.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
              }`}
            >
              {st.fullName}
            </button>
          ))}
        </div>

        {/* Profile & Immutability Banner */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative shrink-0">
                <div className="w-13 h-13 rounded-2xl bg-secondary-container text-primary flex items-center justify-center font-bold text-base">
                  {activeStaffId === 'all' ? 'ALL' : initials}
                </div>
                <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center ring-2 ring-surface-container-lowest dark:ring-slate-900">
                  <span className="material-symbols-outlined material-symbols-filled text-[12px]">
                    verified
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-on-surface dark:text-white truncate">
                  {activeStaffId === 'all'
                    ? `${store.name} — Umumiy Audit`
                    : activeMember?.fullName}
                </h2>
                <p className="text-xs text-outline dark:text-slate-400 flex items-center gap-1 mt-0.5">
                  <span className="material-symbols-outlined text-[14px]">point_of_sale</span>
                  <span>{store.name} · Terminal #POS-04</span>
                </p>
              </div>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-center shrink-0">
              <div className="text-base font-bold text-primary tabular-nums leading-tight">
                {baseStaffEvents.length}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-outline">
                Operatsiya
              </div>
            </div>
          </div>

          <div className="bg-surface-container-low dark:bg-slate-800/70 rounded-xl p-3 flex items-start gap-2.5">
            <span className="material-symbols-outlined material-symbols-filled text-primary text-[19px] shrink-0 mt-0.5">
              gavel
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  Read-Only Audit Himoyasi
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-secondary">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  Bloklangan
                </span>
              </div>
              <p className="text-xs text-on-surface-variant dark:text-slate-300 mt-0.5 leading-snug">
                O‘zgartirib bo‘lmas audit yozuvlari. Xodim o‘z operatsiyalari va kassa amallarini
                o‘chira yoki tahrirlay olmaydi.
              </p>
            </div>
          </div>
        </section>

        {/* Date & Category Filters */}
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'all', label: 'Barcha sanalar', icon: 'date_range' },
                { id: 'today', label: 'Bugun (28 Fevral)', icon: 'calendar_today' },
                { id: 'yesterday', label: 'Kecha' },
                { id: '7d', label: 'Oxirgi 7 kun' },
              ] as { id: DateFilter; label: string; icon?: string }[]
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => triggerFilterRefresh(() => setDateFilter(d.id))}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  dateFilter === d.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                {d.icon && <span className="material-symbols-outlined text-[15px]">{d.icon}</span>}
                <span>{d.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => triggerFilterRefresh(() => setCategoryFilter('all'))}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-on-surface text-surface dark:bg-white dark:text-slate-900'
                  : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
              }`}
            >
              Barchasi ({baseStaffEvents.length})
            </button>
            {(Object.keys(CATEGORY_META) as StaffAuditCategory[]).map((cat) => {
              const cnt = baseStaffEvents.filter((e) => e.category === cat).length;
              if (cnt === 0) return null;
              const meta = CATEGORY_META[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => triggerFilterRefresh(() => setCategoryFilter(cat))}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 flex items-center gap-1.5 cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-on-surface text-surface dark:bg-white dark:text-slate-900'
                      : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${meta.dot}`} />
                  <span>
                    {meta.label} ({cnt})
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Timeline Feed */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Vaqt Ketma-ketligi
            </h3>
            <span className="text-[11px] text-outline">Vaqt mintaqasi: UTC+5 (Toshkent)</span>
          </div>

          {refreshing ? (
            <ListRowSkeleton rows={3} />
          ) : groupedByDay.length === 0 ? (
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center border border-surface-container/60 dark:border-slate-800">
              <span className="material-symbols-outlined text-[32px] text-outline">
                history_toggle_off
              </span>
              <p className="text-sm font-semibold mt-2">Tanlangan filtr bo‘yicha yozuv topilmadi</p>
            </div>
          ) : (
            <div className="relative space-y-5">
              {groupedByDay.map((group) => (
                <div key={group.day} className="space-y-3">
                  <div className="flex items-center justify-center">
                    <span className="px-3 py-1 rounded-full bg-surface-container dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-[11px] font-semibold">
                      {group.day}
                    </span>
                  </div>

                  <div className="relative space-y-3">
                    <div className="absolute left-[19px] top-4 bottom-4 w-px bg-surface-container-highest dark:bg-slate-800" />
                    {group.items.map((ev) => {
                      const meta = CATEGORY_META[ev.category];
                      return (
                        <div key={ev.id} className="relative z-10 flex items-start gap-3">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ring-4 ring-background dark:ring-slate-950 ${
                              ev.category === 'pos'
                                ? 'bg-primary text-on-primary'
                                : ev.category === 'debt_payment' || ev.category === 'nasiya'
                                ? 'bg-tertiary-container text-on-tertiary-container'
                                : 'bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-white'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[19px]">{meta.icon}</span>
                          </div>

                          <div className="flex-1 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeCls}`}
                                  >
                                    {ev.badgeLabel}
                                  </span>
                                  <span className="text-[11px] text-outline font-mono">
                                    {ev.referenceCode}
                                  </span>
                                </div>
                                <h4 className="text-sm font-bold text-on-surface dark:text-white mt-1">
                                  {ev.title}
                                </h4>
                              </div>
                              <span className="text-xs font-medium text-outline tabular-nums shrink-0">
                                {ev.timeLabel}
                              </span>
                            </div>

                            <p className="text-xs text-on-surface-variant dark:text-slate-400">
                              {ev.description}
                            </p>

                            {/* Structured Details Box */}
                            {(ev.amountLabel ||
                              ev.beforeValue ||
                              ev.metaPrimaryValue ||
                              ev.paymentMethodLabel) && (
                              <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/70 space-y-1.5 text-xs">
                                {ev.amountLabel && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-outline">Jami summa:</span>
                                    <span className="font-bold text-primary tabular-nums">
                                      {ev.amountLabel}
                                    </span>
                                  </div>
                                )}
                                {ev.paymentMethodLabel && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-outline">To‘lov turi:</span>
                                    <span className="font-semibold text-on-surface dark:text-white">
                                      {ev.paymentMethodLabel}
                                    </span>
                                  </div>
                                )}
                                {ev.beforeValue && ev.afterValue && (
                                  <div className="grid grid-cols-2 gap-2 pt-1 text-center">
                                    <div className="p-2 rounded-lg bg-surface-container dark:bg-slate-800">
                                      <div className="text-[10px] text-outline">Avvalgi</div>
                                      <div className="text-xs font-semibold line-through text-error/80 tabular-nums">
                                        {ev.beforeValue}
                                      </div>
                                    </div>
                                    <div className="p-2 rounded-lg bg-secondary-container/70 text-on-secondary-container">
                                      <div className="text-[10px]">Yangi holat</div>
                                      <div className="text-xs font-bold text-primary tabular-nums">
                                        {ev.afterValue}
                                      </div>
                                    </div>
                                  </div>
                                )}
                                {ev.metaPrimaryValue && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-outline">{ev.metaPrimaryLabel}</span>
                                    <span className="font-semibold text-on-surface dark:text-white tabular-nums">
                                      {ev.metaPrimaryValue}
                                    </span>
                                  </div>
                                )}
                                {ev.diffLabel && !ev.beforeValue && (
                                  <div className="flex items-center justify-between pt-0.5">
                                    <span className="text-outline">Farq / Qoldiq:</span>
                                    <span className="font-bold text-error tabular-nums">
                                      {ev.diffLabel}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Export & Compliance Footer */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-fixed text-on-primary-fixed flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">file_download</span>
            </div>
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-on-surface dark:text-white">
                Audit Hisobotini Yuklab Olish
              </h4>
              <p className="text-xs text-outline dark:text-slate-400">
                Barcha ma’lumotlar soliq va ichki nazorat standartiga mos
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 h-10 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container text-xs font-bold text-primary flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[17px]">table_view</span>
              <span>.CSV Eksport</span>
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
};
