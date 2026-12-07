import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { CardGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { StaffInvitation, StaffMember, StaffRole } from '../types';

type StaffFilterTab = 'all' | 'active' | 'pending' | 'cashiers' | 'management';

const ROLE_META: Record<StaffRole, { label: string; cls: string }> = {
  manager: {
    label: 'Menejer',
    cls: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300',
  },
  cashier: {
    label: 'Kassir',
    cls: 'bg-secondary-container text-on-secondary-container',
  },
  chef: {
    label: 'Buyurtma / Oshpaz',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  packer: {
    label: 'Omborchi / Qadoq',
    cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  },
};

export const StaffScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    staffInvitations,
    payrollRecords,
    toggleStaffShift,
    approveStaffInvitation,
    resendStaffInvitation,
    navigate,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [activeTab, setActiveTab] = useState<StaffFilterTab>('all');
  const [search, setSearch] = useState('');
  const [tabLoading, setTabLoading] = useState(false);

  const handleTabChange = (tab: StaffFilterTab) => {
    if (tab === activeTab) return;
    setTabLoading(true);
    setActiveTab(tab);
    window.setTimeout(() => setTabLoading(false), 160);
  };

  const storeStaff = useMemo(
    () => staffMembers.filter((m) => m.storeId === store.id),
    [staffMembers, store.id]
  );

  const storeInvitations = useMemo(
    () =>
      staffInvitations.filter(
        (inv) =>
          inv.storeId === store.id &&
          (inv.status === 'pending_acceptance' || inv.status === 'accepted_awaiting_owner')
      ),
    [staffInvitations, store.id]
  );

  const awaitingOwnerInvites = useMemo(
    () => storeInvitations.filter((inv) => inv.status === 'accepted_awaiting_owner'),
    [storeInvitations]
  );

  const pendingAcceptanceInvites = useMemo(
    () => storeInvitations.filter((inv) => inv.status === 'pending_acceptance'),
    [storeInvitations]
  );

  const activeCount = storeStaff.filter((m) => !m.suspended).length;
  const onShiftCount = storeStaff.filter((m) => m.onShift && !m.suspended).length;
  const totalPayrollFund = storeStaff.reduce((acc, s) => acc + s.monthlySalary, 0);

  const query = search.trim().toLowerCase();

  const filteredInvites = useMemo(() => {
    if (activeTab === 'active' || activeTab === 'cashiers' || activeTab === 'management') {
      return [];
    }
    return storeInvitations.filter((inv) => {
      if (!query) return true;
      return (
        inv.fullName.toLowerCase().includes(query) ||
        inv.phone.toLowerCase().includes(query) ||
        inv.customTitle.toLowerCase().includes(query)
      );
    });
  }, [storeInvitations, activeTab, query]);

  const filteredStaff = useMemo(() => {
    if (activeTab === 'pending') return [];
    return storeStaff.filter((m) => {
      if (activeTab === 'active' && m.suspended) return false;
      if (activeTab === 'cashiers' && m.role !== 'cashier') return false;
      if (activeTab === 'management' && m.role !== 'manager') return false;
      if (!query) return true;
      return (
        m.fullName.toLowerCase().includes(query) ||
        m.phone.toLowerCase().includes(query) ||
        (m.customTitle || '').toLowerCase().includes(query)
      );
    });
  }, [storeStaff, activeTab, query]);

  const filterTabs: { key: StaffFilterTab; label: string; count?: number }[] = [
    { key: 'all', label: 'Barchasi', count: storeStaff.length + storeInvitations.length },
    { key: 'active', label: 'Faol', count: activeCount },
    { key: 'pending', label: 'Taklif kutilmoqda', count: storeInvitations.length },
    { key: 'cashiers', label: 'Kassirlar' },
    { key: 'management', label: 'Boshqaruv' },
  ];

  const getInitials = (name: string) =>
    name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  return (
    <AppShell
      mode="stack"
      title="Filial Xodimlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold tabular-nums">
          {storeStaff.length} faol
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => navigate('staff-invite', { storeId: store.id })}
          className="px-3.5 h-9 rounded-full bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">person_add</span>
          <span>+ Taklif qilish</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-12">
        {/* Sub-header context strip */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-outline dark:text-slate-400">
            <span className="material-symbols-outlined text-[17px] text-primary">storefront</span>
            <span className="font-semibold text-on-surface dark:text-white">{store.name}</span>
            <span>·</span>
            <span>{store.branchId}</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            {onShiftCount} nafar hozir smenada
          </span>
        </div>

        {/* 2x2 KPI Bento Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">groups</span>
              </div>
              <span className="text-[11px] font-semibold text-outline dark:text-slate-400">
                Jami shtat
              </span>
            </div>
            <div className="text-2xl font-bold text-on-surface dark:text-white tabular-nums">
              {storeStaff.length} <span className="text-xs font-normal text-outline">nafar</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">verified_user</span>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Faol
              </span>
            </div>
            <div className="text-2xl font-bold text-primary tabular-nums">
              {activeCount} <span className="text-xs font-normal text-outline">({onShiftCount} smenada)</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">hourglass_top</span>
              </div>
              {awaitingOwnerInvites.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                  Tasdiq kutmoqda
                </span>
              )}
            </div>
            <div className="text-2xl font-bold text-on-surface dark:text-white tabular-nums">
              {storeInvitations.length} <span className="text-xs font-normal text-outline">taklif</span>
            </div>
          </div>

          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <div className="w-8 h-8 rounded-lg bg-secondary-container/70 text-on-secondary-container flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">payments</span>
              </div>
              <span className="text-[11px] font-semibold text-outline dark:text-slate-400">
                Oylik fond
              </span>
            </div>
            <div className="text-xl font-bold text-on-surface dark:text-white tabular-nums truncate">
              {formatSum(totalPayrollFund)} <span className="text-xs font-normal text-outline">so‘m</span>
            </div>
          </div>
        </div>

        {/* HR & Payroll Quick Hub */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { screen: 'payroll' as const, label: 'Ish haqi (Payroll)', icon: 'payments' },
            { screen: 'staff-roles' as const, label: 'Vakolatlar matritsasi', icon: 'admin_panel_settings' },
            { screen: 'custom-role-editor' as const, label: 'Maxsus rol', icon: 'add_moderator' },
            { screen: 'staff-audit' as const, label: 'Faoliyat auditi', icon: 'fact_check' },
          ].map((item) => (
            <button
              key={item.screen}
              type="button"
              onClick={() => navigate(item.screen, { storeId: store.id })}
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/70 dark:border-slate-800 hover:border-primary/40 text-xs font-semibold text-on-surface dark:text-white transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>

        {/* Search & Filter Tabs */}
        <div className="space-y-2.5">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Xodim ismi, telefon raqami yoki lavozim bo‘yicha qidirish..."
              className="w-full h-11 pl-10 pr-9 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-sm text-on-surface dark:text-white border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {search && (
              <button
                type="button"
                aria-label="Qidiruvni tozalash"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-outline hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {filterTabs.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTabChange(tab.key)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800 hover:border-primary/40'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-surface-container dark:bg-slate-800 text-outline dark:text-slate-400'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Feed Content with Skeleton Loading */}
        {tabLoading ? (
          <CardGridSkeleton count={4} />
        ) : (
          <div className="space-y-5">
            {/* Pending Invitations & Awaiting Owner Approvals */}
            {filteredInvites.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
                    Kutilayotgan takliflar va tasdiqlar ({filteredInvites.length})
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredInvites.map((inv: StaffInvitation) => {
                    const isAwaitingOwner = inv.status === 'accepted_awaiting_owner';
                    return (
                      <div
                        key={inv.id}
                        className={`rounded-2xl p-4 shadow-sm border space-y-3 transition-colors ${
                          isAwaitingOwner
                            ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/60'
                            : 'bg-blue-50/60 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-11 h-11 rounded-full font-bold flex items-center justify-center shrink-0 ${
                                isAwaitingOwner
                                  ? 'bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200'
                                  : 'bg-blue-200/80 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200'
                              }`}
                            >
                              {getInitials(inv.fullName)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-sm font-bold text-on-surface dark:text-white truncate">
                                  {inv.fullName}
                                </h4>
                                <span className="text-[11px] font-mono text-outline">
                                  {inv.code}
                                </span>
                              </div>
                              <div className="text-xs text-on-surface-variant dark:text-slate-300 mt-0.5">
                                {inv.customTitle} · <span className="tabular-nums">{inv.phone}</span>
                              </div>
                            </div>
                          </div>

                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 inline-flex items-center gap-1 ${
                              isAwaitingOwner
                                ? 'bg-amber-200 text-amber-950 dark:bg-amber-900/80 dark:text-amber-200'
                                : 'bg-blue-100 text-blue-900 dark:bg-blue-900/80 dark:text-blue-200'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[13px]">
                              {isAwaitingOwner ? 'hourglass_top' : 'mark_email_unread'}
                            </span>
                            {isAwaitingOwner ? 'Tasdiq kutmoqda' : 'Taklif yuborilgan'}
                          </span>
                        </div>

                        <div className="rounded-xl bg-surface-container-lowest/90 dark:bg-slate-900/80 p-3 text-xs flex items-center justify-between gap-2">
                          <div>
                            <div className="text-outline dark:text-slate-400">Taklif maoshi</div>
                            <div className="font-bold text-on-surface dark:text-white tabular-nums">
                              {formatSum(inv.monthlySalary)} so‘m
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-outline dark:text-slate-400">Ish boshlash</div>
                            <div className="font-semibold text-on-surface dark:text-white">
                              {inv.startDateLabel}
                            </div>
                          </div>
                        </div>

                        {isAwaitingOwner ? (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                navigate('staff-invitation', { invitationId: inv.id })
                              }
                              className="h-9 rounded-xl bg-surface-container-lowest dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white border border-surface-container dark:border-slate-700 hover:bg-surface-container-low cursor-pointer"
                            >
                              Ko‘rish
                            </button>
                            <button
                              type="button"
                              onClick={() => approveStaffInvitation(inv.id)}
                              className="h-9 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                check_circle
                              </span>
                              <span>Tasdiqlash</span>
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                navigate('staff-invitation', { invitationId: inv.id })
                              }
                              className="h-9 rounded-xl bg-surface-container-lowest dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white border border-surface-container dark:border-slate-700 hover:bg-surface-container-low cursor-pointer"
                            >
                              Taklif tafsilotlari
                            </button>
                            <button
                              type="button"
                              onClick={() => resendStaffInvitation(inv.id)}
                              className="h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <span className="material-symbols-outlined text-[15px]">sms</span>
                              <span>Qayta yuborish</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Active Staff Cards */}
            {filteredStaff.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
                    Tasdiqlangan xodimlar ({filteredStaff.length})
                  </h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredStaff.map((member: StaffMember) => {
                    const roleMeta = ROLE_META[member.role];
                    const initials = getInitials(member.fullName);
                    return (
                      <div
                        key={member.id}
                        className={`bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3 transition-colors ${
                          member.suspended ? 'opacity-75' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => navigate('staff-profile', { staffId: member.id })}
                            className="flex items-center gap-3 min-w-0 text-left group cursor-pointer flex-1"
                          >
                            <div className="relative shrink-0">
                              <div className="w-11 h-11 rounded-full bg-secondary-container text-primary font-bold flex items-center justify-center">
                                {initials}
                              </div>
                              {member.onShift && !member.suspended && (
                                <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h4 className="text-sm font-bold text-on-surface dark:text-white truncate group-hover:text-primary transition-colors">
                                  {member.fullName}
                                </h4>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${roleMeta.cls}`}>
                                  {member.customTitle || roleMeta.label}
                                </span>
                                {member.suspended && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-error-container text-on-error-container">
                                    Bloklangan
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-outline dark:text-slate-400 flex items-center gap-2 mt-0.5 tabular-nums">
                                <span>{member.phone}</span>
                                {member.employeeCode && (
                                  <>
                                    <span>·</span>
                                    <span className="font-mono">{member.employeeCode}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            disabled={member.suspended}
                            onClick={() => toggleStaffShift(member.id)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-50 ${
                              member.onShift && !member.suspended
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-surface-container dark:bg-slate-800 text-outline dark:text-slate-400'
                            }`}
                          >
                            {member.suspended
                              ? 'To‘xtatilgan'
                              : member.onShift
                              ? 'Smenada'
                              : 'Dam olishda'}
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {member.permissions.map((perm) => (
                            <span
                              key={perm}
                              className="px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-slate-800 text-[11px] text-on-surface-variant dark:text-slate-300"
                            >
                              {perm}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-surface-container dark:border-slate-800 text-xs">
                          <div className="text-outline dark:text-slate-400">
                            PIN: <span className="font-mono font-bold text-on-surface dark:text-white">{member.pinCode}</span> · Maosh:{' '}
                            <span className="font-semibold text-on-surface dark:text-white tabular-nums">
                              {formatSum(member.monthlySalary)} so‘m
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => navigate('staff-profile', { staffId: member.id })}
                            className="text-xs text-primary font-semibold hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                          >
                            <span>Profil</span>
                            <span className="material-symbols-outlined text-[15px]">chevron_right</span>
                          </button>
                        </div>

                        {/* Per-employee HR Quick Strip */}
                        <div className="grid grid-cols-4 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => navigate('staff-roles', { staffId: member.id })}
                            className="h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 hover:bg-secondary-container/70 text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px] text-primary">shield</span>
                            <span>Vakolat</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate('salary-settings', { staffId: member.id })}
                            className="h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 hover:bg-secondary-container/70 text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px] text-primary">tune</span>
                            <span>Maosh</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const rec = payrollRecords.find(
                                (p) => p.staffId === member.id && p.periodLabel === 'Fevral 2025'
                              );
                              if (rec && rec.status !== 'paid' && !rec.isNewHire) {
                                navigate('salary-payment', { payrollId: rec.id, staffId: member.id });
                              } else {
                                navigate('payroll', { storeId: store.id });
                              }
                            }}
                            className="h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 hover:bg-secondary-container/70 text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px] text-primary">payments</span>
                            <span>To‘lash</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate('staff-audit', { staffId: member.id })}
                            className="h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 hover:bg-secondary-container/70 text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px] text-primary">history</span>
                            <span>Audit</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Empty State */}
            {filteredInvites.length === 0 && filteredStaff.length === 0 && (
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center border border-surface-container/60 dark:border-slate-800 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-surface-container-low dark:bg-slate-800 text-outline flex items-center justify-center mx-auto">
                  <span className="material-symbols-outlined text-[26px]">person_search</span>
                </div>
                <div className="text-sm font-bold text-on-surface dark:text-white">
                  Mos keluvchi xodim yoki taklif topilmadi
                </div>
                <p className="text-xs text-outline dark:text-slate-400 max-w-xs mx-auto">
                  Qidiruv so‘zini o‘zgartiring yoki filialga yangi xodimni taklif qiling.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('staff-invite', { storeId: store.id })}
                  className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">person_add</span>
                  <span>Yangi xodim taklif qilish</span>
                </button>
              </div>
            )}

            {/* Access Security Notice */}
            <div className="rounded-2xl bg-surface-container-low dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">verified_user</span>
              </div>
              <div className="text-xs text-on-surface-variant dark:text-slate-400 leading-relaxed">
                <span className="font-bold text-on-surface dark:text-white block mb-0.5">
                  Ikki bosqichli xavfsizlik nazorati
                </span>
                Xodim taklifni tasdiqlaganidan so‘ng do‘kon egasi yakuniy ruxsat bermaguncha POS kassa va ombor amallari yopiq turadi.
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Sticky Bottom CTA */}
      <div className="fixed bottom-4 inset-x-4 lg:hidden z-30">
        <button
          type="button"
          onClick={() => navigate('staff-invite', { storeId: store.id })}
          className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">person_add</span>
          <span>Yangi xodim taklif qilish</span>
        </button>
      </div>
    </AppShell>
  );
};
