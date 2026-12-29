import { getTashkentTodayIso } from '../utils/expenseMeta';
import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { getReadableErrorMessage } from '../services/apiClient';
import { staffApi } from '../services/staffApi';
import { StaffAuditCategory, StaffAuditEvent } from '../types';
import { mapActivityLogsToAuditEvents } from '../utils/staffHelpers';

type DateFilter = 'all' | 'today' | 'yesterday' | '7d';
type ActionTypeFilter = 'all' | 'pos' | 'warehouse' | 'order' | 'settings';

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
    label: 'Buyurtma',
    icon: 'receipt_long',
    dot: 'bg-tertiary-container',
    badgeCls: 'bg-tertiary-fixed text-on-tertiary-fixed',
  },
  debt_payment: {
    label: 'To‘lov',
    icon: 'account_balance_wallet',
    dot: 'bg-secondary-fixed-dim',
    badgeCls: 'bg-tertiary-fixed text-on-tertiary-fixed',
  },
  expense: {
    label: 'Moliya',
    icon: 'payments',
    dot: 'bg-error',
    badgeCls: 'bg-error-container text-on-error-container',
  },
  inventory: {
    label: 'Ombor',
    icon: 'inventory_2',
    dot: 'bg-outline',
    badgeCls: 'bg-surface-container text-on-surface-variant dark:bg-slate-800 dark:text-slate-300',
  },
  shift: {
    label: 'Sozlamalar',
    icon: 'tune',
    dot: 'bg-primary',
    badgeCls: 'bg-surface-container-high text-on-surface-variant dark:bg-slate-800 dark:text-slate-300',
  },
};

function computeDateRange(filter: DateFilter): { from_date?: string; to_date?: string } {
  if (filter === 'all') return {};
  const now = new Date();
  const fmt = (d: Date) => getTashkentTodayIso(d);
  if (filter === 'today') {
    const s = fmt(now);
    return { from_date: s, to_date: s };
  }
  if (filter === 'yesterday') {
    const y = new Date(now.getTime() - 86400000);
    const s = fmt(y);
    return { from_date: s, to_date: s };
  }
  const weekAgo = new Date(now.getTime() - 7 * 86400000);
  return { from_date: fmt(weekAgo), to_date: fmt(now) };
}

export const StaffAuditScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    selectedStaffId,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeStaff = useMemo(
    () => (store ? staffMembers.filter((m) => m.storeId === store.id) : []),
    [staffMembers, store?.id]
  );

  const [activeStaffId, setActiveStaffId] = useState<string>(
    selectedStaffId && storeStaff.some((m) => m.id === selectedStaffId)
      ? selectedStaffId
      : storeStaff[0]?.id || 'all'
  );
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [actionType, setActionType] = useState<ActionTypeFilter>('all');
  const [events, setEvents] = useState<StaffAuditEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (activeStaffId === 'all' && selectedStaffId && storeStaff.some((m) => m.id === selectedStaffId)) {
      setActiveStaffId(selectedStaffId);
    }
  }, [selectedStaffId, storeStaff]);

  useEffect(() => {
    if (!store) return;
    const targets =
      activeStaffId === 'all'
        ? storeStaff
        : storeStaff.filter((m) => m.id === activeStaffId);

    if (targets.length === 0) {
      setEvents([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const { from_date, to_date } = computeDateRange(dateFilter);

    Promise.allSettled(
      targets.map(async (st) => {
        const res = await staffApi.getActivityLogs(store.id, Number(st.id), {
          action_type: actionType,
          from_date,
          to_date,
          page: 1,
          limit: 50,
        });
        return mapActivityLogsToAuditEvents(res, store.id, st.id).map((ev) => ({
          ...ev,
          metaPrimaryLabel: activeStaffId === 'all' ? 'Xodim' : undefined,
          metaPrimaryValue: activeStaffId === 'all' ? st.fullName : undefined,
        }));
      })
    )
      .then((results) => {
        if (cancelled) return;
        const merged: StaffAuditEvent[] = [];
        let firstErr: unknown = null;
        for (const r of results) {
          if (r.status === 'fulfilled') merged.push(...r.value);
          else if (!firstErr) firstErr = r.reason;
        }
        setEvents(merged);
        if (merged.length === 0 && firstErr) {
          setError(getReadableErrorMessage(firstErr, 'Faoliyat jurnalini yuklab bo‘lmadi'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [store?.id, storeStaff, activeStaffId, actionType, dateFilter]);

  const activeMember = storeStaff.find((m) => m.id === activeStaffId) || storeStaff[0];

  const groupedByDay = useMemo(() => {
    const groups: { day: string; items: StaffAuditEvent[] }[] = [];
    events.forEach((ev) => {
      const existing = groups.find((g) => g.day === ev.dayGroupLabel);
      if (existing) existing.items.push(ev);
      else groups.push({ day: ev.dayGroupLabel, items: [ev] });
    });
    return groups;
  }, [events]);

  const handleExportCsv = () => {
    const rows = [
      ['ID', 'Kod', 'Sarlavha', 'Harakat', 'Vaqt', 'Sana', 'Summa', 'IP'].join(','),
      ...events.map((e) =>
        [
          e.id,
          e.referenceCode,
          `"${e.title}"`,
          `"${e.description}"`,
          e.timeLabel,
          `"${e.dayGroupLabel}"`,
          `"${e.amountLabel || '-'}"`,
          `"${e.deviceLabel || '-'}"`,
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
    ? (activeMember.fullName || 'X')
        .split(' ')
        .filter(Boolean)
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'OK';

  if (!store) {
    return (
      <AppShell mode="stack" title="Xodim Faoliyati Auditi">
        <ListRowSkeleton rows={3} />
      </AppShell>
    );
  }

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
            onClick={() => setActiveStaffId('all')}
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
              onClick={() => setActiveStaffId(st.id)}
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
              <div className="w-13 h-13 rounded-2xl bg-secondary-container text-primary flex items-center justify-center font-bold text-base shrink-0">
                {activeStaffId === 'all' ? 'ALL' : initials}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-on-surface dark:text-white truncate">
                  {activeStaffId === 'all'
                    ? `${store.name} — Umumiy Audit`
                    : activeMember?.fullName || store.name}
                </h2>
                <p className="text-xs text-outline dark:text-slate-400 flex items-center gap-1 mt-0.5">
                  <span className="material-symbols-outlined text-[14px]">storefront</span>
                  <span>
                    {store.name}
                    {activeMember && activeStaffId !== 'all'
                      ? ` · ${activeMember.customTitle || 'Xodim'}`
                      : ''}
                  </span>
                </p>
              </div>
            </div>

            <div className="px-3 py-1.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-center shrink-0">
              <div className="text-base font-bold text-primary tabular-nums leading-tight">
                {events.length}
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
                  Server jurnali
                </span>
              </div>
              <p className="text-xs text-on-surface-variant dark:text-slate-300 mt-0.5 leading-snug">
                O‘zgartirib bo‘lmas audit yozuvlari. Xodim o‘z operatsiyalari va kassa amallarini
                o‘chira yoki tahrirlay olmaydi.
              </p>
            </div>
          </div>
        </section>

        {/* Date & Backend Action Type Filters */}
        <section className="space-y-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { id: 'all', label: 'Barcha sanalar', icon: 'date_range' },
                { id: 'today', label: 'Bugun', icon: 'calendar_today' },
                { id: 'yesterday', label: 'Kecha' },
                { id: '7d', label: 'Oxirgi 7 kun' },
              ] as { id: DateFilter; label: string; icon?: string }[]
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDateFilter(d.id)}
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
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'pos', label: 'POS Savdo' },
                { id: 'warehouse', label: 'Ombor' },
                { id: 'order', label: 'Buyurtmalar' },
                { id: 'settings', label: 'Sozlamalar' },
              ] as { id: ActionTypeFilter; label: string }[]
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActionType(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold shrink-0 cursor-pointer ${
                  actionType === cat.id
                    ? 'bg-on-surface text-surface dark:bg-white dark:text-slate-900'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div className="rounded-2xl bg-error-container/60 dark:bg-red-950/40 border border-error/20 p-4 text-xs font-medium text-on-error-container dark:text-red-200">
            {error}
          </div>
        )}

        {/* Timeline Feed */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Vaqt Ketma-ketligi
            </h3>
            <span className="text-[11px] text-outline">Vaqt mintaqasi: UTC+5 (Toshkent)</span>
          </div>

          {loading ? (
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
                                : ev.category === 'nasiya'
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

                            <p className="text-xs font-mono text-on-surface-variant dark:text-slate-400">
                              {ev.description}
                            </p>

                            {(ev.amountLabel || ev.deviceLabel || ev.metaPrimaryValue) && (
                              <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/70 space-y-1.5 text-xs">
                                {ev.amountLabel && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-outline">Jami summa:</span>
                                    <span className="font-bold text-primary tabular-nums">
                                      {ev.amountLabel}
                                    </span>
                                  </div>
                                )}
                                {ev.metaPrimaryValue && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-outline">{ev.metaPrimaryLabel}:</span>
                                    <span className="font-semibold text-on-surface dark:text-white">
                                      {ev.metaPrimaryValue}
                                    </span>
                                  </div>
                                )}
                                {ev.deviceLabel && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-outline">Manzil:</span>
                                    <span className="font-mono text-on-surface dark:text-white">
                                      {ev.deviceLabel}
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
                Barcha yozuvlar server audit logidan olingan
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
