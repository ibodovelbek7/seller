import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

export const SalarySettingsScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    selectedStaffId,
    salaryAuditLogs,
    updateStaffSalary,
    goBack,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeStaff = useMemo(
    () => staffMembers.filter((m) => m.storeId === store.id),
    [staffMembers, store.id]
  );

  const [activeStaffId, setActiveStaffId] = useState<string>(
    selectedStaffId && storeStaff.some((m) => m.id === selectedStaffId)
      ? selectedStaffId
      : storeStaff[0]?.id || ''
  );

  const member =
    storeStaff.find((m) => m.id === activeStaffId) ||
    staffMembers.find((m) => m.id === selectedStaffId) ||
    staffMembers[0];

  const [salaryInput, setSalaryInput] = useState<string>(
    member ? String(member.monthlySalary) : '4500000'
  );
  const [effectiveDateLabel, setEffectiveDateLabel] = useState<string>(
    member?.salaryEffectiveDate || '01 Mart 2025'
  );
  const [paymentDay, setPaymentDay] = useState<number>(member?.paymentDay || 5);
  const [reason, setReason] = useState<string>('');

  useEffect(() => {
    if (!member) return;
    setSalaryInput(String(member.monthlySalary));
    setEffectiveDateLabel(member.salaryEffectiveDate || '01 Mart 2025');
    setPaymentDay(member.paymentDay || 5);
    setReason('');
  }, [member?.id]);

  const memberLogs = useMemo(
    () => salaryAuditLogs.filter((l) => l.staffId === member?.id),
    [salaryAuditLogs, member?.id]
  );

  if (!member) return null;

  const newSalary = Number(salaryInput.replace(/\D/g, '')) || 0;
  const diff = newSalary - member.monthlySalary;
  const diffPct =
    member.monthlySalary > 0 ? Math.round((diff / member.monthlySalary) * 100) : 0;

  const initials = member.fullName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (newSalary <= 0) {
      showToast('Yangi oylik stavka 0 dan katta bo‘lishi kerak', 'error');
      return;
    }
    if (!reason.trim()) {
      showToast('Iltimos, o‘zgarish sababini kiriting', 'edit_note');
      return;
    }
    updateStaffSalary({
      staffId: member.id,
      newSalary,
      effectiveDateLabel,
      paymentDay,
      reason: reason.trim(),
    });
    goBack();
  };

  return (
    <AppShell
      mode="stack"
      title="Oylik Maosh Sozlamalari"
      headerBadge={
        <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
          {member.employeeCode || '#STF'}
        </span>
      }
    >
      <form onSubmit={handleSave} className="flex flex-col gap-4 pb-24 max-w-3xl mx-auto">
        {/* Employee Switcher */}
        {storeStaff.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {storeStaff.map((st) => {
              const active = st.id === member.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setActiveStaffId(st.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                  }`}
                >
                  {st.fullName}
                </button>
              );
            })}
          </div>
        )}

        {/* Current Salary Summary Header Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-secondary-container text-primary font-bold flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-on-surface dark:text-white truncate">
                {member.fullName}
              </h2>
              <p className="text-xs text-outline dark:text-slate-400">
                Har oyning {member.paymentDay || 5}-kuni to‘lanadi · {member.joinedLabel}
              </p>
            </div>
          </div>

          <div className="bg-surface-container-low dark:bg-slate-800/70 px-3.5 py-2.5 rounded-xl shrink-0">
            <div className="text-[11px] text-outline dark:text-slate-400">
              Joriy oylik belgilangan maosh
            </div>
            <div className="text-base font-extrabold text-on-surface dark:text-white tabular-nums mt-0.5">
              {formatSum(member.monthlySalary)} so‘m
            </div>
          </div>
        </section>

        {/* New Salary Input & Quick Increments */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
              Yangi oylik stavkasi (so‘m)
            </label>
            <button
              type="button"
              onClick={() => setSalaryInput(String(member.monthlySalary))}
              className="text-xs font-semibold text-primary hover:underline cursor-pointer"
            >
              Joriy qiymatga qaytarish
            </button>
          </div>

          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              value={newSalary > 0 ? formatSum(newSalary) : ''}
              onChange={(e) => setSalaryInput(e.target.value.replace(/\D/g, ''))}
              className="w-full h-14 px-4 pr-16 rounded-2xl bg-surface-container-low dark:bg-slate-800 text-2xl font-extrabold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-outline">
              so‘m
            </span>
          </div>

          {/* Live Delta Badges */}
          {diff !== 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-bold tabular-nums ${
                  diff > 0
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-error-container text-on-error-container'
                }`}
              >
                {diff > 0 ? '+' : ''}
                {formatSum(diff)} so‘m
              </span>
              <span className="px-2.5 py-1 rounded-full bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-outline tabular-nums">
                {diff > 0 ? '+' : ''}
                {diffPct}% o‘zgarish
              </span>
            </div>
          )}

          {/* Quick Increment Chips */}
          <div className="flex flex-wrap gap-2">
            {[200000, 500000, 1000000].map((inc) => (
              <button
                key={inc}
                type="button"
                onClick={() => setSalaryInput(String(member.monthlySalary + inc))}
                className="px-3 py-1.5 rounded-full bg-surface-container-low dark:bg-slate-800 hover:bg-secondary-container text-xs font-semibold text-on-surface dark:text-slate-200 cursor-pointer"
              >
                +{formatSum(inc)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setSalaryInput(String(Math.round(member.monthlySalary * 1.1)))}
              className="px-3 py-1.5 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold cursor-pointer"
            >
              +10% indeksatsiya
            </button>
          </div>
        </section>

        {/* Effective Date, Payment Day & Mandatory Reason */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-semibold text-outline block mb-1">
                Kuchga kirish sanasi
              </label>
              <select
                value={effectiveDateLabel}
                onChange={(e) => setEffectiveDateLabel(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="01 Mart 2025">01 Mart 2025 (Keyingi oy boshi)</option>
                <option value="Bugundan (28 Fev 2025)">Bugundan (28 Fev 2025)</option>
                <option value="15 Mart 2025">15 Mart 2025</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">
                Oylik to‘lov kuni
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {[1, 5, 10, 15].map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setPaymentDay(day)}
                    className={`h-11 rounded-xl text-xs font-bold cursor-pointer ${
                      paymentDay === day
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                    }`}
                  >
                    {day}-kun
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-outline block mb-1">
              O‘zgarish sababi *
            </label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Masalan: Savdo rejasi bajarilgani uchun oylik indeksatsiya..."
              className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </section>

        {/* Compliance Notice */}
        <section className="rounded-2xl bg-surface-container-low dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 p-3.5 flex items-start gap-2.5 text-xs text-outline dark:text-slate-400">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">
            gavel
          </span>
          <p className="leading-relaxed">
            Yangi stavka tasdiqlanganda, allaqachon to‘langan oylar o‘zgarmaydi. Kutilayotgan
            joriy vedomostlar avtomatik yangilanadi va audit jurnaliga yoziladi.
          </p>
        </section>

        {/* Historical Salary Audit Timeline */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Maosh o‘zgarishlari tarixi
            </h3>
            <span className="text-[11px] font-semibold text-outline">
              {memberLogs.length} ta yozuv
            </span>
          </div>

          {memberLogs.length === 0 ? (
            <p className="text-xs text-outline py-3">
              Ushbu xodim bo‘yicha oldingi maosh o‘zgarishlari mavjud emas.
            </p>
          ) : (
            <div className="space-y-3">
              {memberLogs.map((log) => {
                const delta = log.newSalary - log.previousSalary;
                return (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/60 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-on-surface dark:text-white tabular-nums">
                        {formatSum(log.previousSalary)} → {formatSum(log.newSalary)} so‘m
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                          delta >= 0
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-error-container text-on-error-container'
                        }`}
                      >
                        {delta >= 0 ? '+' : ''}
                        {formatSum(delta)}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant dark:text-slate-300">
                      {log.reason}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-outline">
                      <span>Kuchga kirishi: {log.effectiveDateLabel}</span>
                      <span>
                        {log.changedBy} · {log.changedAtLabel}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Sticky Bottom CTA */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-surface-container dark:border-slate-800 px-4 py-3 pb-safe">
          <div className="max-w-3xl mx-auto flex items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              className="w-1/3 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">save</span>
              <span>Oylik sozlamasini saqlash</span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
