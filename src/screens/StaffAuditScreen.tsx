import React, { useMemo, useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { ExportButtons } from '../components/ExportButtons';
import { Pager } from '../components/Pager';
import { ActivityDate, useStaffActivity } from '../hooks/useStaffActivity';
import { StaffActivityQuery } from '../services/staffApi';
import { StaffAuditCategory } from '../types';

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

export const StaffAuditScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    selectedStaffId,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId);
  const storeStaff = useMemo(
    () => (store ? staffMembers.filter((m) => m.storeId === store.id) : []),
    [staffMembers, store?.id]
  );

  // Do‘kon almashsa avvalgi do‘konning xodimi tanlangan bo‘lib qolmaydi.
  const [pickedStaffId, setActiveStaffId] = useState<string>(selectedStaffId || 'all');
  const activeMember = storeStaff.find((m) => m.id === pickedStaffId);
  const activeStaffId = activeMember?.id ?? 'all';
  const [dateFilter, setDateFilter] = useState<ActivityDate>('all');
  const [actionType, setActionType] = useState<StaffActivityQuery['action_type']>('all');
  const journal = useStaffActivity(store?.id, activeMember?.id ?? null, actionType, dateFilter);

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
                {journal.loaded ? journal.total : '—'}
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
              ] as { id: ActivityDate; label: string; icon?: string }[]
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
              ] as { id: StaffActivityQuery['action_type']; label: string }[]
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

        <ExportButtons {...journal.exportProps} />

        {journal.error && <ErrorRetryBanner message={journal.error} onRetry={journal.reload} />}

        {/* Timeline Feed */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Vaqt Ketma-ketligi
            </h3>
            <span className="text-[11px] text-outline">Vaqt mintaqasi: UTC+5 (Toshkent)</span>
          </div>

          {journal.error ? null : !journal.loaded ? (
            <ListRowSkeleton rows={3} />
          ) : journal.days.length === 0 ? (
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center border border-surface-container/60 dark:border-slate-800">
              <span className="material-symbols-outlined text-[32px] text-outline">
                history_toggle_off
              </span>
              <p className="text-sm font-semibold mt-2">Tanlangan filtr bo‘yicha yozuv topilmadi</p>
            </div>
          ) : (
            <div className="relative space-y-5">
              {journal.days.map((group) => (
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
          <Pager info={journal.pageInfo} onPage={journal.setPage} disabled={journal.isLoading} />
        </section>
      </div>
    </AppShell>
  );
};
