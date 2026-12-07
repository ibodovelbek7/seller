import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getDebtorDocuments } from '../store/nasiyaPosStore';

type ViewMode = 'month' | 'week' | 'list';

interface CalendarEventItem {
  id: string;
  debtorId: string;
  docId: string;
  docNumber: string;
  customerName: string;
  customerPhone: string;
  remaining: number;
  status: 'overdue' | 'due_today' | 'active' | 'closed';
  isoDate: string;
  dayNum: number;
  monthKey: '2025-02' | '2025-03';
  dateLabel: string;
}

export const DebtCalendarScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    nasiyaRecords,
    navigate,
    sendDebtReminder,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [monthKey, setMonthKey] = useState<'2025-02' | '2025-03'>('2025-02');
  const [selectedDay, setSelectedDay] = useState<number>(28);
  const [loadingView, setLoadingView] = useState(false);

  const switchView = (next: ViewMode) => {
    if (next === viewMode) return;
    setViewMode(next);
    setLoadingView(true);
    window.setTimeout(() => setLoadingView(false), 160);
  };

  const events = useMemo<CalendarEventItem[]>(() => {
    const list: CalendarEventItem[] = [];
    nasiyaRecords
      .filter((r) => r.storeId === store.id)
      .forEach((rec) => {
        const docs = getDebtorDocuments(rec);
        docs.forEach((doc) => {
          const rem = Math.max(0, doc.totalAmount - doc.paidAmount);
          const iso = doc.dueIsoDate || rec.dueIsoDate || '2025-02-28';
          const parts = iso.split('-');
          const mKey: '2025-02' | '2025-03' =
            parts[1] === '03' ? '2025-03' : '2025-02';
          const dayNum = Number(parts[2]) || 28;
          list.push({
            id: `${rec.id}-${doc.id}`,
            debtorId: rec.id,
            docId: doc.id,
            docNumber: doc.docNumber,
            customerName: rec.customerName,
            customerPhone: rec.customerPhone,
            remaining: rem,
            status: rem === 0 ? 'closed' : doc.status,
            isoDate: iso,
            dayNum,
            monthKey: mKey,
            dateLabel: doc.dueDateLabel,
          });
        });
      });
    return list;
  }, [nasiyaRecords, store.id]);

  const monthEvents = useMemo(
    () => events.filter((e) => e.monthKey === monthKey),
    [events, monthKey]
  );

  const monthExpectedTotal = monthEvents
    .filter((e) => e.status !== 'closed')
    .reduce((acc, e) => acc + e.remaining, 0);
  const monthOverdueTotal = monthEvents
    .filter((e) => e.status === 'overdue')
    .reduce((acc, e) => acc + e.remaining, 0);

  const daysInMonth = monthKey === '2025-02' ? 28 : 31;
  const startOffset = monthKey === '2025-02' ? 5 : 5; // Feb 1 2025 = Sat (index 5 Mon=0), Mar 1 2025 = Sat (index 5)

  const selectedDayEvents = monthEvents.filter((e) => e.dayNum === selectedDay);

  const handleBulkReminder = () => {
    const overdueList = events.filter((e) => e.status === 'overdue' && e.remaining > 0);
    if (overdueList.length === 0) {
      showToast('Kechikkan qarzdorlar mavjud emas', 'check_circle');
      return;
    }
    overdueList.forEach((ev) => {
      sendDebtReminder({
        storeId: store.id,
        debtorId: ev.debtorId,
        docId: ev.docId,
        channel: 'sms',
      });
    });
    showToast(`${overdueList.length} ta kechikkan mijozga SMS eslatma yuborildi`, 'sms');
  };

  return (
    <AppShell
      mode="stack"
      title="Qarz To‘lovlari Taqvimi"
      rightAction={
        <button
          type="button"
          onClick={() => showToast('Taqvim (.ics) fayli yuklab olindi', 'event_available')}
          className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px] text-primary">download</span>
          <span className="hidden sm:inline">.ICS Sinxron</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-14">
        {/* Top Switcher & Month Nav */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex bg-surface-container dark:bg-slate-800 p-1 rounded-xl">
            {(
              [
                { id: 'month', label: 'Oylik' },
                { id: 'week', label: 'Haftalik' },
                { id: 'list', label: 'Ro‘yxat' },
              ] as { id: ViewMode; label: string }[]
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => switchView(v.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  viewMode === v.id
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-outline'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMonthKey('2025-02');
                setSelectedDay(25);
              }}
              className={`h-9 px-3 rounded-xl text-xs font-bold cursor-pointer ${
                monthKey === '2025-02'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container dark:bg-slate-800'
              }`}
            >
              Fevral 2025
            </button>
            <button
              type="button"
              onClick={() => {
                setMonthKey('2025-03');
                setSelectedDay(4);
              }}
              className={`h-9 px-3 rounded-xl text-xs font-bold cursor-pointer ${
                monthKey === '2025-03'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container dark:bg-slate-800'
              }`}
            >
              Mart 2025
            </button>
          </div>
        </div>

        {/* Monthly KPIs */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
            <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
              {monthKey === '2025-02' ? 'Fevral' : 'Mart'} kutilayotgan tushum
            </span>
            <div className="text-xl font-extrabold text-primary mt-1 tabular-nums">
              {formatSum(monthExpectedTotal)} so‘m
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/50">
            <span className="text-[11px] font-bold uppercase tracking-wider text-error">
              Muddati o‘tgan qarzlar
            </span>
            <div className="text-xl font-extrabold text-error mt-1 tabular-nums">
              {formatSum(monthOverdueTotal)} so‘m
            </div>
          </div>
        </div>

        {loadingView ? (
          <ListRowSkeleton rows={4} />
        ) : viewMode === 'month' ? (
          <>
            {/* Interactive Calendar Matrix */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
              <div className="grid grid-cols-7 text-center text-[11px] font-bold text-outline">
                {['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {Array.from({ length: startOffset }).map((_, idx) => (
                  <div key={`empty-${idx}`} className="h-12" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const dayEvs = monthEvents.filter((e) => e.dayNum === day);
                  const hasOverdue = dayEvs.some((e) => e.status === 'overdue');
                  const hasToday = dayEvs.some((e) => e.status === 'due_today');
                  const hasActive = dayEvs.some((e) => e.status === 'active');
                  const hasClosed = dayEvs.some((e) => e.status === 'closed');
                  const isSelected = selectedDay === day;

                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`h-12 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-primary text-on-primary shadow-sm'
                          : 'hover:bg-surface-container-low dark:hover:bg-slate-800 text-on-surface dark:text-slate-200'
                      }`}
                    >
                      <span className="tabular-nums">{day}</span>
                      <div className="flex items-center gap-0.5 h-1.5">
                        {hasOverdue && (
                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white' : 'bg-error'}`} />
                        )}
                        {hasToday && (
                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-amber-200' : 'bg-amber-500'}`} />
                        )}
                        {hasActive && (
                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-emerald-200' : 'bg-primary'}`} />
                        )}
                        {hasClosed && !hasOverdue && !hasActive && (
                          <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white/70' : 'bg-emerald-400'}`} />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-surface-container dark:border-slate-800 text-[11px] text-outline">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-error" /> Muddati o‘tgan
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" /> Bugun
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-primary" /> Kutilmoqda
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> To‘langan
                </span>
              </div>
            </section>

            {/* Selected Day Details */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-outline">
                  {selectedDay}-{monthKey === '2025-02' ? 'Fevral' : 'Mart'} to‘lovlari ({selectedDayEvents.length})
                </h3>
                <button
                  type="button"
                  onClick={handleBulkReminder}
                  className="text-xs font-bold text-primary cursor-pointer"
                >
                  Kechikkanlarga SMS yuborish
                </button>
              </div>

              {selectedDayEvents.length === 0 ? (
                <div className="p-6 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-center text-xs text-outline">
                  Ushbu sana uchun belgilangan nasiya to‘lovi yo‘q
                </div>
              ) : (
                selectedDayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div
                      onClick={() => navigate('debtor-profile', { debtorId: ev.debtorId })}
                      className="cursor-pointer min-w-0"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold">{ev.customerName}</span>
                        <span className="text-[11px] font-mono text-outline">{ev.docNumber}</span>
                      </div>
                      <div className="text-xs text-outline mt-0.5">{ev.customerPhone}</div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-extrabold tabular-nums mr-1 ${
                          ev.status === 'overdue'
                            ? 'text-error'
                            : ev.status === 'closed'
                            ? 'text-emerald-600'
                            : 'text-on-surface dark:text-white'
                        }`}
                      >
                        {formatSum(ev.remaining)} so‘m
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          sendDebtReminder({
                            storeId: store.id,
                            debtorId: ev.debtorId,
                            docId: ev.docId,
                            channel: 'sms',
                          })
                        }
                        className="w-9 h-9 rounded-xl bg-surface-container dark:bg-slate-800 text-primary flex items-center justify-center cursor-pointer"
                        title="SMS Eslatma"
                      >
                        <span className="material-symbols-outlined text-[18px]">sms</span>
                      </button>
                      {ev.remaining > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            navigate('repay-debt', {
                              debtorId: ev.debtorId,
                              debtDocId: ev.docId,
                            })
                          }
                          className="h-9 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
                        >
                          To‘lov olish
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </section>
          </>
        ) : (
          /* Week / Full List View */
          <section className="space-y-2.5">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
              >
                <div
                  onClick={() =>
                    navigate('debt-detail', { debtorId: ev.debtorId, debtDocId: ev.docId })
                  }
                  className="cursor-pointer min-w-0"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold">{ev.customerName}</span>
                    <span className="text-[11px] font-mono text-outline">{ev.docNumber}</span>
                  </div>
                  <div className="text-xs text-outline mt-0.5">
                    Muddat: {ev.dateLabel} · {ev.customerPhone}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-sm font-extrabold tabular-nums ${
                      ev.status === 'overdue' ? 'text-error' : 'text-on-surface dark:text-white'
                    }`}
                  >
                    {formatSum(ev.remaining)} so‘m
                  </span>
                  {ev.remaining > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        navigate('repay-debt', { debtorId: ev.debtorId, debtDocId: ev.docId })
                      }
                      className="h-9 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
                    >
                      To‘lov
                    </button>
                  )}
                </div>
              </div>
            ))}
          </section>
        )}
      </div>
    </AppShell>
  );
};
