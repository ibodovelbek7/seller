import React, { useState } from 'react';
import { ActivityDate, useStaffActivity } from '../../hooks/useStaffActivity';
import { StaffActivityQuery } from '../../services/staffApi';
import { StaffMember } from '../../types';
import { ErrorRetryBanner } from '../ApiStateNotice';
import { ExportButtons } from '../ExportButtons';
import { Pager } from '../Pager';

interface StaffAuditPanelProps {
  storeId: string;
  member: StaffMember;
}

export const StaffAuditPanel: React.FC<StaffAuditPanelProps> = ({ storeId, member }) => {
  const [actionFilter, setActionFilter] = useState<StaffActivityQuery['action_type']>('all');
  const [dateFilter, setDateFilter] = useState<ActivityDate>('all');
  const journal = useStaffActivity(storeId, member.id, actionFilter, dateFilter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h4 className="text-sm font-bold text-on-surface dark:text-white">
            Faoliyat auditi {journal.loaded ? `(${journal.total} ta yozuv)` : ''}
          </h4>
          <p className="text-xs text-outline dark:text-slate-400 mt-0.5">
            {member.fullName} tomonidan bajarilgan barcha server amallari jurnali.
          </p>
        </div>

        <ExportButtons {...journal.exportProps} />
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
      {journal.error ? (
        <ErrorRetryBanner message={journal.error} onRetry={journal.reload} />
      ) : !journal.loaded ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl skeleton-shimmer" />
          ))}
        </div>
      ) : journal.days.length === 0 ? (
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
          {journal.days.map(({ day: dayLabel, items: dayEvents }) => (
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
      <Pager info={journal.pageInfo} onPage={journal.setPage} disabled={journal.isLoading} />
    </div>
  );
};
