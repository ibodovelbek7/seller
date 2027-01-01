import { formatDateShort } from '../utils/dateFormat';
import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { staffApi, StaffDetailDto, StaffTelegramLinkDto } from '../services/staffApi';
import { EmptyStateCard } from '../components/ApiStateNotice';
import { StaffRole } from '../types';
import { pickById } from '../utils/safeSelection';
import {
  getPermissionLabelUz,
  mapSalaryTypeLabelUz,
} from '../utils/staffHelpers';

const ROLE_LABELS: Record<StaffRole, string> = {
  manager: 'Do‘kon Menejeri',
  cashier: 'Kassir',
  chef: 'Buyurtma Operatori',
  packer: 'Omborchi / Qadoqlovchi',
};

export const StaffProfileScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    staffLoading,
    selectedStaffId,
    payrollRecords,
    toggleStaffSuspended,
    updateStaffMember,
    removeStaffMember,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const member = pickById(staffMembers, selectedStaffId);

  const [detail, setDetail] = useState<StaffDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [notifBusy, setNotifBusy] = useState<'push' | 'sms' | 'telegram' | null>(null);
  const [tgLinkData, setTgLinkData] = useState<StaffTelegramLinkDto | null>(null);
  const [tgLoading, setTgLoading] = useState(false);
  const [terminateModalOpen, setTerminateModalOpen] = useState(false);

  const memberStore = stores.find((s) => s.id === member?.storeId) || store;

  useEffect(() => {
    if (!memberStore || !member) return;
    const staffIdNum = Number(member.id);
    if (!Number.isFinite(staffIdNum) || staffIdNum <= 0) return;
    let cancelled = false;
    setDetail(null);
    setTgLinkData(null);
    setTerminateModalOpen(false);
    setDetailLoading(true);
    staffApi
      .getStaffDetail(memberStore.id, staffIdNum)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [memberStore?.id, member?.id]);

  if (!member || !memberStore) {
    return (
      <AppShell mode="stack" title="Xodim Profili">
        <EmptyStateCard
          icon="badge"
          title={staffLoading ? 'Yuklanmoqda...' : 'Xodim topilmadi'}
          description={staffLoading ? undefined : 'Xodimni ro‘yxatdan qayta tanlang.'}
          actionLabel="Xodimlar ro‘yxati"
          onAction={() => navigate('staff', { storeId: store?.id })}
        />
      </AppShell>
    );
  }

  const initials = (detail?.full_name || member.fullName || 'X')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const effectiveSalary =
    detail?.monthly_salary != null ? Number(detail.monthly_salary) : member.monthlySalary;
  const effectivePaymentDay = detail?.payment_day ?? member.paymentDay;
  const effectiveSalaryType = detail?.salary_type ?? member.salaryType;
  const effectivePermissions = detail?.permissions ?? member.permissionKeys ?? member.permissions;
  const effectiveNotif = detail?.notifications ?? member.notifications ?? {
    push: false,
    sms: false,
    telegram: false,
  };
  const effectiveTelegramLinked = detail?.telegram_linked ?? member.telegramLinked ?? false;
  const effectiveSuspended = (detail?.status ? detail.status === 'suspended' : member.suspended) ?? false;
  const effectiveJoined = detail?.joined_at
    ? formatDateShort(detail.joined_at)
    : member.joinedLabel;

  const currentPayroll = payrollRecords.find((p) => p.staffId === member.id);

  const handleToggleNotif = async (channel: 'push' | 'sms' | 'telegram') => {
    if (notifBusy) return;
    setNotifBusy(channel);
    const nextVal = !effectiveNotif[channel];
    const ok = await updateStaffMember(
      member.id,
      channel === 'push'
        ? { receivePushNotification: nextVal }
        : channel === 'sms'
        ? { receiveSms: nextVal }
        : { receiveBotNotification: nextVal }
    );
    if (ok && detail) {
      setDetail({
        ...detail,
        notifications: {
          ...effectiveNotif,
          [channel]: nextVal,
        },
      });
    }
    setNotifBusy(null);
  };

  const handleGenerateTelegramLink = async () => {
    setTgLoading(true);
    try {
      const res = await staffApi.generateTelegramLink(memberStore.id, Number(member.id));
      setTgLinkData(res);
      showToast('Bir martalik Telegram havolasi yaratildi', 'send');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Telegram havolasini yaratib bo‘lmadi'), 'error');
    } finally {
      setTgLoading(false);
    }
  };

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} nusxalandi`, 'content_copy');
    } catch {
      showToast(text, 'content_copy');
    }
  };

  const handleConfirmTerminate = async () => {
    setTerminateModalOpen(false);
    await removeStaffMember(member.id);
    navigate('staff', { storeId: memberStore.id });
  };

  return (
    <AppShell
      mode="stack"
      title="Xodim Profili"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-surface-container dark:bg-slate-800 text-xs font-mono font-bold text-on-surface-variant dark:text-slate-300">
          {member.employeeCode || `STF-${member.id}`}
        </span>
      }
    >
      <div className="flex flex-col gap-5 pb-12 max-w-3xl mx-auto">
        {/* Status Live Strip */}
        <div
          className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 ${
            effectiveSuspended
              ? 'bg-error-container/50 dark:bg-red-950/30 border-red-200 dark:border-red-900/50'
              : 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/60'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`inline-flex rounded-full h-3 w-3 shrink-0 ${
                effectiveSuspended ? 'bg-error' : 'bg-emerald-500'
              }`}
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                {effectiveSuspended ? 'Hisob vaqtincha to‘xtatilgan' : 'Faol xodim'}
              </div>
              <div className="text-[11px] text-outline dark:text-slate-400">
                {effectiveSuspended
                  ? 'Kirish huquqlari vaqtincha cheklangan'
                  : `Qo‘shilgan sana: ${effectiveJoined}`}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void toggleStaffSuspended(member.id)}
            className="px-3 py-1.5 rounded-xl bg-surface-container-lowest dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-xs font-bold text-on-surface dark:text-white shrink-0 hover:border-primary/40 cursor-pointer"
          >
            {effectiveSuspended ? 'Faollashtirish' : 'To‘xtatish'}
          </button>
        </div>

        {/* Hero Profile Identity Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative shrink-0">
                <div className="w-16 h-16 rounded-full bg-primary text-on-primary text-xl font-bold flex items-center justify-center shadow-sm overflow-hidden">
                  {member.avatarUrl ? (
                    <img src={member.avatarUrl} alt={member.fullName} className="w-full h-full object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                {!effectiveSuspended && (
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                    <span className="material-symbols-outlined text-[14px]">verified</span>
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
                    {detail?.role?.name || member.customTitle || ROLE_LABELS[member.role]}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      effectiveSuspended
                        ? 'bg-error-container text-on-error-container'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    }`}
                  >
                    {effectiveSuspended ? 'To‘xtatilgan' : 'Faol xodim'}
                  </span>
                  {effectiveTelegramLinked && (
                    <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300 text-[10px] font-bold">
                      Telegram ulangan
                    </span>
                  )}
                </div>
                <h2 className="text-lg font-bold text-on-surface dark:text-white truncate">
                  {detail?.full_name || member.fullName}
                </h2>
                <div className="text-xs text-outline dark:text-slate-400 flex items-center gap-1.5 flex-wrap">
                  <span className="material-symbols-outlined text-[15px] text-primary">storefront</span>
                  <span className="truncate">{memberStore.name}</span>
                  <span>·</span>
                  <span className="tabular-nums">{detail?.phone || member.phone}</span>
                </div>
              </div>
            </div>

            {/* Quick Contact Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`tel:${(detail?.phone || member.phone || '').replace(/\s/g, '')}`}
                className="h-10 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5 shadow-sm hover:bg-primary-container transition-colors"
              >
                <span className="material-symbols-outlined text-[17px]">call</span>
                <span>Qo‘ng‘iroq</span>
              </a>
              <button
                type="button"
                disabled={tgLoading}
                onClick={() => void handleGenerateTelegramLink()}
                className="h-10 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-bold inline-flex items-center gap-1.5 border border-surface-container dark:border-slate-700 hover:border-primary/40 cursor-pointer disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[17px] text-sky-500">send</span>
                <span>{tgLoading ? 'Yuklanmoqda...' : 'Telegram bot'}</span>
              </button>
            </div>
          </div>

          {/* One-Time Telegram Link Output */}
          {tgLinkData && (
            <div className="rounded-xl bg-sky-50/80 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/60 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">link</span>
                  Bir martalik Telegram bot havolasi
                </span>
                <button
                  type="button"
                  onClick={() => setTgLinkData(null)}
                  className="text-sky-700 dark:text-sky-300 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-xs bg-white/80 dark:bg-slate-900 px-2.5 py-2 rounded-lg font-mono text-on-surface dark:text-white truncate">
                  {tgLinkData.link}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopy(tgLinkData.link, 'Havola')}
                  className="px-3 py-2 rounded-lg bg-sky-600 text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  Nusxalash
                </button>
              </div>
              <div className="text-[11px] text-sky-800 dark:text-sky-300 flex items-center justify-between">
                <span>Kod: <strong className="font-mono">{tgLinkData.code}</strong></span>
                <span>Muddati: {formatDateShort(tgLinkData.expires_at)}</span>
              </div>
            </div>
          )}

          {/* Primary Metric Counters (3-Column Grid) */}
          <div className="grid grid-cols-3 gap-2.5 pt-2">
            <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3">
              <span className="text-[11px] font-semibold text-outline dark:text-slate-400 block">
                Oylik maosh
              </span>
              <div className="text-sm sm:text-base font-bold text-primary mt-0.5 tabular-nums truncate">
                {formatSum(effectiveSalary)}
              </div>
              <span className="text-[10px] text-outline dark:text-slate-400">
                {mapSalaryTypeLabelUz(effectiveSalaryType)}
              </span>
            </div>

            <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3">
              <span className="text-[11px] font-semibold text-outline dark:text-slate-400 block">
                To‘lov kuni
              </span>
              <div className="text-sm sm:text-base font-bold text-on-surface dark:text-white mt-0.5 tabular-nums">
                {effectivePaymentDay ? `Har oy ${effectivePaymentDay}-kun` : 'Belgilanmagan'}
              </div>
              <span className="text-[10px] text-outline dark:text-slate-400">
                {effectivePermissions.length} ta ruxsat
              </span>
            </div>

            <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3">
              <span className="text-[11px] font-semibold text-outline dark:text-slate-400 block">
                Qo‘shilgan sana
              </span>
              <div className="text-sm sm:text-base font-bold text-on-surface dark:text-white mt-0.5 truncate">
                {effectiveJoined}
              </div>
              <span className="text-[10px] text-outline dark:text-slate-400">
                ID #{detail?.user_id ?? member.userId ?? member.id}
              </span>
            </div>
          </div>
        </div>

        {/* Live Salary Summary from GET /staff/{staff_id} */}
        {detail?.salary_summary && (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
                Joriy oy maosh hisob-kitobi
              </h3>
              <button
                type="button"
                onClick={() => navigate('payroll', { storeId: memberStore.id })}
                className="text-xs font-bold text-primary hover:underline cursor-pointer"
              >
                Payroll paneli
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3">
                <div className="text-[11px] text-outline dark:text-slate-400">Hisoblangan</div>
                <div className="text-sm font-bold text-on-surface dark:text-white tabular-nums mt-0.5">
                  {formatSum(detail.salary_summary.accrued_this_month)} so‘m
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 p-3">
                <div className="text-[11px] text-emerald-700 dark:text-emerald-300">To‘langan</div>
                <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
                  {formatSum(detail.salary_summary.paid_this_month)} so‘m
                </div>
              </div>
              <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 p-3">
                <div className="text-[11px] text-amber-800 dark:text-amber-300">Qoldiq</div>
                <div className="text-sm font-bold text-amber-800 dark:text-amber-300 tabular-nums mt-0.5">
                  {formatSum(detail.salary_summary.remaining_balance)} so‘m
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Detailed Operational KPIs from GET /staff/{staff_id} */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
              Operatsion ko‘rsatkichlar (KPI)
            </h3>
            {detailLoading && (
              <span className="text-[11px] text-primary font-semibold">Yuklanmoqda...</span>
            )}
          </div>
          <div className="divide-y divide-surface-container dark:divide-slate-800">
            {[
              {
                icon: 'point_of_sale',
                label: 'Oylik jami savdo',
                value: detail?.kpi ? `${formatSum(detail.kpi.total_sales_month)} so‘m` : '—',
              },
              {
                icon: 'receipt_long',
                label: 'POS cheklar soni',
                value: detail?.kpi ? `${formatSum(detail.kpi.pos_sales_count)} ta` : '—',
              },
              {
                icon: 'shopping_bag',
                label: 'Ishlangan onlayn buyurtmalar',
                value: detail?.kpi ? `${formatSum(detail.kpi.orders_processed)} ta` : '—',
              },
              {
                icon: 'analytics',
                label: 'O‘rtacha chek',
                value: detail?.kpi ? `${formatSum(detail.kpi.avg_check)} so‘m` : '—',
              },
              {
                icon: 'verified_user',
                label: 'Berilgan huquqlar',
                value: `${effectivePermissions.length} ta faol ruxsat`,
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

        {/* Interactive Notification Channels (PATCH /staff/{staff_id}) */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400 px-1">
            Xodim bildirishnoma kanallari
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                { key: 'push', label: 'Push xabarlar', icon: 'notifications_active' },
                { key: 'sms', label: 'SMS xabarnoma', icon: 'sms' },
                { key: 'telegram', label: 'Telegram bot', icon: 'send' },
              ] as const
            ).map((ch) => {
              const active = effectiveNotif[ch.key];
              return (
                <button
                  key={ch.key}
                  type="button"
                  disabled={notifBusy !== null}
                  onClick={() => void handleToggleNotif(ch.key)}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-60 ${
                    active
                      ? 'bg-secondary-container/50 border-primary/40 text-on-surface dark:text-white'
                      : 'bg-surface-container-low dark:bg-slate-800 border-transparent text-outline'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`material-symbols-outlined text-[18px] ${active ? 'text-primary' : 'text-outline'}`}>
                      {ch.icon}
                    </span>
                    <span className="text-xs font-bold truncate">{ch.label}</span>
                  </div>
                  <span
                    className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors shrink-0 ${
                      active ? 'bg-primary justify-end' : 'bg-surface-container-highest dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Permissions List */}
        {effectivePermissions.length > 0 && (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400 px-1">
              Faol vakolatlar ({effectivePermissions.length})
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {effectivePermissions.map((key) => (
                <span
                  key={key}
                  className="px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-medium text-on-surface dark:text-slate-200"
                >
                  {getPermissionLabelUz(key)}
                </span>
              ))}
            </div>
          </div>
        )}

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
                title: 'Huquqlar va rolni sozlash',
                subtitle: `${detail?.role?.name || member.customTitle || 'Xodim'} · ${effectivePermissions.length} ta ruxsat`,
                onClick: () => navigate('staff-roles', { staffId: member.id }),
              },
              {
                icon: 'tune',
                title: 'Oylik maosh va stavka sozlamalari',
                subtitle: `${formatSum(effectiveSalary)} so‘m · ${effectivePaymentDay ? `To‘lov kuni ${effectivePaymentDay}-sana` : mapSalaryTypeLabelUz(effectiveSalaryType)}`,
                onClick: () => navigate('salary-settings', { staffId: member.id }),
              },
              {
                icon: 'payments',
                title: 'Ish haqi to‘lovini rasmiylashtirish',
                subtitle: detail?.salary_summary
                  ? `To‘langan: ${formatSum(detail.salary_summary.paid_this_month)} / ${formatSum(detail.salary_summary.accrued_this_month)} so‘m`
                  : currentPayroll
                  ? `${currentPayroll.periodLabel}: ${formatSum(currentPayroll.paidAmount)} / ${formatSum(currentPayroll.baseSalary)} so‘m`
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
                icon: 'receipt_long',
                title: 'Maosh to‘lovlari tarixi',
                subtitle: 'Har bir to‘lovning sanasi, summasi va sababi',
                onClick: () =>
                  navigate('salary-payment-history', { storeId: memberStore.id, staffId: member.id }),
              },
              {
                icon: 'history_edu',
                title: 'Xodim harakatlari auditi',
                subtitle: 'POS savdolar, ombor va buyurtma amallari jurnali',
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
              onClick={() => void toggleStaffSuspended(member.id)}
              className={`h-11 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                effectiveSuspended
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-amber-100 hover:bg-amber-200 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                {effectiveSuspended ? 'lock_open' : 'pause_circle'}
              </span>
              <span>
                {effectiveSuspended ? 'Hisobni qayta faollashtirish' : 'Vaqtincha to‘xtatish'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTerminateModalOpen(true)}
              className="h-11 px-4 rounded-xl bg-error-container/70 hover:bg-error-container text-on-error-container text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">person_remove</span>
              <span>Faoliyatini to‘xtatish</span>
            </button>
          </div>
          <p className="text-[11px] text-outline dark:text-slate-400 leading-relaxed">
            Vaqtincha to‘xtatish vaqtida xodim POS kassaga kira olmaydi, ammo o‘tgan savdolar va audit tarixi to‘liq saqlanib qoladi.
          </p>
        </div>
      </div>

      {/* Suspend Confirmation Modal */}
      {terminateModalOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">warning</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Xodim faoliyatini to‘xtatish
                </h3>
                <p className="text-xs text-outline dark:text-slate-400 mt-0.5">
                  {member.fullName} ning ushbu filialga kirish huquqlari to‘xtatiladi.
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
                onClick={() => void handleConfirmTerminate()}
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
