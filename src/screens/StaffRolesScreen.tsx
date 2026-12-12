import React, { useEffect, useMemo, useState } from 'react';
import { EmptyStateCard } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { getPermissionGroupMetaUz, getPermissionLabelUz } from '../utils/staffHelpers';

export const StaffRolesScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    selectedStaffId,
    customRoles,
    backendPermissionGroups,
    navigate,
    goBack,
    saveStaffPermissions,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeStaff = useMemo(
    () => (store ? staffMembers.filter((m) => m.storeId === store.id) : []),
    [staffMembers, store?.id]
  );

  const [activeStaffId, setActiveStaffId] = useState<string>(
    selectedStaffId && storeStaff.some((m) => m.id === selectedStaffId)
      ? selectedStaffId
      : storeStaff[0]?.id || ''
  );

  useEffect(() => {
    if (!activeStaffId && storeStaff.length > 0) {
      setActiveStaffId(
        selectedStaffId && storeStaff.some((m) => m.id === selectedStaffId)
          ? selectedStaffId
          : storeStaff[0].id
      );
    }
  }, [storeStaff, selectedStaffId, activeStaffId]);

  const member =
    storeStaff.find((m) => m.id === activeStaffId) ||
    staffMembers.find((m) => m.id === selectedStaffId) ||
    staffMembers[0];

  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    member?.customRoleId || customRoles[0]?.id || ''
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!member) return;
    if (member.customRoleId && customRoles.some((r) => r.id === member.customRoleId)) {
      setSelectedRoleId(member.customRoleId);
    } else if (customRoles.length > 0) {
      setSelectedRoleId(customRoles[0].id);
    }
  }, [member?.id, member?.customRoleId, customRoles]);

  const selectedRole = useMemo(
    () => customRoles.find((r) => r.id === selectedRoleId) || null,
    [customRoles, selectedRoleId]
  );

  const activePermissionKeys = useMemo(
    () => selectedRole?.permissionKeys ?? member?.permissionKeys ?? member?.permissions ?? [],
    [selectedRole, member]
  );

  const permissionGroups = useMemo(() => {
    const raw =
      backendPermissionGroups.length > 0
        ? backendPermissionGroups
        : (() => {
            const grouped = new Map<string, string[]>();
            const allKeys = Array.from(
              new Set([
                ...activePermissionKeys,
                ...customRoles.flatMap((r) => r.permissionKeys || []),
              ])
            );
            allKeys.forEach((key) => {
              const group = key.includes('.') ? key.split('.')[0] : 'other';
              const arr = grouped.get(group) || [];
              arr.push(key);
              grouped.set(group, arr);
            });
            return Array.from(grouped.entries()).map(([group, keys]) => ({ group, keys }));
          })();

    return (Array.isArray(raw) ? raw : []).map((grp) => {
      const alt = grp as unknown as { permissions?: string[] };
      return {
        group: grp?.group || 'other',
        keys: Array.isArray(grp?.keys)
          ? grp.keys
          : Array.isArray(alt?.permissions)
          ? alt.permissions
          : [],
      };
    });
  }, [backendPermissionGroups, activePermissionKeys, customRoles]);

  const totalCount = useMemo(
    () => permissionGroups.reduce((acc, g) => acc + g.keys.length, 0),
    [permissionGroups]
  );
  const activeCount = activePermissionKeys.length;
  const pct = totalCount > 0 ? Math.min(100, Math.round((activeCount / totalCount) * 100)) : 0;

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const handleSave = async () => {
    if (!member || !selectedRole) return;
    setSaving(true);
    try {
      await saveStaffPermissions(member.id, selectedRole.permissionKeys, 'custom', selectedRole.id);
      goBack();
    } finally {
      setSaving(false);
    }
  };

  if (!member) {
    return (
      <AppShell mode="stack" title="Rollar va Vakolatlar" subtitle={store?.name}>
        <EmptyStateCard
          icon="badge"
          title="Xodimlar topilmadi"
          description="Rollar va ruxsatlarni sozlash uchun avval do‘konga xodim qo‘shing."
          actionLabel="Xodim taklif qilish"
          onAction={() => navigate('staff-invite', { storeId: store?.id })}
        />
      </AppShell>
    );
  }

  const initials = (member.fullName || 'X')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <AppShell
      mode="stack"
      title="Rollar va Vakolatlar"
      rightAction={
        <button
          type="button"
          onClick={() => navigate('custom-role-editor')}
          className="px-3 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">add_moderator</span>
          <span className="hidden sm:inline">Maxsus rol</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-24 max-w-4xl mx-auto">
        {/* Branch Employee Quick Switcher */}
        {storeStaff.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {storeStaff.map((st) => {
              const active = st.id === member.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setActiveStaffId(st.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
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

        {/* Employee Profile & Role Picker Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-secondary-container text-primary font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-base font-bold text-on-surface dark:text-white truncate">
                    {member.fullName}
                  </h2>
                  <span className="material-symbols-outlined material-symbols-filled text-[16px] text-primary shrink-0">
                    verified
                  </span>
                </div>
                <p className="text-xs text-outline dark:text-slate-400">
                  Joriy rol: {member.customTitle || 'Xodim'} · {member.employeeCode || `STF-${member.id}`}
                </p>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                member.suspended
                  ? 'bg-error-container text-on-error-container'
                  : 'bg-secondary-container text-on-secondary-container'
              }`}
            >
              {member.suspended ? 'To‘xtatilgan' : 'Faol xodim'}
            </span>
          </div>

          {/* Permission Progress */}
          <div className="bg-surface-container-low dark:bg-slate-800/70 p-3 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-on-surface-variant dark:text-slate-300 font-medium">
                Tanlangan roldagi ruxsatlar
              </span>
              <span className="font-bold text-primary dark:text-emerald-400 tabular-nums">
                {activeCount} / {Math.max(totalCount, activeCount)} ta faol
              </span>
            </div>
            <div className="w-full h-2 bg-surface-container-highest dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Backend Roles Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-outline dark:text-slate-400">
                Filial rollari ({customRoles.length})
              </span>
              <button
                type="button"
                onClick={() => navigate('custom-role-editor')}
                className="text-xs font-bold text-primary hover:underline cursor-pointer"
              >
                + Yangi rol yaratish
              </button>
            </div>
            {customRoles.length === 0 ? (
              <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3 text-xs text-outline">
                Rollar ro‘yxati yuklanmadi yoki mavjud emas.
              </div>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                {customRoles.map((cr) => {
                  const active = selectedRoleId === cr.id;
                  return (
                    <button
                      key={cr.id}
                      type="button"
                      onClick={() => setSelectedRoleId(cr.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-primary text-on-primary shadow-xs'
                          : 'bg-surface-container-high dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 hover:bg-surface-container'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[15px]">
                        {cr.isSystem ? 'verified_user' : 'tune'}
                      </span>
                      <span>{cr.name}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                          active ? 'bg-white/20 text-white' : 'bg-surface-container-lowest dark:bg-slate-900 text-outline'
                        }`}
                      >
                        {cr.permissionKeys.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Info Banner */}
          <div className="bg-surface-container-low dark:bg-slate-800/70 rounded-xl p-3 flex items-start gap-2.5 text-xs text-on-surface-variant dark:text-slate-300">
            <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">
              info
            </span>
            <p className="leading-relaxed">
              <strong className="text-on-surface dark:text-white">
                {selectedRole?.name || member.customTitle || 'Rol'}
              </strong>{' '}
              uchun ruxsatlar to‘plami quyida ko‘rsatilgan. Ruxsatlar to‘plamini tahrirlash uchun{' '}
              <button
                type="button"
                onClick={() =>
                  navigate('custom-role-editor', {
                    customRoleId: selectedRole && !selectedRole.isSystem ? selectedRole.id : null,
                  })
                }
                className="font-bold text-primary underline cursor-pointer"
              >
                Maxsus rol konstruktori
              </button>
              dan foydalaning.
            </p>
          </div>
        </section>

        {/* Backend Permission Groups Accordions */}
        <div className="space-y-3">
          {permissionGroups.map((grp) => {
            const meta = getPermissionGroupMetaUz(grp.group);
            const isOpen = openGroups[grp.group] ?? true;
            const groupCheckedCount = grp.keys.filter((k) => activePermissionKeys.includes(k)).length;

            return (
              <section
                key={grp.group}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl border border-surface-container/70 dark:border-slate-800 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [grp.group]: !isOpen }))
                  }
                  className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-surface-container-low/40 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-surface-container-low dark:bg-slate-800 text-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]">{meta.icon}</span>
                    </div>
                    <div className="min-w-0">
                      <span className="text-sm font-bold text-on-surface dark:text-white block truncate">
                        {meta.title}
                      </span>
                      <span className="text-xs text-outline dark:text-slate-400">
                        {meta.subtitle}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-secondary-container text-on-secondary-container">
                      {groupCheckedCount} / {grp.keys.length}
                    </span>
                    <span className="material-symbols-outlined text-[20px] text-outline">
                      {isOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 space-y-2 border-t border-surface-container/50 dark:border-slate-800 pt-3">
                    {grp.keys.map((permKey) => {
                      const granted = activePermissionKeys.includes(permKey);
                      return (
                        <div
                          key={permKey}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-surface-container-low/60 dark:bg-slate-800/50"
                        >
                          <div className="min-w-0">
                            <div className="text-xs sm:text-[13px] font-semibold text-on-surface dark:text-white">
                              {getPermissionLabelUz(permKey)}
                            </div>
                            <div className="text-[11px] font-mono text-outline dark:text-slate-400">
                              {permKey}
                            </div>
                          </div>

                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${
                              granted
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-surface-container dark:bg-slate-800 text-outline'
                            }`}
                          >
                            {granted ? 'Ruxsat bor' : 'Yopiq'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {/* Sticky Bottom CTA */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-surface-container dark:border-slate-800 px-4 py-3 pb-safe">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            className="w-1/3 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold cursor-pointer"
          >
            Bekor qilish
          </button>
          <button
            type="button"
            disabled={!selectedRole || saving}
            onClick={() => void handleSave()}
            className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">save</span>
            <span>
              {saving
                ? 'Saqlanmoqda...'
                : `Rolni biriktirish: ${selectedRole?.name || 'Tanlang'}`}
            </span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
