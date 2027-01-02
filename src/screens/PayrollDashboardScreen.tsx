import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { CardGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { PayrollRecord, PayrollStatus } from '../types';
import { formatMonthLabelUz, stepMonthKey } from '../utils/staffHelpers';

export const PayrollDashboardScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    payrollMonth,
    setPayrollMonth,
    payrollDashboard,
    payrollLoading,
    payrollError,
    payrollRecords,
    refreshPayroll,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [statusFilter, setStatusFilter] = useState<'all' | PayrollStatus>('all');

  const activePeriodLabel = formatMonthLabelUz(payrollMonth);

  const handlePeriodStep = (delta: number) => {
    const nextMonth = stepMonthKey(payrollMonth, delta);
    setPayrollMonth(nextMonth);
  };

  const periodRecords = useMemo<PayrollRecord[]>(() => {
    if (!store) return [];
    return payrollRecords.filter(
      (r) => r.storeId === store.id && r.periodKey === payrollMonth
    );
  }, [payrollRecords, store?.id, payrollMonth]);

  const counts = useMemo(
    () => ({
      all: periodRecords.length,
      paid: periodRecords.filter((r) => r.status === 'paid').length,
      partial: periodRecords.filter((r) => r.status === 'partial').length,
      pending: periodRecords.filter((r) => r.status === 'pending').length,
    }),
    [periodRecords]
  );

  const filteredRecords = useMemo(() => {
    if (statusFilter === 'all') return periodRecords;
    return periodRecords.filter((r) => r.status === statusFilter);
  }, [periodRecords, statusFilter]);

  const totals = useMemo(() => {
    const totalFund =
      payrollDashboard?.month === payrollMonth
        ? Number(payrollDashboard.total_accrued ?? 0)
        : periodRecords.reduce((acc, r) => acc + r.baseSalary, 0);
    const totalPaid =
      payrollDashboard?.month === payrollMonth
        ? Number(payrollDashboard.total_paid ?? 0)
        : periodRecords.reduce((acc, r) => acc + r.paidAmount, 0);
    const remaining =
      payrollDashboard?.month === payrollMonth
        ? Number(payrollDashboard.total_remaining ?? Math.max(0, totalFund - totalPaid))
        : Math.max(0, totalFund - totalPaid);
    const pct = totalFund > 0 ? Math.min(100, Math.round((totalPaid / totalFund) * 100)) : 0;
    return { totalFund, totalPaid, remaining, pct };
  }, [payrollDashboard, payrollMonth, periodRecords]);

  const handleExportCsv = () => {
    if (!store) return;
    const header = [
      'Xodim',
      'Kod',
      'Lavozim',
      'Davr',
      'Fiks qism',
      'Bonus',
      'Jami hisoblangan',
      'To‘langan',
      'Qoldiq',
      'Holat',
    ].join(',');
    const rows = periodRecords.map((r) =>
      [
        `"${r.staffName}"`,
        r.employeeCode,
        `"${r.staffRoleLabel}"`,
        `"${r.periodKey}"`,
        r.fixedPart ?? r.baseSalary,
        r.bonusPart ?? 0,
        r.baseSalary,
        r.paidAmount,
        r.remainingAmount ?? Math.max(0, r.baseSalary - r.paidAmount),
        r.status,
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vedomost-${store.slug}-${payrollMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${activePeriodLabel} oylik vedomosti CSV formatda yuklandi`, 'download');
  };

  if (!store) {
    return (
      <AppShell mode="stack" title="Ish haqi">
        <CardGridSkeleton count={4} />
      </AppShell>
    );
  }

  return (
    <AppShell
      mode="stack"
      title="Ish haqi"
      headerBadge={
        <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
          {store.branchId}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={handleExportCsv}
          className="px-3 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container text-primary dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">download</span>
          <span className="hidden sm:inline">Vedomost</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-12 max-w-4xl mx-auto">
        {/* Month Stepper (YYYY-MM) */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl px-4 py-3 border border-surface-container/70 dark:border-slate-800 flex items-center justify-between gap-3">
          <button
            type="button"
            aria-label="Oldingi oy"
            onClick={() => handlePeriodStep(-1)}
            className="w-9 h-9 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-center text-on-surface dark:text-slate-200 hover:bg-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">chevron_left</span>
          </button>

          <div className="text-center">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-outline dark:text-slate-400">
              Hisob-kitob davri ({payrollMonth})
            </div>
            <div className="text-sm sm:text-base font-bold text-on-surface dark:text-white flex items-center justify-center gap-1.5">
              <span>{activePeriodLabel}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block" />
            </div>
          </div>

          <button
            type="button"
            aria-label="Keyingi oy"
            onClick={() => handlePeriodStep(1)}
            className="w-9 h-9 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-center text-on-surface dark:text-slate-200 hover:bg-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">chevron_right</span>
          </button>
        </div>

        {/* Payroll Error Banner */}
        {payrollError && (
          <div className="rounded-2xl bg-error-container/60 dark:bg-red-950/40 border border-error/20 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="material-symbols-outlined text-error text-[20px] shrink-0">error</span>
              <span className="text-xs font-medium text-on-error-container dark:text-red-200">
                {payrollError}
              </span>
            </div>
            <button
              type="button"
              onClick={() => void refreshPayroll(payrollMonth, store.id)}
              className="px-3 py-1.5 rounded-lg bg-error text-on-error text-xs font-bold shrink-0 cursor-pointer"
            >
              Qayta urinish
            </button>
          </div>
        )}

        {/* Hero Payroll Fund Summary */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-emerald-950 to-primary text-white p-5 sm:p-6 shadow-md space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-emerald-200/90 font-medium">
                <span className="material-symbols-outlined text-[17px]">account_balance_wallet</span>
                <span>Jami hisoblangan ish haqi · {store.name}</span>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-extrabold tabular-nums">
                  {formatSum(totals.totalFund)}
                </span>
                <span className="text-sm font-semibold text-emerald-200">
                  so‘m
                </span>
              </div>
            </div>

            <span className="self-start px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-bold tabular-nums text-emerald-100">
              {totals.pct}% to‘landi
            </span>
          </div>

          {/* Progress bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-white/80">
              <span>To‘langan qism ({counts.paid} to‘liq, {counts.partial} qisman)</span>
              <span className="font-bold text-white tabular-nums">
                {formatSum(totals.totalPaid)} so‘m
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                style={{ width: `${totals.pct}%` }}
              />
            </div>
          </div>

          {/* Bottom Split Stats */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="bg-black/20 backdrop-blur-xs rounded-xl p-3 border border-white/10">
              <div className="text-[11px] text-white/75">Qolgan majburiyat</div>
              <div className="text-base sm:text-lg font-bold text-white mt-0.5 tabular-nums">
                {formatSum(totals.remaining)} so‘m
              </div>
            </div>
            <div className="bg-black/20 backdrop-blur-xs rounded-xl p-3 border border-white/10">
              <div className="text-[11px] text-white/75">Xodimlar soni</div>
              <div className="text-base sm:text-lg font-bold text-emerald-200 mt-0.5 tabular-nums">
                {counts.all} nafar
              </div>
            </div>
          </div>
        </section>

        {/* Strict Accounting Rule Notice */}
        <section className="rounded-2xl bg-secondary-container/45 dark:bg-emerald-950/25 border border-primary/15 px-4 py-3 flex items-start gap-2.5 text-xs text-on-surface-variant dark:text-slate-300">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">
            verified_user
          </span>
          <p className="leading-relaxed">
            <strong className="text-on-surface dark:text-white">Kafolatlangan hisob-kitob qoidasi:</strong>{' '}
            Tasdiqlangan har bir maosh to‘lovi avtomatik ravishda{' '}
            <strong className="text-on-surface dark:text-white">“Xarajatlar”</strong> jurnaliga
            yoziladi. Dublikat to‘lovlarga yo‘l qo‘yilmaydi.
          </p>
        </section>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: 'Barchasi', count: counts.all },
              { id: 'paid', label: 'To‘langan', count: counts.paid },
              { id: 'partial', label: 'Qisman', count: counts.partial },
              { id: 'pending', label: 'Kutilmoqda', count: counts.pending },
            ] as { id: 'all' | PayrollStatus; label: string; count: number }[]
          ).map((pill) => {
            const active = statusFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                <span>{pill.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-surface-container dark:bg-slate-800 text-outline'
                  }`}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Employee Payroll List */}
        {payrollLoading && periodRecords.length === 0 ? (
          <CardGridSkeleton count={4} />
        ) : filteredRecords.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 border border-surface-container/60 dark:border-slate-800 text-center space-y-2">
            <span className="material-symbols-outlined text-[36px] text-outline">receipt_long</span>
            <p className="text-sm font-semibold text-on-surface dark:text-white">
              {activePeriodLabel} davri uchun maosh yozuvlari topilmadi
            </p>
            {statusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="text-xs font-bold text-primary hover:underline cursor-pointer"
              >
                Barchasini ko‘rsatish
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredRecords.map((rec) => {
              const remaining = rec.remainingAmount ?? Math.max(0, rec.baseSalary - rec.paidAmount);
              const pct =
                rec.baseSalary > 0
                  ? Math.min(100, Math.round((rec.paidAmount / rec.baseSalary) * 100))
                  : 0;
              const initials = (rec.staffName || 'X')
                .split(' ')
                .filter(Boolean)
                .map((w) => w[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();

              return (
                <article
                  key={rec.id}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 shadow-xs flex flex-col justify-between gap-3.5"
                >
                  {/* Top Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-2xl bg-secondary-container text-primary font-bold flex items-center justify-center shrink-0">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-on-surface dark:text-white truncate">
                          {rec.staffName}
                        </h3>
                        <p className="text-xs text-outline dark:text-slate-400 truncate">
                          {rec.staffRoleLabel} · {rec.employeeCode}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {rec.status === 'paid' && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1">
                          <span className="material-symbols-outlined text-[13px]">check_circle</span>
                          To‘langan
                        </span>
                      )}
                      {rec.status === 'partial' && (
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[11px] font-bold">
                          Qisman
                        </span>
                      )}
                      {rec.status === 'pending' && (
                        <span className="px-2.5 py-1 rounded-full bg-surface-container dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-[11px] font-bold">
                          {rec.salaryConfigured === false ? 'Sozlanmagan' : 'Kutilmoqda'}
                        </span>
                      )}

                      <button
                        type="button"
                        aria-label="Maosh stavkasini sozlash"
                        onClick={() => navigate('salary-settings', { staffId: rec.staffId })}
                        className="w-8 h-8 rounded-full bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container flex items-center justify-center text-outline hover:text-primary cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[17px]">tune</span>
                      </button>
                    </div>
                  </div>

                  {/* Middle Financial Block */}
                  <div className="bg-surface-container-low/75 dark:bg-slate-800/60 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-outline dark:text-slate-400">Hisoblangan maosh</span>
                      <span className="font-bold text-on-surface dark:text-white tabular-nums">
                        {formatSum(rec.baseSalary)} so‘m
                      </span>
                    </div>

                    {((rec.fixedPart ?? 0) > 0 || (rec.bonusPart ?? 0) > 0) && (
                      <div className="flex items-center justify-between text-[11px] text-outline dark:text-slate-400 tabular-nums">
                        <span>Fiks: {formatSum(rec.fixedPart ?? 0)} so‘m</span>
                        <span>Bonus{rec.bonusMonth ? ` (${rec.bonusMonth} savdosidan)` : ''}: {formatSum(rec.bonusPart ?? 0)} so‘m</span>
                      </div>
                    )}

                    <div className="w-full h-1.5 rounded-full bg-surface-container-highest dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          rec.status === 'paid' ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        To‘landi: {formatSum(rec.paidAmount)} so‘m
                      </span>
                      <span className="text-amber-700 dark:text-amber-400 font-bold">
                        Qoldiq: {formatSum(remaining)} so‘m
                      </span>
                    </div>

                    {rec.isLocked && (
                      <div className="flex items-center gap-1 text-[10px] text-outline dark:text-slate-400 pt-0.5">
                        <span className="material-symbols-outlined text-[13px]">lock</span>
                        <span>Davr to‘lovlari boshlangan (stavka qulflangan)</span>
                      </div>
                    )}
                  </div>

                  {/* Card Footer Action */}
                  <div className="grid gap-2 pt-0.5">
                    {rec.salaryConfigured === false ? (
                      <button
                        type="button"
                        onClick={() => navigate('salary-settings', { staffId: rec.staffId })}
                        className="w-full h-10 rounded-xl bg-secondary-container text-on-secondary-container text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[17px]">tune</span>
                        <span>Maosh stavkasini sozlash</span>
                      </button>
                    ) : rec.status === 'paid' ? (
                      <button
                        type="button"
                        onClick={() => navigate('staff-audit', { staffId: rec.staffId })}
                        className="w-full h-9 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container text-xs font-semibold text-on-surface dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px] text-primary">history</span>
                        <span>Xodim faoliyati auditi</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          navigate('salary-payment', { payrollId: rec.id, staffId: rec.staffId })
                        }
                        className="w-full h-10 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[17px]">payments</span>
                        <span>
                          {rec.status === 'partial'
                            ? `Qolgan qismini to‘lash (${formatSum(remaining)})`
                            : 'Maosh to‘lash'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        navigate('salary-payment-history', { storeId: store.id, staffId: rec.staffId })
                      }
                      className="w-full h-9 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container text-xs font-semibold text-on-surface dark:text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">receipt_long</span>
                      To‘lovlar tarixi
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Bottom Statement Export Button */}
        <button
          type="button"
          onClick={handleExportCsv}
          className="w-full h-11 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold text-on-surface dark:text-white flex items-center justify-center gap-2 hover:bg-surface-container-low transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-primary">table_view</span>
          <span>Oylik vedomostni yuklab olish (.CSV)</span>
        </button>
      </div>
    </AppShell>
  );
};
