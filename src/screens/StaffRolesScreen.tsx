import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_GROUPS,
  ROLE_TEMPLATE_PRESETS,
} from '../data/seedData';
import { RoleTemplateKey, StaffRole } from '../types';

function mapStaffRoleToTemplate(role: StaffRole): RoleTemplateKey {
  if (role === 'manager') return 'manager';
  if (role === 'cashier') return 'cashier';
  if (role === 'packer') return 'stockkeeper';
  return 'order_operator';
}

export const StaffRolesScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    selectedStaffId,
    customRoles,
    navigate,
    goBack,
    saveStaffPermissions,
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

  const [selectedTemplate, setSelectedTemplate] = useState<RoleTemplateKey>(
    member ? mapStaffRoleToTemplate(member.role) : 'cashier'
  );
  const [selectedCustomId, setSelectedCustomId] = useState<string | undefined>(
    member?.customRoleId
  );
  const [checkedKeys, setCheckedKeys] = useState<string[]>(() => {
    if (member?.permissionKeys && member.permissionKeys.length > 0) {
      return member.permissionKeys;
    }
    return ROLE_TEMPLATE_PRESETS[member ? mapStaffRoleToTemplate(member.role) : 'cashier'].keys;
  });
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    orders: true,
    inventory: true,
    pos: true,
    debtors: true,
    finance: true,
  });

  useEffect(() => {
    if (!member) return;
    const tpl = mapStaffRoleToTemplate(member.role);
    setSelectedTemplate(member.customRoleId ? 'custom' : tpl);
    setSelectedCustomId(member.customRoleId);
    setCheckedKeys(
      member.permissionKeys && member.permissionKeys.length > 0
        ? member.permissionKeys
        : ROLE_TEMPLATE_PRESETS[tpl].keys
    );
  }, [member?.id]);

  const totalCount = ALL_PERMISSION_KEYS.length;
  const activeCount = checkedKeys.length;
  const pct = Math.round((activeCount / Math.max(1, totalCount)) * 100);

  const applyTemplate = (tpl: RoleTemplateKey) => {
    setSelectedTemplate(tpl);
    setSelectedCustomId(undefined);
    setCheckedKeys(ROLE_TEMPLATE_PRESETS[tpl].keys);
  };

  const applyCustomRole = (roleId: string) => {
    const found = customRoles.find((r) => r.id === roleId);
    if (!found) return;
    setSelectedTemplate('custom');
    setSelectedCustomId(found.id);
    setCheckedKeys(found.permissionKeys);
  };

  const togglePerm = (key: string, locked?: boolean) => {
    if (locked) return;
    setCheckedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const selectAllVisible = () => {
    const allowed = PERMISSION_GROUPS.flatMap((g) =>
      g.items.filter((i) => !i.ownerLocked).map((i) => i.key)
    );
    setCheckedKeys(allowed);
  };

  const resetToDefaults = () => {
    const tpl = member ? mapStaffRoleToTemplate(member.role) : 'cashier';
    setSelectedTemplate(tpl);
    setSelectedCustomId(undefined);
    setCheckedKeys(ROLE_TEMPLATE_PRESETS[tpl].keys);
  };

  const handleSave = () => {
    if (!member) return;
    saveStaffPermissions(member.id, checkedKeys, selectedTemplate, selectedCustomId);
    goBack();
  };

  if (!member) return null;

  const initials = member.fullName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2);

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

        {/* Employee Profile & Progress Card */}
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
                  {ROLE_TEMPLATE_PRESETS[mapStaffRoleToTemplate(member.role)].label} ·{' '}
                  {member.employeeCode || `#STF-${member.id.slice(-4).toUpperCase()}`}
                </p>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                member.onShift
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'bg-surface-container dark:bg-slate-800 text-outline'
              }`}
            >
              {member.onShift ? 'Faol xodim' : 'Dam olishda'}
            </span>
          </div>

          {/* Permission Progress */}
          <div className="bg-surface-container-low dark:bg-slate-800/70 p-3 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-on-surface-variant dark:text-slate-300 font-medium">
                Jami ruxsatlar ko‘lami
              </span>
              <span className="font-bold text-primary dark:text-emerald-400 tabular-nums">
                {activeCount} / {totalCount} ta faol
              </span>
            </div>
            <div className="w-full h-2 bg-surface-container-highest dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Role Templates */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-outline dark:text-slate-400">
              Rol shablonlari
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(['manager', 'cashier', 'order_operator', 'stockkeeper'] as RoleTemplateKey[]).map(
                (tpl) => {
                  const active = selectedTemplate === tpl && !selectedCustomId;
                  return (
                    <button
                      key={tpl}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-primary text-on-primary shadow-xs'
                          : 'bg-surface-container-high dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 hover:bg-surface-container'
                      }`}
                    >
                      {ROLE_TEMPLATE_PRESETS[tpl].label}
                    </button>
                  );
                }
              )}
              {customRoles.map((cr) => {
                const active = selectedCustomId === cr.id;
                return (
                  <button
                    key={cr.id}
                    type="button"
                    onClick={() => applyCustomRole(cr.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer ${
                      active
                        ? 'bg-tertiary text-on-tertiary shadow-xs'
                        : 'bg-tertiary-fixed/60 dark:bg-indigo-950/50 text-tertiary dark:text-indigo-300'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">{cr.icon}</span>
                    <span>{cr.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Info Banner */}
          <div className="bg-surface-container-low dark:bg-slate-800/70 rounded-xl p-3 flex items-start gap-2.5 text-xs text-on-surface-variant dark:text-slate-300">
            <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">
              info
            </span>
            <p className="leading-relaxed">
              <strong className="text-on-surface dark:text-white">
                {selectedCustomId
                  ? customRoles.find((r) => r.id === selectedCustomId)?.name
                  : ROLE_TEMPLATE_PRESETS[selectedTemplate].label}
              </strong>{' '}
              shabloni asosida ruxsatlar ko‘rsatilmoqda. Quyida alohida bandlarni sozlashingiz mumkin.
            </p>
          </div>

          {/* Quick Action Utilities */}
          <div className="flex items-center justify-between pt-0.5 text-xs">
            <button
              type="button"
              onClick={resetToDefaults}
              className="inline-flex items-center gap-1 font-semibold text-primary hover:underline cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">restart_alt</span>
              <span>Standart holatga qaytarish</span>
            </button>
            <button
              type="button"
              onClick={selectAllVisible}
              className="inline-flex items-center gap-1 font-semibold text-on-surface-variant dark:text-slate-300 hover:text-primary cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">select_all</span>
              <span>Barchasini tanlash</span>
            </button>
          </div>
        </section>

        {/* Permission Groups Accordions */}
        <div className="space-y-3">
          {PERMISSION_GROUPS.map((group) => {
            const isOpen = openGroups[group.id] ?? true;
            const groupCheckedCount = group.items.filter((i) => checkedKeys.includes(i.key)).length;
            const isDanger = group.tone === 'danger';
            const isPrimary = group.tone === 'primary';

            return (
              <section
                key={group.id}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl border border-surface-container/70 dark:border-slate-800 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))
                  }
                  className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-surface-container-low/40 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isDanger
                          ? 'bg-error-container text-error'
                          : isPrimary
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-container-low dark:bg-slate-800 text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px]">{group.icon}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-on-surface dark:text-white truncate">
                          {group.title}
                        </span>
                        {group.primaryBadge && (
                          <span className="px-1.5 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed-variant text-[10px] font-bold">
                            {group.primaryBadge}
                          </span>
                        )}
                        {isDanger && groupCheckedCount === 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-error-container text-on-error-container text-[10px] font-bold">
                            Yopiq
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-outline dark:text-slate-400">
                        {group.subtitle}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                        isPrimary && groupCheckedCount > 0
                          ? 'bg-secondary-container text-on-secondary-container'
                          : 'bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200'
                      }`}
                    >
                      {groupCheckedCount} / {group.items.length}
                    </span>
                    <span className="material-symbols-outlined text-[20px] text-outline">
                      {isOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 space-y-2 border-t border-surface-container/50 dark:border-slate-800 pt-3">
                    {group.sensitiveNotice && (
                      <div className="bg-error-container/35 dark:bg-red-950/30 p-2.5 rounded-xl flex items-start gap-2 text-xs text-on-error-container dark:text-red-300">
                        <span className="material-symbols-outlined text-[17px] text-error shrink-0 mt-0.5">
                          lock
                        </span>
                        <p>{group.sensitiveNotice}</p>
                      </div>
                    )}

                    {group.items.map((item) => {
                      const isChecked = checkedKeys.includes(item.key);
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-surface-container-low/60 dark:bg-slate-800/50"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs sm:text-[13px] font-semibold text-on-surface dark:text-white">
                                {item.title}
                              </span>
                              {item.badge && (
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                    item.badgeTone === 'danger'
                                      ? 'bg-error-container text-on-error-container'
                                      : item.badgeTone === 'warning'
                                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                      : 'bg-surface-container-highest dark:bg-slate-700 text-on-surface-variant dark:text-slate-300'
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-outline dark:text-slate-400 mt-0.5">
                              {item.description}
                            </p>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={isChecked}
                            disabled={item.ownerLocked}
                            onClick={() => togglePerm(item.key, item.ownerLocked)}
                            className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                              item.ownerLocked
                                ? 'bg-surface-container-highest dark:bg-slate-700 opacity-50 cursor-not-allowed justify-start'
                                : isChecked
                                ? 'bg-primary justify-end cursor-pointer'
                                : 'bg-surface-container-highest dark:bg-slate-700 justify-start cursor-pointer'
                            }`}
                          >
                            <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Owner Security Notice */}
        <section className="bg-surface-container-low dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
            <span className="material-symbols-outlined text-[18px]">security</span>
          </div>
          <div>
            <div className="text-xs font-bold text-on-surface dark:text-white">
              Do‘kon egasi xavfsizlik nazorati
            </div>
            <p className="text-xs text-outline dark:text-slate-400 mt-0.5 leading-relaxed">
              Xodimlar o‘z vakolatlarini yoki maoshlarini mustaqil o‘zgartira olmaydi. Barcha
              o‘zgarishlar audit logida saqlanadi.
            </p>
          </div>
        </section>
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
            onClick={handleSave}
            className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">save</span>
            <span>Vakolatlarni saqlash ({activeCount} ta)</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
