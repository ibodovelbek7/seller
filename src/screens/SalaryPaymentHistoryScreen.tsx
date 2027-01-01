import React, { useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatDateShort } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { StaffSalaryExpensesDto, staffApi } from '../services/staffApi';

const paymentAmount = new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 2 });

export const SalaryPaymentHistoryScreen: React.FC = () => {
  const { selectedStoreId, selectedStaffId, staffMembers, payrollRecords } = useApp();
  const member = staffMembers.find(
    (item) => item.storeId === selectedStoreId && item.id === selectedStaffId
  );
  const record = payrollRecords.find(
    (item) => item.storeId === selectedStoreId && item.staffId === selectedStaffId
  );
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [data, setData] = useState<StaffSalaryExpensesDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedStoreId || !selectedStaffId) return;
    const controller = new AbortController();
    setData(null);
    setError(null);
    staffApi
      .getSalaryExpenses(selectedStoreId, selectedStaffId, page, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(getReadableErrorMessage(err, 'To‘lov tarixini yuklab bo‘lmadi.'));
        }
      });
    return () => controller.abort();
  }, [selectedStoreId, selectedStaffId, page, retry]);

  const hasNext = data !== null && data.skip + data.limit < data.count;

  return (
    <AppShell
      mode="stack"
      title="Maosh to‘lovlari tarixi"
      subtitle={member?.fullName || record?.staffName || data?.items[0]?.staff_name || undefined}
    >
      <div className="space-y-4">
        {!selectedStoreId || !selectedStaffId ? (
          <EmptyStateCard icon="person_search" title="Xodim tanlanmagan" />
        ) : error ? (
          <ErrorRetryBanner message={error} onRetry={() => setRetry((value) => value + 1)} />
        ) : !data ? (
          <p role="status" className="text-sm text-outline">To‘lovlar yuklanmoqda…</p>
        ) : data.items.length === 0 ? (
          <EmptyStateCard icon="payments" title="Maosh to‘lovlari topilmadi" />
        ) : (
          <ul className="rounded-2xl border border-surface-container dark:border-slate-800 bg-surface-container-lowest dark:bg-slate-900 divide-y divide-surface-container dark:divide-slate-800">
            {data.items.map((payment) => (
              <li key={payment.id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <time dateTime={payment.expense_date} className="text-xs text-outline dark:text-slate-400">
                    {formatDateShort(payment.expense_date)}
                  </time>
                  <strong className="text-base tabular-nums text-on-surface dark:text-white">
                    {paymentAmount.format(payment.amount)} so‘m
                  </strong>
                </div>
                <p className="text-sm text-on-surface dark:text-white whitespace-pre-wrap wrap-break-word">
                  {payment.note?.trim() || payment.title}
                </p>
                {payment.note?.trim() && payment.note.trim() !== payment.title && (
                  <p className="text-xs text-outline dark:text-slate-400">{payment.title}</p>
                )}
                {payment.receipt_url && (
                  <a href={payment.receipt_url} target="_blank" rel="noopener noreferrer"
                    className="inline-block text-xs font-semibold text-primary hover:underline">
                    Kvitansiyani ochish
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}

        {(page > 1 || hasNext) && (
          <div className="flex items-center justify-between gap-3 text-sm">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}
              className="rounded-lg bg-surface-container px-3 py-2 disabled:opacity-50">
              Oldingi
            </button>
            <span className="text-outline">{page}-sahifa</span>
            <button type="button" disabled={!hasNext} onClick={() => setPage(page + 1)}
              className="rounded-lg bg-surface-container px-3 py-2 disabled:opacity-50">
              Keyingi
            </button>
          </div>
        )}
      </div>
    </AppShell>
  );
};
