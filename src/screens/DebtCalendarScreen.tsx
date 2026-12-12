import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { DebtCalendarResponseDto, debtsApi } from '../services/debtsApi';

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

function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export const DebtCalendarScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, showToast } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [monthKey, setMonthKey] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<number>(() => new Date().getDate());
  const [viewMode, setViewMode] = useState<'month' | 'list'>('month');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [calendarData, setCalendarData] = useState<DebtCalendarResponseDto | null>(null);

  const fetchCalendar = useCallback(async () => {
    if (!store?.id || !monthKey) return;
    setLoading(true);
    setError(null);
    try {
      const res = await debtsApi.getCalendar(store.id, monthKey);
      setCalendarData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'To‘lov taqvimini yuklab bo‘lmadi');
    } finally {
      setLoading(false);
    }
  }, [store?.id, monthKey]);

  useEffect(() => {
    void fetchCalendar();
  }, [fetchCalendar]);

  const { year, monthIndex, monthLabel, daysInMonth, startOffset } = useMemo(() => {
    const [yStr, mStr] = monthKey.split('-');
    const y = Number(yStr) || new Date().getFullYear();
    const mIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
    const firstDay = new Date(y, mIdx, 1);
    const jsDay = firstDay.getDay(); // 0=Sun..6=Sat
    const monStartOffset = (jsDay + 6) % 7; // Mon=0..Sun=6
    const totalDays = new Date(y, mIdx + 1, 0).getDate();
    return {
      year: y,
      monthIndex: mIdx,
      monthLabel: `${UZ_MONTHS[mIdx]} ${y}`,
      daysInMonth: totalDays,
      startOffset: monStartOffset,
    };
  }, [monthKey]);

  useEffect(() => {
    if (selectedDay > daysInMonth) {
      setSelectedDay(1);
    }
  }, [daysInMonth, selectedDay]);

  const daysList = calendarData?.days || [];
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
  const selectedIso = `${monthKey}-${String(selectedDay).padStart(2, '0')}`;
  const selectedDayInfo = daysByNumber.get(selectedDay) || null;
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
        `SUMMARY:Nasiya tushumi: ${formatSum(d.expected_amount)} ${calendarData?.currency || 'UZS'}`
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
              onClick={() => setMonthKey((prev) => shiftMonthKey(prev, -1))}
              className="w-9 h-9 rounded-xl bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
            <input
              type="month"
              aria-label="Oy tanlash"
              value={monthKey}
              onChange={(e) => {
                if (e.target.value) setMonthKey(e.target.value);
              }}
              className="h-9 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold"
            />
            <button
              type="button"
              aria-label="Keyingi oy"
              onClick={() => setMonthKey((prev) => shiftMonthKey(prev, 1))}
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

        {loading ? (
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

              {selectedDayInfo &&
              (selectedDayInfo.expected_amount > 0 || selectedDayInfo.debts_count > 0) ? (
                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30">
                    <span className="text-outline block">Kutilayotgan summa</span>
                    <strong className="text-sm text-primary tabular-nums mt-0.5 block">
                      {formatSum(selectedDayInfo.expected_amount)} {calendarData?.currency || 'so‘m'}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
                    <span className="text-outline block">Qarzdorlar</span>
                    <strong className="text-sm tabular-nums mt-0.5 block">
                      {selectedDayInfo.debtors_count} ta mijoz
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
                    <span className="text-outline block">Qarz hujjatlari</span>
                    <strong className="text-sm tabular-nums mt-0.5 block">
                      {selectedDayInfo.debts_count} ta hujjat
                    </strong>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-surface-container-low dark:bg-slate-800/60 text-center text-xs text-outline">
                  Ushbu sana uchun belgilangan nasiya to‘lovi yo‘q
                </div>
              )}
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
                      onClick={() => navigate('nasiya')}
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
