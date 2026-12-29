import { getTashkentTodayIso } from '../../utils/expenseMeta';
import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getReadableErrorMessage } from '../../services/apiClient';
import { staffApi } from '../../services/staffApi';
import { StaffAuditEvent, StaffMember } from '../../types';
import { mapActivityLogsToAuditEvents } from '../../utils/staffHelpers';

interface StaffAuditPanelProps {
  storeId: string;
  member: StaffMember;
}

type BackendActionFilter = 'all' | 'pos' | 'warehouse' | 'order' | 'settings';
type DateRangeFilter = 'all' | 'today' | 'yesterday' | '7d';

function toIsoDate(d: Date): string {
  return getTashkentTodayIso(d);
}

export const StaffAuditPanel: React.FC<StaffAuditPanelProps> = ({ storeId, member }) => {
  const { showToast } = useApp();

  const [actionFilter, setActionFilter] = useState<BackendActionFilter>('all');
  const [dateFilter, setDateFilter] = useState<DateRangeFilter>('all');
  const [events, setEvents] = useState<StaffAuditEvent[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const staffIdNum = Number(member.id);
    if (!Number.isFinite(staffIdNum) || staffIdNum <= 0) {
      setEvents([]);
      setTotalCount(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const now = new Date();
    let fromDate: string | undefined;
    let toDate: string | undefined;
    if (dateFilter === 'today') {
      fromDate = toIsoDate(now);
      toDate = toIsoDate(now);
    } else if (dateFilter === 'yesterday') {
      const y = new Date(now.getTime() - 86400000);
      fromDate = toIsoDate(y);
      toDate = toIsoDate(y);
    } else if (dateFilter === '7d') {
      const w = new Date(now.getTime() - 6 * 86400000);
      fromDate = toIsoDate(w);
      toDate = toIsoDate(now);
    }

    staffApi
      .getActivityLogs(storeId, staffIdNum, {
        action_type: actionFilter,
        from_date: fromDate,
        to_date: toDate,
        page: 1,
        limit: 50,
      })
      .then((res) => {
        if (cancelled) return;
        const mapped = mapActivityLogsToAuditEvents(res, storeId, member.id);
        setEvents(mapped);
        setTotalCount(res?.pagination?.total ?? mapped.length);
      })
      .catch((err) => {
        if (cancelled) return;
        setEvents([]);
        setTotalCount(0);
        setError(getReadableErrorMessage(err, 'Audit yozuvlarini yuklab bo‘lmadi'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [storeId, member.id, actionFilter, dateFilter]);

  const grouped = useMemo(() => {
    const map = new Map<string, StaffAuditEvent[]>();
    events.forEach((ev) => {
      const list = map.get(ev.dayGroupLabel) || [];
      list.push(ev);
      map.set(ev.dayGroupLabel, list);
    });
    return Array.from(map.entries());
  }, [events]);

  const handleExportCsv = () => {
    if (events.length === 0) {
      showToast('Eksport qilish uchun yozuvlar yo‘q', 'info');
      return;
    }
    const header = ['Sana', 'Vaqt', 'Kod', 'Tur', 'Sarlavha', 'Harakat', 'Summa', 'Manzil'];
    const rows = events.map((ev) => [
      ev.dayGroupLabel,
      ev.timeLabel,
      ev.referenceCode || '',
      ev.badgeLabel,
      ev.title,
      ev.description,
      ev.amountLabel || '',
      ev.deviceLabel || '',
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit_${member.id}_${toIsoDate(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Audit jurnali CSV formatida yuklandi', 'download');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h4 className="text-sm font-bold text-on-surface dark:text-white">
            Faoliyat auditi ({totalCount} ta yozuv)
          </h4>
          <p className="text-xs text-outline dark:text-slate-400 mt-0.5">
            {member.fullName} tomonidan bajarilgan barcha server amallari jurnali.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="h-8 px-3 rounded-lg border border-surface-container dark:border-slate-700 bg-surface-container-low dark:bg-slate-800 hover:border-primary/40 text-xs font-semibold text-on-surface dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px] text-primary">download</span>
          <span>CSV</span>
        </button>
      </div>

      {/* Filters Row */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { key: 'all', label: 'Barchasi' },
              { key: 'pos', label: 'POS Savdo' },
              { key: 'warehouse', label: 'Ombor' },
              { key: 'order', label: 'Buyurtmalar' },
              { key: 'settings', label: 'Sozlamalar' },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setActionFilter(f.key)}
              className={`px-3 h-8 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                actionFilter === f.key
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 hover:bg-surface-container'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { key: 'all', label: 'Barcha sanalar' },
              { key: 'today', label: 'Bugun' },
              { key: 'yesterday', label: 'Kecha' },
              { key: '7d', label: '7 kun' },
            ] as const
          ).map((d) => (
            <button
              key={d.key}
              type="button"
              onClick={() => setDateFilter(d.key)}
              className={`px-3 h-8 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                dateFilter === d.key
                  ? 'bg-on-surface text-surface dark:bg-slate-200 dark:text-slate-900'
                  : 'bg-surface-container-low dark:bg-slate-800 text-outline dark:text-slate-400 hover:text-on-surface'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      {/* Logs Content */}
      {error ? (
        <div className="rounded-xl border border-error/25 bg-error-container/40 dark:bg-red-950/30 p-3.5 text-xs text-on-error-container dark:text-red-200">
          {error}
        </div>
      ) : loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl skeleton-shimmer" />
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="rounded-xl border border-surface-container dark:border-slate-800 p-8 text-center space-y-1.5">
          <span className="material-symbols-outlined text-[28px] text-outline">history_toggle_off</span>
          <div className="text-xs font-bold text-on-surface dark:text-white">
            Audit yozuvlari topilmadi
          </div>
          <p className="text-xs text-outline dark:text-slate-400">
            Tanlangan filtr bo‘yicha ushbu xodim faoliyati qayd etilmagan.
          </p>
        </div>
      ) : (
        <div className="space-y-4 max-h-[460px] overflow-y-auto pr-1">
          {grouped.map(([dayLabel, dayEvents]) => (
            <div key={dayLabel} className="space-y-2">
              <div className="text-[11px] font-bold text-outline dark:text-slate-400">
                {dayLabel}
              </div>
              <div className="divide-y divide-surface-container dark:divide-slate-800 border border-surface-container dark:border-slate-800 rounded-xl overflow-hidden">
                {dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3 bg-surface-container-lowest dark:bg-slate-900/60 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                        {ev.title}
                      </div>
                      <div className="text-[11px] text-outline dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-primary">{ev.badgeLabel}</span>
                        <span>·</span>
                        <span className="font-mono">{ev.description}</span>
                        {ev.referenceCode && (
                          <>
                            <span>·</span>
                            <span className="font-mono">{ev.referenceCode}</span>
                          </>
                        )}
                        {ev.deviceLabel && (
                          <>
                            <span>·</span>
                            <span className="font-mono">{ev.deviceLabel}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-semibold text-on-surface dark:text-white tabular-nums">
                        {ev.timeLabel}
                      </div>
                      {ev.amountLabel && (
                        <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                          {ev.amountLabel}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
