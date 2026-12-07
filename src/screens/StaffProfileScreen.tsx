import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { StaffRole } from '../types';

const ROLE_LABELS: Record<StaffRole, string> = {
  manager: 'Do‘kon Menejeri',
  cashier: 'Katta Kassir',
  chef: 'Buyurtma Operatori',
  packer: 'Omborchi / Qadoqlovchi',
};

export const StaffProfileScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    selectedStaffId,
    payrollRecords,
    toggleStaffShift,
    toggleStaffSuspended,
    removeStaffMember,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const member =
    staffMembers.find((m) => m.id === selectedStaffId) ||
    staffMembers.find((m) => m.storeId === store.id) ||
    staffMembers[0];

  const [terminateModalOpen, setTerminateModalOpen] = useState(false);

  if (!member) {
    return (
      <AppShell mode="stack" title="Xodim Profili">
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center">
          <p className="text-sm text-outline">Xodim topilmadi.</p>
        </div>
      </AppShell>
    );
  }

  const memberStore = stores.find((s) => s.id === member.storeId) || store;
  const initials = member.fullName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const currentPayroll = payrollRecords.find(
    (p) => p.staffId === member.id && p.periodLabel === 'Fevral 2025'
  );
  const permCount = member.permissionKeys?.length || member.permissions.length || 6;

  const handleConfirmTerminate = () => {
    setTerminateModalOpen(false);
    removeStaffMember(member.id);
    navigate('staff', { storeId: memberStore.id });
  };

  return (
    <AppShell
      mode="stack"
      title="Xodim Profili"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-surface-container dark:bg-slate-800 text-xs font-mono font-bold text-on-surface-variant dark:text-slate-300">
          {member.employeeCode || '#EMP-0419'}
        </span>
      }
    >
      <div className="flex flex-col gap-5 pb-12 max-w-3xl mx-auto">
        {/* Dynamic Shift Live Strip */}
        <div
          className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 ${
            member.suspended
              ? 'bg-error-container/50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50'
              : member.onShift
              ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
              : 'bg-surface-container-low dark:bg-slate-900 border-surface-container dark:border-slate-800'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="relative flex h-3 w-3 shrink-0">
              {member.onShift && !member.suspended && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-3 w-3 ${
                  member.suspended
                    ? 'bg-error'
                    : member.onShift
                    ? 'bg-emerald-500'
                    : 'bg-slate-400'
                }`}
              />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                {member.suspended
                  ? 'Hisob vaqtincha bloklangan'
                  : member.onShift
                  ? `Hozir smenada: ${member.activeShiftPos || 'POS Kassa #04'}`
                  : 'Hozir smenadan tashqarida (Dam olishda)'}
              </div>
              <div className="text-[11px] text-outline dark:text-slate-400">
                {member.suspended
                  ? 'Kirish huquqlari to‘xtatilgan'
                  : member.onShift
                  ? `Davomiyligi: ${member.shiftElapsedLabel || '2 soat 45 daq'}`
                  : `So‘nggi faollik: ${member.lastActiveLabel || 'Kecha'}`}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={member.suspended}
            onClick={() => toggleStaffShift(member.id)}
            className="px-3 py-1.5 rounded-xl bg-surface-container-lowest dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-xs font-bold text-on-surface dark:text-white shrink-0 hover:border-primary/40 disabled:opacity-50 cursor-pointer"
          >
            {member.onShift ? 'Smenani yopish' : 'Smenani ochish'}
          </button>
        </div>

        {/* Hero Profile Identity Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                <div className="w-16 h-16 rounded-full bg-primary text-on-primary text-xl font-bold flex items-center justify-center shadow-sm">
                  {initials}
                </div>
                {!member.suspended && (
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                    <span className="material-symbols-outlined text-[14px]">verified</span>
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
                    {member.customTitle || ROLE_LABELS[member.role]}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      member.suspended
                        ? 'bg-error-container text-on-error-container'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    {member.suspended ? 'Bloklangan' : 'Faol xodim'}
                  </span>
                </div>
                <h2 className="text-lg font-bold text-on-surface dark:text-white truncate">
                  {member.fullName}
                </h2>
                <div className="text-xs text-outline dark:text-slate-400 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[15px] text-primary">storefront</span>
                  <span className="truncate">{memberStore.name}</span>
                  <span>·</span>
                  <span className="font-mono">PIN: {member.pinCode}</span>
                </div>
              </div>
            </div>

            {/* Quick Contact Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`tel:${member.phone.replace(/\s/g, '')}`}
                className="h-10 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5 shadow-sm hover:bg-primary-container transition-colors"
              >
                <span className="material-symbols-outlined text-[17px]">call</span>
                <span>Qo‘ng‘iroq</span>
              </a>
              <button
                type="button"
                onClick={() =>
                  showToast(`${member.fullName} ga Telegram xabar oynasi ochildi`, 'send')
                }
                className="h-10 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-bold inline-flex items-center gap-1.5 border border-surface-container dark:border-slate-700 hover:border-primary/40 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px] text-blue-500">send</span>
                <span>Telegram</span>
              </button>
            </div>
          </div>

          {/* Primary Metric Counters (3-Column Grid) */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3">
              <span className="text-[11px] font-semibold text-outline dark:text-slate-400 block">
                Oylik maosh
              </span>
              <div className="text-sm sm:text-base font-bold text-primary mt-0.5 tabular-nums truncate">
                {formatSum(member.monthlySalary)}
              </div>
              <span className="text-[10px] text-outline dark:text-slate-400">so‘m / oy</span>
            </div>

            <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3">
              <span className="text-[11px] font-semibold text-outline dark:text-slate-400 block">
                To‘lov kuni
              </span>
              <div className="text-sm sm:text-base font-bold text-on-surface dark:text-white mt-0.5 tabular-nums">
                Har oy {member.paymentDay || 5}-kun
              </div>
              <span className="text-[10px] text-outline dark:text-slate-400">
                {member.cardMasked || 'Naqd / Karta'}
              </span>
            </div>

            <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3">
              <span className="text-[11px] font-semibold text-outline dark:text-slate-400 block">
                Ish staji
              </span>
              <div className="text-sm sm:text-base font-bold text-on-surface dark:text-white mt-0.5">
                {member.tenureLabel || '1.5 oy'}
              </div>
              <span className="text-[10px] text-outline dark:text-slate-400">
                {member.startDateLabel || member.joinedLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Detailed Operational KPIs */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400 px-1">
            Operatsion ko‘rsatkichlar
          </h3>
          <div className="divide-y divide-surface-container dark:divide-slate-800">
            {[
              {
                icon: 'schedule',
                label: 'So‘nggi faolligi',
                value: member.lastActiveLabel || 'Bugun, 14:22',
              },
              {
                icon: 'receipt_long',
                label: 'Jami chiqarilgan cheklar',
                value: `${formatSum(member.totalReceiptsCount ?? 420)} ta chek`,
              },
              {
                icon: 'verified_user',
                label: 'Berilgan huquqlar',
                value: `${permCount} ta faol ruxsat`,
              },
              {
                icon: 'notifications_active',
                label: 'Bildirishnomalar',
                value: 'Push + SMS faol',
              },
            ].map((row) => (
              <div key={row.label} className="py-2.5 px-1 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs text-on-surface-variant dark:text-slate-300">
                  <span className="material-symbols-outlined text-[18px] text-primary">
                    {row.icon}
                  </span>
                  <span>{row.label}</span>
                </div>
                <span className="text-xs font-bold text-on-surface dark:text-white tabular-nums">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Action Management Quick Menu Navigation */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800 overflow-hidden">
          <div className="px-4 pt-4 pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
              Boshqaruv va sozlamalar
            </h3>
          </div>
          <div className="divide-y divide-surface-container dark:divide-slate-800">
            {[
              {
                icon: 'admin_panel_settings',
                title: 'Huquqlar va vakolatlarni sozlash',
                subtitle: 'POS kassa, ombor va chegirma limitlari',
                onClick: () => navigate('staff-roles', { staffId: member.id }),
              },
              {
                icon: 'tune',
                title: 'Oylik maosh va stavka sozlamalari',
                subtitle: `${formatSum(member.monthlySalary)} so‘m · To‘lov kuni ${member.paymentDay || 5}-sana`,
                onClick: () => navigate('salary-settings', { staffId: member.id }),
              },
              {
                icon: 'notifications',
                title: 'Filial bildirishnoma qoidalari',
                subtitle: 'Smena kirishi va muhim harakatlar xabari',
                onClick: () => navigate('store-notifications', { storeId: memberStore.id }),
              },
              {
                icon: 'payments',
                title: 'Ish haqi to‘lovini rasmiylashtirish',
                subtitle: currentPayroll
                  ? `Fevral holati: ${formatSum(currentPayroll.paidAmount)} / ${formatSum(currentPayroll.baseSalary)} so‘m`
                  : 'Oylik to‘lovlar jadvalini ochish',
                onClick: () => {
                  if (currentPayroll && currentPayroll.status !== 'paid') {
                    navigate('salary-payment', {
                      payrollId: currentPayroll.id,
                      staffId: member.id,
                    });
                  } else {
                    navigate('payroll', { storeId: memberStore.id });
                  }
                },
              },
              {
                icon: 'history_edu',
                title: 'Xodim harakatlari auditi',
                subtitle: 'Cheklar, nasiya va ombor o‘zgarishlari jurnali',
                onClick: () => navigate('staff-audit', { staffId: member.id }),
              },
            ].map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={item.onClick}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-surface-container-low dark:hover:bg-slate-800/70 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                      {item.title}
                    </div>
                    <div className="text-xs text-outline dark:text-slate-400 truncate">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[20px] text-outline shrink-0">
                  chevron_right
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Security & Restrictive Actions */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
            Cheklovchi va xavfsizlik amallari
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => toggleStaffSuspended(member.id)}
              className={`h-11 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                member.suspended
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                {member.suspended ? 'lock_open' : 'pause_circle'}
              </span>
              <span>
                {member.suspended ? 'Hisobni qayta faollashtirish' : 'Vaqtincha bloklash'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTerminateModalOpen(true)}
              className="h-11 px-4 rounded-xl bg-error-container/70 hover:bg-error-container text-on-error-container text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">person_remove</span>
              <span>Xodimni ishdan bo‘shatish</span>
            </button>
          </div>
          <p className="text-[11px] text-outline dark:text-slate-400 leading-relaxed">
            Vaqtincha bloklash vaqtida xodim POS kassaga kira olmaydi, ammo o‘tgan savdolar va audit tarixi to‘liq saqlanib qoladi.
          </p>
        </div>
      </div>

      {/* Terminate Employment Confirmation Modal */}
      {terminateModalOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">warning</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Xodimni ishdan bo‘shatish
                </h3>
                <p className="text-xs text-outline dark:text-slate-400 mt-0.5">
                  {member.fullName} filial jamoasidan chiqariladi va barcha kirish PIN kodlari bekor qilinadi.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTerminateModalOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleConfirmTerminate}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
              >
                Tasdiqlash
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
