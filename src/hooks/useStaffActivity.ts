import { useMemo, useState } from 'react';
import { staffApi, StaffActivityQuery } from '../services/staffApi';
import { StaffAuditEvent } from '../types';
import { addDaysIso, getTashkentTodayIso } from '../utils/expenseMeta';
import { mapActivityLogsToAuditEvents } from '../utils/staffHelpers';
import { useServerData } from './useServerData';

export type ActivityDate = 'all' | 'today' | 'yesterday' | '7d';

const PAGE_SIZE = 50;

/** Xodimlar jurnali: filtr va sahifa serverda, eksport esa aynan shu filtr bilan. */
export function useStaffActivity(
  storeId: string | undefined,
  staffId: string | null,
  actionType: StaffActivityQuery['action_type'],
  date: ActivityDate
) {
  const today = getTashkentTodayIso();
  const from = { all: undefined, today, yesterday: addDaysIso(today, -1), '7d': addDaysIso(today, -6) }[date];
  const to = date === 'all' ? undefined : date === 'yesterday' ? from : today;
  const query: StaffActivityQuery = {
    staff_id: staffId ? Number(staffId) : undefined,
    action_type: actionType,
    from_date: from,
    to_date: to,
  };
  const scope = storeId ? JSON.stringify([storeId, query]) : null;
  const [position, setPosition] = useState({ scope: '', page: 1 });
  const page = position.scope === scope ? position.page : 1;
  const { data, error, isLoading, reload } = useServerData(
    scope && `${scope}:${page}`,
    (signal) => staffApi.getActivityLogs(storeId!, { ...query, page, limit: PAGE_SIZE }, signal),
    { errorText: 'Faoliyat jurnalini yuklab bo‘lmadi', scope: scope ?? '' }
  );

  const days = useMemo(() => {
    const groups = new Map<string, StaffAuditEvent[]>();
    for (const event of data ? mapActivityLogsToAuditEvents(data, storeId ?? '') : []) {
      groups.set(event.dayGroupLabel, [...(groups.get(event.dayGroupLabel) ?? []), event]);
    }
    return Array.from(groups, ([day, items]) => ({ day, items }));
  }, [data, storeId]);

  const total = data?.pagination.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);
  return {
    days,
    total,
    loaded: data !== null,
    error,
    isLoading,
    reload,
    pageInfo: { current_page: page, total_pages: totalPages, total_items: total, has_next: page < totalPages },
    setPage: (next: number) => setPosition({ scope: scope ?? '', page: next }),
    exportProps: {
      endpoint: `/api/v1/stores/${storeId}/staff-activity-logs/export`,
      query: { ...query },
      filename: `xodimlar-auditi-${from ?? 'barchasi'}${to && to !== from ? `_${to}` : ''}`,
      disabled: total === 0,
    },
  };
}
