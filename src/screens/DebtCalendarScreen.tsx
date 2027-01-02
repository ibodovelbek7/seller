import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { getTashkentTodayIso, shiftMonthKey } from '../utils/expenseMeta';
import { selectCalendarMonth } from '../utils/debtCalendarDates';
import { DebtCalendarDayResponseDto, DebtCalendarResponseDto, debtsApi } from '../services/debtsApi';
import { mapDebtDocumentStatusLabelUz } from '../utils/posDebtsHelpers';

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

const CalendarDayDetails: React.FC<{ storeId: number | string; date: string }> = ({ storeId, date }) => {
  const { navigate } = useApp();
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DebtCalendarDayResponseDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null);
    setError(null);
    debtsApi.getCalendarDay(storeId, date, page).then(result => {
      if (active) setData(result);
    }).catch(err => {
      if (active) setError(err instanceof Error ? err.message : 'Qarzlarni yuklab bo‘lmadi');
    });
    return () => { active = false; };
  }, [storeId, date, page, retry]);
  if (error) return <div className="text-sm text-error">{error} <button className="text-primary font-bold" onClick={() => setRetry(n => n + 1)}>Qayta urinish</button></div>;
  if (!data) return <ListRowSkeleton />;
  return <div className="space-y-3">
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
      {[["Jami qarz", data.summary.expected_amount], ["To‘langan", data.summary.paid_amount], ["Qoldiq", data.summary.remaining_amount]].map(([label, amount]) => (
        <div key={label} className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800"><span className="text-outline block">{label}</span><strong className="text-sm tabular-nums">{formatSum(Number(amount))} so‘m</strong></div>
      ))}
    </div>
    <div className="text-xs text-outline">{data.summary.debtors_count} ta qarzdor · {data.summary.debts_count} ta qarz{data.summary.returned_amount ? ` · ${formatSum(data.summary.returned_amount)} so‘mlik mahsulot qaytarilgan` : ''}</div>
    {data.items.length === 0 && <div className="p-4 text-center text-xs text-outline">Ushbu sana uchun belgilangan nasiya to‘lovi yo‘q</div>}
    {data.items.map(item => <button key={item.debt_id} type="button" onClick={() => navigate('debt-detail', { storeId: String(storeId), debtDocId: String(item.debt_id), debtorId: item.debtor.id == null ? null : String(item.debtor.id) })} className="w-full text-left p-3 rounded-xl border border-surface-container dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 hover:bg-surface-container-low dark:hover:bg-slate-800 cursor-pointer">
      <div><div className="font-bold text-sm">{item.debtor.full_name || 'Mijoz'}</div><div className="text-xs text-outline">{item.debtor.phone || '—'} · #{item.debt_id}</div></div>
      <div className="text-xs"><div>Qarz: {formatSum(item.original_amount)} so‘m</div><div>To‘langan: {formatSum(item.paid_amount)} so‘m</div>{item.returned_amount ? <div>Qaytarilgan: {formatSum(item.returned_amount)} so‘m</div> : null}</div>
      <div className="text-right"><div className="font-bold text-sm">{formatSum(item.remaining_amount)} so‘m</div><div className={`text-xs ${item.status === 'overdue' ? 'text-error' : 'text-primary'}`}>{mapDebtDocumentStatusLabelUz(item.status, item.closed_reason)}</div></div>
    </button>)}
    {data.pagination.total_pages > 1 && <div className="flex items-center justify-between text-xs"><button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="text-primary disabled:opacity-40">Oldingi</button><span>{page} / {data.pagination.total_pages}</span><button disabled={!data.pagination.has_next} onClick={() => setPage(p => p + 1)} className="text-primary disabled:opacity-40">Keyingi</button></div>}
  </div>;
};

export const DebtCalendarScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, showToast } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [selectedIso, setSelectedIso] = useState(getTashkentTodayIso);
  const monthKey = selectedIso.slice(0, 7);
  const selectedDay = Number(selectedIso.slice(8));
  const setSelectedDay = (day: number) => setSelectedIso(`${monthKey}-${String(day).padStart(2, '0')}`);
  const changeMonth = (delta: number) => setSelectedIso(date => selectCalendarMonth(date, shiftMonthKey(date.slice(0, 7), delta)));
  const [viewMode, setViewMode] = useState<'month' | 'list'>('month');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [calendarData, setCalendarData] = useState<DebtCalendarResponseDto | null>(null);

  const requestVersion = useRef(0);
  const [loadedKey, setLoadedKey] = useState('');
  const calendarKey = `${store?.id}-${monthKey}`;
  const fetchCalendar = useCallback(async () => {
    if (!store?.id || !monthKey) return;
    const version = ++requestVersion.current;
    setLoading(true);
    setError(null);
    try {
      const res = await debtsApi.getCalendar(store.id, monthKey);
      if (version === requestVersion.current) {
        setCalendarData(res);
        setLoadedKey(calendarKey);
      }
    } catch (err) {
      if (version === requestVersion.current) setError(err instanceof Error ? err.message : 'To‘lov taqvimini yuklab bo‘lmadi');
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [store?.id, monthKey, calendarKey]);

  useEffect(() => {
    void fetchCalendar();
    return () => { requestVersion.current++; };
  }, [fetchCalendar]);

  const { year, monthIndex, monthLabel, daysInMonth, startOffset } = useMemo(() => {
    const [yStr, mStr] = monthKey.split('-');
    const y = Number(yStr);
    const mIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
    const firstDay = new Date(Date.UTC(y, mIdx, 1));
    const jsDay = firstDay.getUTCDay(); // 0=Sun..6=Sat
    const monStartOffset = (jsDay + 6) % 7; // Mon=0..Sun=6
    const totalDays = new Date(Date.UTC(y, mIdx + 1, 0)).getUTCDate();
    return {
      year: y,
      monthIndex: mIdx,
      monthLabel: `${UZ_MONTHS[mIdx]} ${y}`,
      daysInMonth: totalDays,
      startOffset: monStartOffset,
    };
  }, [monthKey]);

  const daysList = (loadedKey === calendarKey ? calendarData?.days : undefined) || [];
  const daysByNumber = useMemo(() => {
    const map = new Map<
      number,
      { date: string; expected_amount: number; debtors_count: number; debts_count: number }
    >();
    daysList.forEach((d) => {
      const dayPart = Number(d.date.split('-')[2]);
      if (Number.isFinite(dayPart) && dayPart >= 1) {
        map.set(dayPart, d);
      }
    });
    return map;
  }, [daysList]);

  const monthExpectedTotal = daysList.reduce(
    (acc, d) => acc + Number(d.expected_amount || 0),
    0
  );
  const totalScheduledDebts = daysList.reduce(
    (acc, d) => acc + Number(d.debts_count || 0),
    0
  );
  const activeDaysSorted = useMemo(
    () =>
      [...daysList]
        .filter((d) => d.expected_amount > 0 || d.debts_count > 0)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [daysList]
  );

  const handleDownloadIcs = () => {
    if (activeDaysSorted.length === 0) {
      showToast('Tanlangan oyda eksport qilinadigan to‘lov sanasi yo‘q', 'info');
      return;
    }
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//OlibKel Seller//Debt Calendar//UZ',
    ];
    activeDaysSorted.forEach((d) => {
      const compactDate = d.date.replace(/-/g, '');
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:debt-${store.id}-${compactDate}@olibkel.app`);
      lines.push(`DTSTART;VALUE=DATE:${compactDate}`);
      lines.push(
        `SUMMARY:Nasiya tushumi: ${formatSum(d.expected_amount)} so‘m`
      );
      lines.push(
        `DESCRIPTION:${d.debtors_count} ta qarzdor, ${d.debts_count} ta qarz hujjati (${store.name})`
      );
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `debt-calendar-${store.id}-${monthKey}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Taqvim (.ics) fayli yuklab olindi', 'event_available');
  };

  return (
    <AppShell
      mode="stack"
      title="Qarz To‘lovlari Taqvimi"
      rightAction={
        <button
          type="button"
          onClick={handleDownloadIcs}
          className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px] text-primary">download</span>
          <span className="hidden sm:inline">.ICS yuklash</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-14">
        {/* Top Switcher & Dynamic Month Nav */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex bg-surface-container dark:bg-slate-800 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                viewMode === 'month'
                  ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                  : 'text-outline'
              }`}
            >
              Oylik panjara
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                  : 'text-outline'
              }`}
            >
              Ro‘yxat
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Oldingi oy"
              onClick={() => changeMonth(-1)}
              className="w-9 h-9 rounded-xl bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
            <input
              type="month"
              aria-label="Oy tanlash"
              value={monthKey}
              onChange={(e) => {
                const month = e.target.value;
                if (month) setSelectedIso(date => selectCalendarMonth(date, month));
              }}
              className="h-9 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold"
            />
            <button
              type="button"
              aria-label="Keyingi oy"
              onClick={() => changeMonth(1)}
              className="w-9 h-9 rounded-xl bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </button>
          </div>
        </div>

        {/* Monthly KPIs */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
            <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
              {monthLabel} kutilayotgan tushum
            </span>
            <div className="text-xl font-extrabold text-primary mt-1 tabular-nums">
              {formatSum(monthExpectedTotal)} {calendarData?.currency || 'so‘m'}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
            <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
              Rejalashtirilgan qarz hujjatlari
            </span>
            <div className="text-xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
              {totalScheduledDebts} ta hujjat
            </div>
            <div className="text-[11px] text-outline mt-0.5 tabular-nums">
              {activeDaysSorted.length} ta to‘lov kuni ({year})
            </div>
          </div>
        </div>

        {loading || (!error && loadedKey !== calendarKey) ? (
          <ListRowSkeleton rows={4} />
        ) : error ? (
          <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-center space-y-3">
            <p className="text-xs font-semibold text-error">{error}</p>
            <button
              type="button"
              onClick={() => void fetchCalendar()}
              className="h-9 px-4 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
            >
              Qayta yuklash
            </button>
          </div>
        ) : viewMode === 'month' ? (
          <>
            {/* Interactive Dynamic Calendar Matrix */}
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
                  <div key={`empty-${idx}`} className="h-14" />
                ))}
                {Array.from({ length: daysInMonth }).map((_, idx) => {
                  const day = idx + 1;
                  const info = daysByNumber.get(day);
                  const hasExpected = Boolean(info && (info.expected_amount > 0 || info.debts_count > 0));
                  const isSelected = selectedDay === day;

                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`h-14 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-bold cursor-pointer transition-colors px-1 ${
                        isSelected
                          ? 'bg-primary text-on-primary shadow-sm'
                          : hasExpected
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-on-surface dark:text-slate-100 border border-emerald-200/70 dark:border-emerald-900/40'
                          : 'hover:bg-surface-container-low dark:hover:bg-slate-800 text-on-surface dark:text-slate-200'
                      }`}
                    >
                      <span className="tabular-nums">{day}</span>
                      {hasExpected && info ? (
                        <span
                          className={`text-[9px] font-bold tabular-nums truncate max-w-full ${
                            isSelected ? 'text-emerald-100' : 'text-primary'
                          }`}
                        >
                          {info.debts_count} ta
                        </span>
                      ) : (
                        <span className="h-2.5" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Selected Day Breakdown */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-outline">
                  {selectedDay} {UZ_MONTHS[monthIndex]} ({selectedIso})
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('nasiya')}
                  className="text-xs font-bold text-primary cursor-pointer"
                >
                  Qarzdorlar ro‘yxati →
                </button>
              </div>

              {store?.id && selectedDay <= daysInMonth && <CalendarDayDetails key={`${store.id}-${selectedIso}`} storeId={store.id} date={selectedIso} />}
            </section>
          </>
        ) : (
          /* List View */
          <section className="space-y-2.5">
            {activeDaysSorted.length === 0 ? (
              <div className="p-8 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-center text-xs text-outline">
                {monthLabel} oyida rejalashtirilgan to‘lovlar mavjud emas
              </div>
            ) : (
              activeDaysSorted.map((d) => (
                <div
                  key={d.date}
                  className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold">{formatDateShort(d.date)}</div>
                    <div className="text-xs text-outline mt-0.5">
                      {d.debtors_count} ta qarzdor · {d.debts_count} ta hujjat
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-primary tabular-nums">
                      {formatSum(d.expected_amount)} {calendarData?.currency || 'so‘m'}
                    </span>
                    <button
                      type="button"
                      onClick={() => { setSelectedDay(Number(d.date.split('-')[2])); setViewMode('month'); }}
                      className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
                    >
                      Ochish
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}
      </div>
    </AppShell>
  );
};
