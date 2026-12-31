import { formatDateShort } from '../utils/dateFormat';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { CardGridSkeleton } from '../components/Skeleton';
import { StaffAuditPanel } from '../components/staff/StaffAuditPanel';
import { StaffPaymentPanel } from '../components/staff/StaffPaymentPanel';
import { StaffSettingsPanel } from '../components/staff/StaffSettingsPanel';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { staffApi, StaffDetailDto, StaffTelegramLinkDto } from '../services/staffApi';
import { StaffInvitation, StaffMember } from '../types';
import {
  formatMonthLabelUz,
  getPermissionLabelUz,
  mapSalaryTypeLabelUz,
} from '../utils/staffHelpers';

type StaffListFilter = 'all' | 'active' | 'pending' | 'suspended';
type InspectorTab = 'overview' | 'settings' | 'payment' | 'audit';

export const StaffScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    selectStore,
    staffMembers,
    staffInvitations,
    staffLoading,
    staffError,
    staffSummary,
    payrollMonth,
    payrollRecords,
    payrollDashboard,
    refreshStaff,
    refreshPayroll,
    toggleStaffSuspended,
    updateStaffMember,
    removeStaffMember,
    approveStaffInvitation,
    cancelStaffInvitation,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [listFilter, setListFilter] = useState<StaffListFilter>('all');
  const [search, setSearch] = useState('');
  const [activeStaffId, setActiveStaffId] = useState<string>('');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('overview');

  // Live selected staff detail (GET /stores/{store_id}/staff/{staff_id})
  const [detail, setDetail] = useState<StaffDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [notifBusy, setNotifBusy] = useState<'push' | 'sms' | 'telegram' | null>(null);
  const [tgLinkData, setTgLinkData] = useState<StaffTelegramLinkDto | null>(null);
  const [tgLoading, setTgLoading] = useState(false);
  const [terminateModalOpen, setTerminateModalOpen] = useState(false);
  const [detailNonce, setDetailNonce] = useState(0);

  const inspectorRef = useRef<HTMLDivElement | null>(null);

  const storeStaff = useMemo(
    () => (store ? staffMembers.filter((m) => m.storeId === store.id) : []),
    [staffMembers, store?.id]
  );

  const storeInvitations = useMemo(
    () =>
      store
        ? staffInvitations.filter(
            (inv) =>
              inv.storeId === store.id &&
              (inv.status === 'pending_acceptance' || inv.status === 'accepted_awaiting_owner')
          )
        : [],
    [staffInvitations, store?.id]
  );

  // Keep activeStaffId synced with the currently selected store's staff list
  useEffect(() => {
    if (storeStaff.length === 0) {
      setActiveStaffId('');
      setDetail(null);
      setTgLinkData(null);
      return;
    }
    if (!storeStaff.some((m) => m.id === activeStaffId)) {
      setActiveStaffId(storeStaff[0].id);
      setTgLinkData(null);
    }
  }, [store?.id, storeStaff, activeStaffId]);

  const selectedMember: StaffMember | undefined = useMemo(
    () => storeStaff.find((m) => m.id === activeStaffId) || storeStaff[0],
    [storeStaff, activeStaffId]
  );

  // Fetch detailed staff profile (KPI + salary_summary + notifications) whenever selected staff changes
  useEffect(() => {
    if (!store || !selectedMember) {
      setDetail(null);
      return;
    }
    const staffIdNum = Number(selectedMember.id);
    if (!Number.isFinite(staffIdNum) || staffIdNum <= 0) return;

    let cancelled = false;
    setDetailLoading(true);
    setTgLinkData(null);

    staffApi
      .getStaffDetail(store.id, staffIdNum)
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
  }, [store?.id, selectedMember?.id, detailNonce]);

  const activeCount = staffSummary?.activeCount ?? storeStaff.filter((m) => !m.suspended).length;
  const suspendedCount = storeStaff.filter((m) => m.suspended).length;
  const totalStaffCount = staffSummary?.totalStaff ?? storeStaff.length + storeInvitations.length;
  const pendingInvitesCount = staffSummary?.pendingInvitations ?? storeInvitations.length;
  const totalPayrollFund =
    payrollDashboard && payrollDashboard.total_accrued > 0
      ? payrollDashboard.total_accrued
      : storeStaff.reduce((acc, s) => acc + (s.monthlySalary || 0), 0);
  const totalPaidFund = payrollDashboard?.total_paid ?? 0;
  const totalRemainingFund =
    payrollDashboard?.total_remaining ?? Math.max(0, totalPayrollFund - totalPaidFund);

  const query = search.trim().toLowerCase();

  const filteredStaff = useMemo(() => {
    if (listFilter === 'pending') return [];
    return storeStaff.filter((m) => {
      if (listFilter === 'active' && m.suspended) return false;
      if (listFilter === 'suspended' && !m.suspended) return false;
      if (!query) return true;
      return (
        m.fullName.toLowerCase().includes(query) ||
        m.phone.toLowerCase().includes(query) ||
        (m.customTitle || '').toLowerCase().includes(query)
      );
    });
  }, [storeStaff, listFilter, query]);

  const filteredInvites = useMemo(() => {
    if (listFilter === 'active' || listFilter === 'suspended') return [];
    return storeInvitations.filter((inv) => {
      if (!query) return true;
      return (
        inv.fullName.toLowerCase().includes(query) ||
        inv.phone.toLowerCase().includes(query) ||
        inv.customTitle.toLowerCase().includes(query)
      );
    });
  }, [storeInvitations, listFilter, query]);

  const getInitials = (name: string) =>
    (name || 'X')
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  const selectMemberWithTab = (memberId: string, tab: InspectorTab, scrollOnMobile = false) => {
    setActiveStaffId(memberId);
    setInspectorTab(tab);
    if (scrollOnMobile && typeof window !== 'undefined' && window.innerWidth < 1280) {
      setTimeout(() => {
        inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  };

  const handleStoreChange = (nextStoreId: string) => {
    selectStore(nextStoreId);
    setActiveStaffId('');
    setDetail(null);
    setTgLinkData(null);
  };

  const handleRefreshAll = () => {
    if (!store) return;
    void refreshStaff(store.id);
    void refreshPayroll(payrollMonth, store.id);
    setDetailNonce((n) => n + 1);
  };

  const effectiveNotif = detail?.notifications ??
    selectedMember?.notifications ?? { push: false, sms: false, telegram: false };
  const effectivePermissions =
    detail?.permissions ?? selectedMember?.permissionKeys ?? selectedMember?.permissions ?? [];
  const effectiveSuspended =
    (detail?.status ? detail.status === 'suspended' : selectedMember?.suspended) ?? false;
  const effectiveJoined = detail?.joined_at
    ? formatDateShort(detail.joined_at)
    : selectedMember?.joinedLabel || '—';

  const handleToggleNotif = async (channel: 'push' | 'sms' | 'telegram') => {
    if (!selectedMember || notifBusy) return;
    setNotifBusy(channel);
    const nextVal = !effectiveNotif[channel];
    const ok = await updateStaffMember(
      selectedMember.id,
      channel === 'push'
        ? { receivePushNotification: nextVal }
        : channel === 'sms'
        ? { receiveSms: nextVal }
        : { receiveBotNotification: nextVal }
    );
    if (ok && detail) {
      setDetail({
        ...detail,
        notifications: { ...effectiveNotif, [channel]: nextVal },
      });
    }
    setNotifBusy(null);
  };

  const handleGenerateTelegramLink = async () => {
    if (!store || !selectedMember) return;
    setTgLoading(true);
    try {
      const res = await staffApi.generateTelegramLink(store.id, Number(selectedMember.id));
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
    if (!selectedMember) return;
    setTerminateModalOpen(false);
    await removeStaffMember(selectedMember.id);
    setActiveStaffId('');
    setDetail(null);
  };

  if (!store) {
    return (
      <AppShell mode="stack" title="Xodimlar">
        <CardGridSkeleton count={4} />
      </AppShell>
    );
  }

  return (
    <AppShell
      mode="stack"
      title="Xodimlar"
      rightAction={
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Yangilash"
            onClick={handleRefreshAll}
            className="w-9 h-9 rounded-lg border border-surface-container dark:border-slate-700 bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 hover:text-primary flex items-center justify-center cursor-pointer"
          >
            <span
              className={`material-symbols-outlined text-[18px] ${
                staffLoading ? 'animate-spin' : ''
              }`}
            >
              refresh
            </span>
          </button>
          <button
            type="button"
            onClick={() => navigate('staff-invite', { storeId: store.id })}
            className="h-9 px-4 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px]">person_add</span>
            <span>Xodim taklif qilish</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-16">
        {/* Store Selector Bar + Summary Metrics */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl border border-surface-container dark:border-slate-800 p-4 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <label
                htmlFor="staff-store-selector"
                className="text-xs font-semibold text-outline dark:text-slate-400 whitespace-nowrap"
              >
                Filialni tanlang:
              </label>
              <div className="relative min-w-[240px]">
                <select
                  id="staff-store-selector"
                  aria-label="Xodimlar uchun filialni tanlash"
                  value={store.id}
                  onChange={(e) => handleStoreChange(e.target.value)}
                  className="w-full h-10 pl-3 pr-9 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm font-bold text-on-surface dark:text-white appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/40"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <span className="material-symbols-outlined text-[18px] text-outline absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  expand_more
                </span>
              </div>
            </div>

            <div className="text-xs text-outline dark:text-slate-400 tabular-nums">
              Hisob-kitob davri:{' '}
              <strong className="text-on-surface dark:text-white">
                {formatMonthLabelUz(payrollMonth)}
              </strong>
            </div>
          </div>

          {/* 4-Column Flat Metrics Row */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-surface-container dark:border-slate-800">
            <div>
              <div className="text-xs text-outline dark:text-slate-400">Jami shtat</div>
              <div className="text-xl font-bold text-on-surface dark:text-white tabular-nums mt-0.5">
                {totalStaffCount}{' '}
                <span className="text-xs font-normal text-outline">nafar</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-outline dark:text-slate-400">Faol xodimlar</div>
              <div className="text-xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                {activeCount}{' '}
                <span className="text-xs font-normal text-outline">
                  / {staffSummary?.registeredCount ?? storeStaff.length} ro‘yxatda
                </span>
              </div>
            </div>
            <div>
              <div className="text-xs text-outline dark:text-slate-400">Kutilayotgan takliflar</div>
              <div className="text-xl font-bold text-on-surface dark:text-white tabular-nums mt-0.5">
                {pendingInvitesCount}{' '}
                <span className="text-xs font-normal text-outline">ta</span>
              </div>
            </div>
            <div>
              <div className="text-xs text-outline dark:text-slate-400">Oylik maosh fondi</div>
              <div className="text-xl font-bold text-on-surface dark:text-white tabular-nums mt-0.5 truncate">
                {formatSum(totalPayrollFund)}{' '}
                <span className="text-xs font-normal text-outline">so‘m</span>
              </div>
              <div className="text-[11px] text-outline dark:text-slate-400 tabular-nums">
                To‘langan: {formatSum(totalPaidFund)} · Qoldiq: {formatSum(totalRemainingFund)}
              </div>
            </div>
          </div>
        </div>

        {/* Error Notice */}
        {staffError && (
          <div className="rounded-xl bg-error-container/60 dark:bg-red-950/40 border border-error/25 p-3.5 flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-on-error-container dark:text-red-200">
              {staffError}
            </span>
            <button
              type="button"
              onClick={handleRefreshAll}
              className="px-3 py-1.5 rounded-lg bg-error text-on-error text-xs font-bold shrink-0 cursor-pointer"
            >
              Qayta urinish
            </button>
          </div>
        )}

        {/* MASTER-DETAIL UNIFIED WORKSPACE */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* LEFT PANE: STAFF LIST & INVITATIONS */}
          <div className="xl:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-xl border border-surface-container dark:border-slate-800 overflow-hidden">
            {/* Search & Segmented Filter */}
            <div className="p-3.5 border-b border-surface-container dark:border-slate-800 space-y-2.5">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-outline">
                  search
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Xodim ismi, telefon yoki rol..."
                  className="w-full h-10 pl-9 pr-8 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-xs text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Tozalash"
                    onClick={() => setSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">close</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-surface-container-low dark:bg-slate-800 overflow-x-auto no-scrollbar">
                {(
                  [
                    { key: 'all', label: `Barchasi (${storeStaff.length + storeInvitations.length})` },
                    { key: 'active', label: `Faol (${storeStaff.filter((m) => !m.suspended).length})` },
                    { key: 'pending', label: `Takliflar (${storeInvitations.length})` },
                    ...(suspendedCount > 0
                      ? [{ key: 'suspended' as const, label: `To‘xtatilgan (${suspendedCount})` }]
                      : []),
                  ] as const
                ).map((t) => {
                  const active = listFilter === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setListFilter(t.key)}
                      className={`px-2.5 h-8 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                          : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface'
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Staff List Content */}
            {staffLoading && storeStaff.length === 0 && storeInvitations.length === 0 ? (
              <div className="p-4 space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 rounded-xl skeleton-shimmer" />
                ))}
              </div>
            ) : (
              <div className="divide-y divide-surface-container dark:divide-slate-800">
                {/* Registered Staff Items */}
                {filteredStaff.map((member) => {
                  const isSelected = selectedMember?.id === member.id;
                  const payrollRow = payrollRecords.find((r) => r.staffId === member.id);
                  const remainingAmt = payrollRow?.remainingAmount ?? 0;

                  return (
                    <div
                      key={member.id}
                      onClick={() => selectMemberWithTab(member.id, inspectorTab, true)}
                      className={`p-3.5 transition-colors cursor-pointer space-y-2.5 ${
                        isSelected
                          ? 'bg-primary/[0.06] dark:bg-primary/15'
                          : 'hover:bg-surface-container-low/70 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-full font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden ${
                              isSelected
                                ? 'bg-primary text-on-primary'
                                : 'bg-secondary-container text-primary'
                            }`}
                          >
                            {member.avatarUrl ? (
                              <img
                                src={member.avatarUrl}
                                alt={member.fullName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              getInitials(member.fullName)
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                              {member.fullName}
                            </div>
                            <div className="text-xs text-outline dark:text-slate-400 truncate tabular-nums">
                              {member.customTitle || 'Xodim'} · {member.phone}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`text-[11px] font-bold shrink-0 ${
                            member.suspended
                              ? 'text-error'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {member.suspended ? 'To‘xtatilgan' : 'Faol'}
                        </span>
                      </div>

                      {/* Salary & Current Month Balance */}
                      <div className="flex items-center justify-between gap-2 text-xs pl-[52px]">
                        <div className="min-w-0">
                          <span className="font-bold text-on-surface dark:text-white tabular-nums">
                            {member.monthlySalary > 0
                              ? `${formatSum(member.monthlySalary)} so‘m`
                              : mapSalaryTypeLabelUz(member.salaryType)}
                          </span>
                          <span className="text-outline dark:text-slate-400">
                            {member.monthlySalary > 0
                              ? ` · ${mapSalaryTypeLabelUz(member.salaryType)}`
                              : ''}
                            {member.paymentDay ? ` · ${member.paymentDay}-kun` : ''}
                          </span>
                        </div>
                        {payrollRow && remainingAmt > 0 && (
                          <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                            Qoldiq: {formatSum(remainingAmt)}
                          </span>
                        )}
                      </div>

                      {/* Per-Staff Direct Action Buttons (Settings / Pay / Audit) */}
                      <div
                        className="flex items-center gap-1.5 pl-[52px]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => selectMemberWithTab(member.id, 'settings', true)}
                          className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            isSelected && inspectorTab === 'settings'
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-surface-container'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]">settings</span>
                          <span>Sozlamalar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => selectMemberWithTab(member.id, 'payment', true)}
                          className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            isSelected && inspectorTab === 'payment'
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-surface-container'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]">payments</span>
                          <span>To‘lash</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => selectMemberWithTab(member.id, 'audit', true)}
                          className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            isSelected && inspectorTab === 'audit'
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-surface-container'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]">history</span>
                          <span>Audit</span>
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Pending Invitations Section */}
                {filteredInvites.length > 0 && (
                  <div className="bg-surface-container-low/40 dark:bg-slate-800/30">
                    <div className="px-3.5 py-2 text-[11px] font-bold text-outline dark:text-slate-400 border-b border-surface-container dark:border-slate-800">
                      Kutilayotgan takliflar ({filteredInvites.length})
                    </div>
                    <div className="divide-y divide-surface-container dark:divide-slate-800">
                      {filteredInvites.map((inv: StaffInvitation) => {
                        const awaitingOwner = inv.status === 'accepted_awaiting_owner';
                        return (
                          <div key={inv.id} className="p-3.5 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                                  {inv.fullName}
                                </div>
                                <div className="text-xs text-outline dark:text-slate-400 tabular-nums">
                                  {inv.customTitle} · {inv.phone} · {inv.invitedAtLabel}
                                </div>
                              </div>
                              <span
                                className={`text-[11px] font-bold shrink-0 ${
                                  awaitingOwner
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-blue-700 dark:text-blue-400'
                                }`}
                              >
                                {awaitingOwner ? 'Tasdiq kutmoqda' : 'Taklif yuborilgan'}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              {awaitingOwner && (
                                <button
                                  type="button"
                                  onClick={() => void approveStaffInvitation(inv.id)}
                                  className="h-8 px-3 rounded-lg bg-primary text-on-primary text-xs font-bold cursor-pointer"
                                >
                                  Tasdiqlash
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => navigate('staff-invitation', { invitationId: inv.id })}
                                className="h-8 px-3 rounded-lg bg-surface-container-lowest dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-xs font-semibold text-on-surface dark:text-white cursor-pointer"
                              >
                                Tafsilotlar
                              </button>
                              <button
                                type="button"
                                onClick={() => void cancelStaffInvitation(inv.id)}
                                className="h-8 px-3 rounded-lg bg-error-container/70 hover:bg-error-container text-on-error-container text-xs font-semibold cursor-pointer"
                              >
                                Bekor qilish
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Empty List State */}
                {filteredStaff.length === 0 && filteredInvites.length === 0 && (
                  <div className="p-8 text-center space-y-3">
                    <span className="material-symbols-outlined text-[32px] text-outline">
                      group_off
                    </span>
                    <div className="text-sm font-bold text-on-surface dark:text-white">
                      Xodimlar topilmadi
                    </div>
                    <p className="text-xs text-outline dark:text-slate-400">
                      Ushbu filialga yangi xodim taklif qiling yoki qidiruv so‘zini o‘zgartiring.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('staff-invite', { storeId: store.id })}
                      className="h-9 px-4 rounded-lg bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">person_add</span>
                      <span>Xodim taklif qilish</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT PANE: SELECTED STAFF UNIFIED WORKSPACE */}
          <div
            ref={inspectorRef}
            className="xl:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-xl border border-surface-container dark:border-slate-800 overflow-hidden"
          >
            {!selectedMember ? (
              <div className="p-10 text-center space-y-3">
                <span className="material-symbols-outlined text-[36px] text-outline">
                  badge
                </span>
                <div className="text-sm font-bold text-on-surface dark:text-white">
                  Boshqarish uchun xodimni tanlang
                </div>
                <p className="text-xs text-outline dark:text-slate-400 max-w-sm mx-auto">
                  Chap ro‘yxatdan xodimni tanlang — uning vakolatlari, maosh sozlamalari, oylik to‘lovi va faoliyat audit loglari shu yerda ochiladi.
                </p>
              </div>
            ) : (
              <div>
                {/* Selected Staff Header */}
                <div className="p-4 sm:p-5 border-b border-surface-container dark:border-slate-800 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-full bg-primary text-on-primary text-base font-bold flex items-center justify-center shrink-0 overflow-hidden">
                        {selectedMember.avatarUrl ? (
                          <img
                            src={selectedMember.avatarUrl}
                            alt={selectedMember.fullName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getInitials(selectedMember.fullName)
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-on-surface dark:text-white truncate">
                          {detail?.full_name || selectedMember.fullName}
                        </h3>
                        <div className="text-xs text-outline dark:text-slate-400 flex items-center gap-1.5 flex-wrap tabular-nums">
                          <span className="font-semibold text-primary">
                            {detail?.role?.name || selectedMember.customTitle}
                          </span>
                          <span>·</span>
                          <span>{detail?.phone || selectedMember.phone}</span>
                          <span>·</span>
                          <span>Qo‘shilgan: {effectiveJoined}</span>
                        </div>
                      </div>
                    </div>

                    {/* Quick Staff Actions */}
                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <button
                        type="button"
                        disabled={tgLoading}
                        onClick={() => void handleGenerateTelegramLink()}
                        className="h-9 px-3 rounded-lg border border-surface-container dark:border-slate-700 bg-surface-container-low dark:bg-slate-800 hover:border-primary/40 text-xs font-semibold text-on-surface dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px] text-sky-500">
                          send
                        </span>
                        <span>{tgLoading ? '...' : 'Telegram bot'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleStaffSuspended(selectedMember.id)}
                        className={`h-9 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                          effectiveSuspended
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border border-surface-container dark:border-slate-700 bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200'
                        }`}
                      >
                        {effectiveSuspended ? 'Faollashtirish' : 'To‘xtatish'}
                      </button>
                      <button
                        type="button"
                        aria-label="Xodimni o‘chirish"
                        onClick={() => setTerminateModalOpen(true)}
                        className="w-9 h-9 rounded-lg border border-error/25 bg-error-container/40 hover:bg-error-container text-error flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">person_remove</span>
                      </button>
                    </div>
                  </div>

                  {/* One-Time Telegram Bot Link Output */}
                  {tgLinkData && (
                    <div className="rounded-xl border border-sky-200 dark:border-sky-800/60 bg-sky-50/70 dark:bg-sky-950/30 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-sky-900 dark:text-sky-200">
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
                        <code className="flex-1 text-xs bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-lg font-mono text-on-surface dark:text-white truncate">
                          {tgLinkData.link}
                        </code>
                        <button
                          type="button"
                          onClick={() => void handleCopy(tgLinkData.link, 'Havola')}
                          className="h-8 px-3 rounded-lg bg-sky-600 text-white text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Nusxalash
                        </button>
                      </div>
                      <div className="text-[11px] text-sky-800 dark:text-sky-300 flex items-center justify-between">
                        <span>
                          Kod: <strong className="font-mono">{tgLinkData.code}</strong>
                        </span>
                        <span>Muddati: {formatDateShort(tgLinkData.expires_at)}</span>
                      </div>
                    </div>
                  )}

                  {/* Inspector Tabs */}
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-surface-container-low dark:bg-slate-800 overflow-x-auto no-scrollbar">
                    {(
                      [
                        { key: 'overview', label: 'Umumiy & KPI', icon: 'dashboard' },
                        { key: 'settings', label: 'Sozlamalar', icon: 'settings' },
                        { key: 'payment', label: 'To‘lov qilish', icon: 'payments' },
                        { key: 'audit', label: 'Audit loglar', icon: 'history' },
                      ] as const
                    ).map((tab) => {
                      const active = inspectorTab === tab.key;
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setInspectorTab(tab.key)}
                          className={`flex-1 min-w-fit h-9 px-3 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                            active
                              ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                              : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]">{tab.icon}</span>
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inspector Tab Body */}
                <div className="p-4 sm:p-5">
                  {inspectorTab === 'overview' && (
                    <div className="space-y-5">
                      {/* Salary & Current Month Summary */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3">
                          <div className="text-[11px] text-outline dark:text-slate-400">
                            Hisoblangan ({formatMonthLabelUz(payrollMonth)})
                          </div>
                          <div className="text-base font-bold text-on-surface dark:text-white tabular-nums mt-0.5">
                            {formatSum(
                              detail?.salary_summary?.accrued_this_month ??
                                selectedMember.monthlySalary
                            )}{' '}
                            so‘m
                          </div>
                          <div className="text-[11px] text-outline dark:text-slate-400">
                            {mapSalaryTypeLabelUz(detail?.salary_type ?? selectedMember.salaryType)}
                            {selectedMember.paymentDay
                              ? ` · Har oy ${selectedMember.paymentDay}-kun`
                              : ''}
                          </div>
                        </div>

                        <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 p-3">
                          <div className="text-[11px] text-emerald-800 dark:text-emerald-300">
                            To‘langan
                          </div>
                          <div className="text-base font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
                            {formatSum(detail?.salary_summary?.paid_this_month ?? 0)} so‘m
                          </div>
                          <button
                            type="button"
                            onClick={() => setInspectorTab('payment')}
                            className="text-[11px] font-semibold text-primary hover:underline mt-0.5 cursor-pointer"
                          >
                            To‘lov kiritish
                          </button>
                        </div>

                        <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 p-3">
                          <div className="text-[11px] text-amber-800 dark:text-amber-300">
                            Qolgan balans
                          </div>
                          <div className="text-base font-bold text-amber-800 dark:text-amber-300 tabular-nums mt-0.5">
                            {formatSum(detail?.salary_summary?.remaining_balance ?? 0)} so‘m
                          </div>
                          <button
                            type="button"
                            onClick={() => setInspectorTab('settings')}
                            className="text-[11px] font-semibold text-primary hover:underline mt-0.5 cursor-pointer"
                          >
                            Maoshni sozlash
                          </button>
                        </div>
                      </div>

                      {/* Operational KPI Table */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-on-surface dark:text-white">
                            Operatsion ko‘rsatkichlar (KPI)
                          </h4>
                          {detailLoading && (
                            <span className="text-xs text-primary font-semibold">Yuklanmoqda...</span>
                          )}
                        </div>
                        <div className="divide-y divide-surface-container dark:divide-slate-800 border border-surface-container dark:border-slate-800 rounded-xl">
                          {[
                            {
                              label: 'Oylik jami savdo',
                              value: detail?.kpi
                                ? `${formatSum(detail.kpi.total_sales_month)} so‘m`
                                : '—',
                            },
                            {
                              label: 'POS cheklar soni',
                              value: detail?.kpi ? `${formatSum(detail.kpi.pos_sales_count)} ta` : '—',
                            },
                            {
                              label: 'Ishlangan onlayn buyurtmalar',
                              value: detail?.kpi
                                ? `${formatSum(detail.kpi.orders_processed)} ta`
                                : '—',
                            },
                            {
                              label: 'O‘rtacha chek',
                              value: detail?.kpi ? `${formatSum(detail.kpi.avg_check)} so‘m` : '—',
                            },
                            {
                              label: 'Faol tizim ruxsatlari',
                              value: `${effectivePermissions.length} ta`,
                            },
                          ].map((row) => (
                            <div
                              key={row.label}
                              className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                            >
                              <span className="text-outline dark:text-slate-400">{row.label}</span>
                              <span className="font-bold text-on-surface dark:text-white tabular-nums">
                                {row.value}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Active Permissions Summary */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-on-surface dark:text-white">
                            Biriktirilgan ruxsatlar
                          </h4>
                          <button
                            type="button"
                            onClick={() => setInspectorTab('settings')}
                            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                          >
                            Tahrirlash
                          </button>
                        </div>
                        {effectivePermissions.length === 0 ? (
                          <div className="text-xs text-outline dark:text-slate-400">
                            Ruxsatlar biriktirilmagan.
                          </div>
                        ) : (
                          <div className="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed">
                            {effectivePermissions.map((p) => getPermissionLabelUz(p)).join(' · ')}
                          </div>
                        )}
                      </div>

                      {/* Interactive Notification Channels */}
                      <div className="space-y-2 pt-2 border-t border-surface-container dark:border-slate-800">
                        <h4 className="text-xs font-bold text-on-surface dark:text-white">
                          Bildirishnoma kanallari
                        </h4>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                                className={`h-10 px-3 rounded-lg border flex items-center justify-between gap-2 text-xs font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-primary/10 border-primary/40 text-primary'
                                    : 'bg-surface-container-low dark:bg-slate-800 border-surface-container dark:border-slate-700 text-outline dark:text-slate-400'
                                }`}
                              >
                                <span className="inline-flex items-center gap-1.5 truncate">
                                  <span className="material-symbols-outlined text-[16px]">
                                    {ch.icon}
                                  </span>
                                  <span className="truncate">{ch.label}</span>
                                </span>
                                <span className="text-[11px] font-bold shrink-0">
                                  {notifBusy === ch.key ? '...' : active ? 'Yoqilgan' : 'O‘chiq'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {inspectorTab === 'settings' && (
                    <StaffSettingsPanel
                      storeId={store.id}
                      member={selectedMember}
                      onUpdated={() => {
                        setDetailNonce((n) => n + 1);
                        void refreshPayroll(payrollMonth, store.id);
                      }}
                    />
                  )}

                  {inspectorTab === 'payment' && (
                    <StaffPaymentPanel
                      member={selectedMember}
                      onPaid={() => setDetailNonce((n) => n + 1)}
                    />
                  )}

                  {inspectorTab === 'audit' && (
                    <StaffAuditPanel storeId={store.id} member={selectedMember} />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Staff Confirmation Modal */}
      {terminateModalOpen && selectedMember && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 space-y-4">
            <h3 className="text-base font-bold text-on-surface dark:text-white">
              Xodimni filialdan o‘chirasizmi?
            </h3>
            <p className="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed">
              <strong>{selectedMember.fullName}</strong> ushbu filial ro‘yxatidan chiqariladi va
              tizimga kirish huquqi bekor qilinadi.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setTerminateModalOpen(false)}
                className="h-10 rounded-lg bg-surface-container dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmTerminate()}
                className="h-10 rounded-lg bg-error text-on-error text-xs font-bold cursor-pointer"
              >
                Ha, o‘chirish
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
