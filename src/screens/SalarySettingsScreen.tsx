import { formatDateShort } from '../utils/dateFormat';
import React, { useEffect, useMemo, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { StaffPicker } from '../components/StaffPicker';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { pickById } from '../utils/safeSelection';
import { staffApi } from '../services/staffApi';
import {
  buildSalaryConfigPayload,
  formatMonthLabelUz,
  getCurrentMonthFirstIso,
  getNextMonthFirstIso,
  getTashkentTodayIso,
  normalizeSalaryEffectiveDate,
} from '../utils/staffHelpers';

type SalaryType = 'fixed' | 'percent' | 'fixed_plus_percent';

export const SalarySettingsScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    staffLoading,
    selectedStaffId,
    payrollRecords,
    salaryAuditLogs,
    updateStaffSalary,
    navigate,
    goBack,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeStaff = useMemo(
    () => (store ? staffMembers.filter((m) => m.storeId === store.id) : []),
    [staffMembers, store?.id]
  );

  const [activeStaffId, setActiveStaffId] = useState<string>(selectedStaffId || '');
  // Topilmasa boshqa xodim qo‘yilmaydi: foydalanuvchi o‘zi tanlaydi.
  const member = pickById(storeStaff, activeStaffId);

  const todayIso = getTashkentTodayIso();
  const currentMonthFirstIso = getCurrentMonthFirstIso(todayIso);
  const nextMonthFirstIso = getNextMonthFirstIso(todayIso);
  const isCurrentMonthLocked = Boolean(
    store &&
      member &&
      payrollRecords.find((r) => r.storeId === store.id && r.staffId === member.id)?.isLocked
  );

  const [salaryType, setSalaryType] = useState<SalaryType>(member?.salaryType || 'fixed');
  const [salaryInput, setSalaryInput] = useState<string>(
    member ? String(member.monthlySalary || 0) : '0'
  );
  const [salesPercentInput, setSalesPercentInput] = useState<string>('0');
  const [includeOnlineOrders, setIncludeOnlineOrders] = useState<boolean>(false);
  const [effectiveFromIso, setEffectiveFromIso] = useState<string>(
    normalizeSalaryEffectiveDate(null, { todayIso, isCurrentMonthLocked })
  );
  const [paymentDay, setPaymentDay] = useState<number>(member?.paymentDay || 5);
  const [reason, setReason] = useState<string>('');
  const [configLoading, setConfigLoading] = useState<boolean>(false);
  // Sozlama shu xodim uchun yuklangandagina saqlash mumkin: aks holda oldingi xodim raqamlari ketadi.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [configAttempt, setConfigAttempt] = useState(0);
  const [configError, setConfigError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!store || !member) return;
    const staffIdNum = Number(member.id);
    setSaveError(null);
    if (!Number.isFinite(staffIdNum) || staffIdNum <= 0) return;

    let cancelled = false;
    const freshToday = getTashkentTodayIso();
    setLoadedFor(null);
    setConfigError(null);
    setReason('');
    setConfigLoading(true);
    staffApi
      .getSalaryConfig(store.id, staffIdNum)
      .then((cfg) => {
        if (cancelled) return;
        if (cfg) {
          setSalaryType(cfg.salary_type || 'fixed');
          setSalaryInput(String(cfg.fixed_amount ?? 0));
          setSalesPercentInput(String(cfg.sales_percent ?? 0));
          setPaymentDay(cfg.payment_day || 5);
          setIncludeOnlineOrders(Boolean(cfg.include_online_orders));
          setEffectiveFromIso(
            normalizeSalaryEffectiveDate(cfg.effective_from, {
              todayIso: freshToday,
              isCurrentMonthLocked,
            })
          );
        } else {
          setSalaryType(member.salaryType || 'fixed');
          setSalaryInput(String(member.monthlySalary || 0));
          setSalesPercentInput('0');
          setPaymentDay(member.paymentDay || 5);
          setIncludeOnlineOrders(false);
          setEffectiveFromIso(
            normalizeSalaryEffectiveDate(null, {
              todayIso: freshToday,
              isCurrentMonthLocked,
            })
          );
        }
        setLoadedFor(`${store.id}:${member.id}`);
      })
      .catch((err) => {
        if (cancelled) return;
        setConfigError(getReadableErrorMessage(err, 'Maosh sozlamasini yuklab bo‘lmadi'));
      })
      .finally(() => {
        if (!cancelled) setConfigLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [store?.id, member?.id, isCurrentMonthLocked, configAttempt]);

  const memberLogs = useMemo(
    () => salaryAuditLogs.filter((l) => l.staffId === member?.id),
    [salaryAuditLogs, member?.id]
  );

  if (!member || !store) {
    return (
      <AppShell mode="stack" title="Oylik Maosh Sozlamalari" subtitle={store?.name}>
        {storeStaff.length > 0 ? (
          <StaffPicker
            staff={storeStaff}
            missing={Boolean(selectedStaffId)}
            onPick={(id) => setActiveStaffId(id)}
          />
        ) : (
        <EmptyStateCard
          icon="payments"
          title={staffLoading ? 'Yuklanmoqda...' : 'Xodimlar topilmadi'}
          description="Maosh stavkasini sozlash uchun avval do‘konga xodim qo‘shing."
          actionLabel="Xodim taklif qilish"
          onAction={() => navigate('staff-invite', { storeId: store?.id })}
        />
        )}
      </AppShell>
    );
  }

  const fixedAmount = Number(salaryInput.replace(/\D/g, '')) || 0;
  const salesPercent = Number(salesPercentInput.replace(',', '.')) || 0;
  const diff = fixedAmount - member.monthlySalary;
  const diffPct =
    member.monthlySalary > 0 ? Math.round((diff / member.monthlySalary) * 100) : 0;

  const initials = (member.fullName || 'X')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const configReady = loadedFor === `${store.id}:${member.id}`;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configReady) return;
    setSaveError(null);
    const freshToday = getTashkentTodayIso();
    const { payload, error } = buildSalaryConfigPayload(
      {
        salaryType,
        fixedAmountRaw: salaryInput,
        salesPercentRaw: salesPercentInput,
        paymentDayRaw: paymentDay,
        includeOnlineOrders,
        effectiveFrom: effectiveFromIso,
      },
      freshToday
    );
    if (!payload || error) {
      const msg = error || 'Maosh ma’lumotlarini tekshiring';
      setSaveError(msg);
      showToast(msg, 'error');
      return;
    }

    setSaving(true);
    try {
      let apiError: string | null = null;
      const ok = await updateStaffSalary({
        storeId: store.id,
        staffId: member.id,
        salaryType: payload.salary_type,
        newSalary: payload.fixed_amount,
        salesPercent: payload.sales_percent,
        includeOnlineOrders: payload.include_online_orders,
        effectiveFromIso: payload.effective_from,
        effectiveDateLabel: formatDateShort(payload.effective_from),
        paymentDay: payload.payment_day,
        reason: reason.trim() || 'Maosh stavkasi yangilandi',
        onError: (msg) => {
          apiError = msg;
        },
      });
      if (ok) {
        goBack();
      } else if (apiError) {
        setSaveError(apiError);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Oylik Maosh Sozlamalari"
      headerBadge={
        <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
          {member.employeeCode || `STF-${member.id}`}
        </span>
      }
    >
      <form noValidate onSubmit={handleSave} className="flex flex-col gap-4 pb-24 max-w-3xl mx-auto">
        {saveError && (
          <div
            role="alert"
            className="rounded-2xl border border-error/30 bg-error-container/70 dark:bg-red-950/50 p-3.5 flex items-start gap-2.5 text-xs text-on-error-container dark:text-red-200"
          >
            <span className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5">
              error
            </span>
            <span className="font-medium leading-relaxed">{saveError}</span>
          </div>
        )}
        {configError && (
          <ErrorRetryBanner
            message={`${configError}. Maosh yuklanmaguncha saqlab bo‘lmaydi.`}
            onRetry={() => setConfigAttempt((n) => n + 1)}
          />
        )}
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
                {member.customTitle || 'Xodim'} · Har oy {paymentDay}-kuni
                {configLoading ? ' · Yuklanmoqda...' : ''}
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

        {/* Salary Model Selector */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3">
          <label className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400 block">
            Maosh hisoblash turi
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'fixed', label: 'Fiks oylik', icon: 'payments' },
                { id: 'percent', label: 'Savdodan %', icon: 'percent' },
                { id: 'fixed_plus_percent', label: 'Fiks + %', icon: 'trending_up' },
              ] as { id: SalaryType; label: string; icon: string }[]
            ).map((opt) => {
              const active = salaryType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSalaryType(opt.id)}
                  className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-colors cursor-pointer ${
                    active
                      ? 'bg-secondary-container/70 border-primary text-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 border-transparent text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  <span className="material-symbols-outlined text-[19px]">{opt.icon}</span>
                  <span className="text-xs font-bold">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Fixed Salary Input */}
        {salaryType !== 'percent' && (
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
                Fiks oylik stavka (so‘m)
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
                value={fixedAmount > 0 ? formatSum(fixedAmount) : ''}
                onChange={(e) => setSalaryInput(e.target.value.replace(/\D/g, ''))}
                placeholder="3 000 000"
                className="w-full h-14 px-4 pr-16 rounded-2xl bg-surface-container-low dark:bg-slate-800 text-2xl font-extrabold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-outline">
                so‘m
              </span>
            </div>

            {diff !== 0 && member.monthlySalary > 0 && (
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

            <div className="flex flex-wrap gap-2">
              {[200000, 500000, 1000000].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() => setSalaryInput(String(fixedAmount + inc))}
                  className="px-3 py-1.5 rounded-full bg-surface-container-low dark:bg-slate-800 hover:bg-secondary-container text-xs font-semibold text-on-surface dark:text-slate-200 cursor-pointer"
                >
                  +{formatSum(inc)}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Sales Percent Input */}
        {salaryType !== 'fixed' && (
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400 block">
              Savdodan ulush (%)
            </label>
            <div className="relative">
              <input
                type="number"
                step="any"
                min="0"
                max="100"
                value={salesPercentInput}
                onChange={(e) => {
                  setSalesPercentInput(e.target.value);
                  setSaveError(null);
                }}
                placeholder="5"
                className="w-full h-12 px-4 pr-12 rounded-xl bg-surface-container-low dark:bg-slate-800 text-lg font-bold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-outline">
                %
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="pr-3">
                <div className="text-xs font-semibold text-on-surface dark:text-white">
                  Onlayn buyurtmalarni ham qo‘shish
                </div>
                <div className="text-[11px] text-outline dark:text-slate-400">
                  POS savdodan tashqari onlayn buyurtmalardan ham bonus hisoblanadi
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={includeOnlineOrders}
                onClick={() => setIncludeOnlineOrders((v) => !v)}
                className={`w-11 h-6 rounded-full p-0.5 flex items-center transition-colors shrink-0 cursor-pointer ${
                  includeOnlineOrders
                    ? 'bg-primary justify-end'
                    : 'bg-surface-container-highest dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>
          </section>
        )}

        {/* Effective Date, Payment Day & Reason */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-outline">
                  Kuchga kirish oyi (oyning 1-kuni)
                </label>
                <div className="flex items-center gap-2">
                  {!isCurrentMonthLocked && (
                    <button
                      type="button"
                      onClick={() => {
                        setEffectiveFromIso(currentMonthFirstIso);
                        setSaveError(null);
                      }}
                      className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Joriy oy
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setEffectiveFromIso(nextMonthFirstIso);
                      setSaveError(null);
                    }}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Keyingi oy
                  </button>
                </div>
              </div>
              <input
                type="month"
                min={currentMonthFirstIso.slice(0, 7)}
                value={effectiveFromIso.slice(0, 7)}
                onChange={(e) => {
                  setEffectiveFromIso(
                    e.target.value ? `${e.target.value}-01` : currentMonthFirstIso
                  );
                  setSaveError(null);
                }}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <div className="text-[11px] text-outline mt-1 tabular-nums">
                Sana: <strong>{effectiveFromIso}</strong> ({formatMonthLabelUz(effectiveFromIso.slice(0, 7))})
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">
                Oylik to‘lov kuni (1–31)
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
              Izoh / O‘zgarish sababi
            </label>
            <textarea
              rows={2}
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
            Yangi stavka tasdiqlanganda, to‘lov davri boshlangan oylar o‘zgarmaydi. Kutilayotgan
            joriy vedomostlar avtomatik yangilanadi.
          </p>
        </section>

        {/* Historical Salary Audit Timeline */}
        {memberLogs.length > 0 && (
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                So‘nggi o‘zgarishlar
              </h3>
              <span className="text-[11px] font-semibold text-outline">
                {memberLogs.length} ta yozuv
              </span>
            </div>
            <div className="space-y-3">
              {memberLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/60 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-on-surface dark:text-white tabular-nums">
                      {formatSum(log.previousSalary)} → {formatSum(log.newSalary)} so‘m
                    </span>
                    <span className="text-[11px] text-outline">{log.effectiveDateLabel}</span>
                  </div>
                  <p className="text-xs text-on-surface-variant dark:text-slate-300">
                    {log.reason}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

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
              disabled={saving || !configReady}
              className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">save</span>
              <span>{saving ? 'Saqlanmoqda...' : 'Oylik sozlamasini saqlash'}</span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
