import React, { useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { DebtDisputeFilter, debtsApi } from '../services/debtsApi';
import { mapDisputeStatusLabelUz } from '../utils/posDebtsHelpers';

const filters: { status: DebtDisputeFilter; label: string }[] = [
  { status: 'pending', label: 'Ochiq' },
  { status: 'rejected', label: 'Qarz tasdiqlangan' },
  { status: 'resolved', label: 'Mijoz foydasiga' },
  { status: 'all', label: 'Barchasi' },
];

export const DebtDisputesScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate } = useApp();
  const store = stores.find((item) => item.id === selectedStoreId);
  return (
    <AppShell mode="stack" title="Qarz bo‘yicha e’tirozlar" subtitle={store?.name}>
      {store ? (
        <DebtDisputesList
          key={store.id}
          storeId={store.id}
          onOpen={(id) => navigate('debt-detail', { storeId: store.id, debtDocId: String(id), debtorId: null })}
        />
      ) : (
        <EmptyStateCard icon="store" title="Filial tanlanmagan" />
      )}
    </AppShell>
  );
};

function DebtDisputesList({ storeId, onOpen }: { storeId: string; onOpen: (id: number) => void }) {
  const [status, setStatus] = useState<DebtDisputeFilter>('pending');
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<Awaited<ReturnType<typeof debtsApi.getDebtDisputes>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError(null);
    debtsApi.getDebtDisputes(storeId, status, page, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(getReadableErrorMessage(err, 'E’tirozlarni yuklab bo‘lmadi'));
        }
      });
    return () => controller.abort();
  }, [storeId, status, page, retry]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" aria-label="E’tiroz holati">
        {filters.map(({ status: option, label }) => (
          <button
            key={option}
            type="button"
            aria-pressed={status === option}
            onClick={() => { setStatus(option); setPage(1); }}
            className={`rounded-full px-3 py-2 text-xs font-bold cursor-pointer ${status === option
              ? 'bg-primary text-on-primary'
              : 'bg-surface-container dark:bg-slate-800'}`}
          >
            {label}{option === 'pending' && data ? ` (${data.summary.pending_count})` : ''}
          </button>
        ))}
      </div>

      {error ? (
        <ErrorRetryBanner message={error} onRetry={() => setRetry((value) => value + 1)} />
      ) : !data ? (
        <ListRowSkeleton rows={4} />
      ) : data.items.length === 0 ? (
        <EmptyStateCard icon="task_alt" title={status === 'pending' ? 'Ochiq e’tirozlar yo‘q' : 'E’tirozlar topilmadi'} />
      ) : (
        <ul className="grid gap-3">
          {data.items.map((debt) => (
            <li key={debt.id}>
              <button
                type="button"
                onClick={() => onOpen(debt.id)}
                className="w-full space-y-2 rounded-2xl border border-surface-container dark:border-slate-800 bg-surface-container-lowest dark:bg-slate-900 p-4 text-left hover:border-primary/50 cursor-pointer"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <strong className="text-sm">{debt.debtor?.full_name || 'Qarz hujjati'}</strong>
                    <span className="text-xs text-outline">{debt.receipt_number || `#${debt.id}`}</span>
                  </div>
                  <strong className="text-sm tabular-nums">{formatSum(debt.remaining_amount)} so‘m</strong>
                </div>
                <p className="whitespace-pre-wrap wrap-break-word text-sm">{debt.dispute_reason || 'Sabab ko‘rsatilmagan'}</p>
                <p className="text-xs text-outline">
                  {mapDisputeStatusLabelUz(debt.dispute_status)}
                  {debt.disputed_at && ` · ${formatDateTime(debt.disputed_at)}`}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}

      {(page > 1 || data?.pagination.has_next) && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}
            className="rounded-lg bg-surface-container px-3 py-2 disabled:opacity-50">Oldingi</button>
          <span className="text-outline">{page}-sahifa</span>
          <button type="button" disabled={!data?.pagination.has_next} onClick={() => setPage(page + 1)}
            className="rounded-lg bg-surface-container px-3 py-2 disabled:opacity-50">Keyingi</button>
        </div>
      )}
    </div>
  );
}
