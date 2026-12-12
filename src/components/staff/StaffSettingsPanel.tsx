import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatSum } from '../../data/seedData';
import { staffApi } from '../../services/staffApi';
import { CustomRole, StaffMember } from '../../types';
import { getPermissionGroupMetaUz, getPermissionLabelUz } from '../../utils/staffHelpers';

interface StaffSettingsPanelProps {
  storeId: string;
  member: StaffMember;
  onUpdated?: () => void;
}

type SalaryTypeOption = 'fixed' | 'percent' | 'fixed_plus_percent';

export const StaffSettingsPanel: React.FC<StaffSettingsPanelProps> = ({
  storeId,
  member,
  onUpdated,
}) => {
  const {
    customRoles,
    backendPermissionGroups,
    saveStaffPermissions,
    saveCustomRole,
    updateStaffSalary,
    showToast,
  } = useApp();

  // --- Role & Permissions state ---
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    member.customRoleId || (member.roleId != null ? String(member.roleId) : customRoles[0]?.id || '')
  );
  const [roleSaving, setRoleSaving] = useState(false);

  // Inline custom role creator/editor
  const [roleEditorMode, setRoleEditorMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingRoleId, setEditingRoleId] = useState<string | undefined>(undefined);
  const [roleNameInput, setRoleNameInput] = useState('');
  const [rolePermDraft, setRolePermDraft] = useState<Set<string>>(new Set());
  const [customRoleSaving, setCustomRoleSaving] = useState(false);

  // --- Salary Config state ---
  const [salaryLoading, setSalaryLoading] = useState(false);
  const [salarySaving, setSalarySaving] = useState(false);
  const [salaryType, setSalaryType] = useState<SalaryTypeOption>(
    (member.salaryType as SalaryTypeOption) || 'fixed'
  );
  const [fixedAmountInput, setFixedAmountInput] = useState<string>(
    member.monthlySalary > 0 ? String(member.monthlySalary) : ''
  );
  const [salesPercentInput, setSalesPercentInput] = useState<string>('0');
  const [paymentDay, setPaymentDay] = useState<number>(member.paymentDay ?? 5);
  const [includeOnlineOrders, setIncludeOnlineOrders] = useState<boolean>(false);
  const [effectiveFrom, setEffectiveFrom] = useState<string>(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    setSelectedRoleId(
      member.customRoleId ||
        (member.roleId != null ? String(member.roleId) : customRoles[0]?.id || '')
    );
    setRoleEditorMode('closed');
  }, [member.id, member.customRoleId, member.roleId]);

  useEffect(() => {
    const staffIdNum = Number(member.id);
    if (!Number.isFinite(staffIdNum) || staffIdNum <= 0) return;
    let cancelled = false;
    setSalaryLoading(true);
    staffApi
      .getSalaryConfig(storeId, staffIdNum)
      .then((cfg) => {
        if (cancelled) return;
        if (!cfg) {
          setSalaryType((member.salaryType as SalaryTypeOption) || 'fixed');
          setFixedAmountInput(member.monthlySalary > 0 ? String(member.monthlySalary) : '');
          setSalesPercentInput('0');
          setPaymentDay(member.paymentDay ?? 5);
          setIncludeOnlineOrders(false);
          setEffectiveFrom(new Date().toISOString().slice(0, 10));
          return;
        }
        setSalaryType(cfg.salary_type || 'fixed');
        setFixedAmountInput(cfg.fixed_amount ? String(cfg.fixed_amount) : '');
        setSalesPercentInput(cfg.sales_percent != null ? String(cfg.sales_percent) : '0');
        setPaymentDay(cfg.payment_day || 5);
        setIncludeOnlineOrders(Boolean(cfg.include_online_orders));
        setEffectiveFrom(cfg.effective_from || new Date().toISOString().slice(0, 10));
      })
      .catch(() => {
        if (cancelled) return;
        setSalaryType((member.salaryType as SalaryTypeOption) || 'fixed');
        setFixedAmountInput(member.monthlySalary > 0 ? String(member.monthlySalary) : '');
        setSalesPercentInput('0');
        setPaymentDay(member.paymentDay ?? 5);
        setIncludeOnlineOrders(false);
        setEffectiveFrom(new Date().toISOString().slice(0, 10));
      })
      .finally(() => {
        if (!cancelled) setSalaryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [storeId, member.id]);

  const activeRole: CustomRole | undefined = useMemo(
    () => customRoles.find((r) => r.id === selectedRoleId) || customRoles[0],
    [customRoles, selectedRoleId]
  );

  const effectiveGroups = useMemo(() => {
    const rawGroups =
      backendPermissionGroups.length > 0
        ? backendPermissionGroups
        : (() => {
            const allKeys = new Set<string>();
            customRoles.forEach((r) => (r.permissionKeys || []).forEach((k) => allKeys.add(k)));
            (member.permissions || []).forEach((k) => allKeys.add(k));
            const byGroup = new Map<string, string[]>();
            allKeys.forEach((k) => {
              const g = k.split('.')[0] || 'other';
              const arr = byGroup.get(g) || [];
              arr.push(k);
              byGroup.set(g, arr);
            });
            return Array.from(byGroup.entries()).map(([group, keys]) => ({ group, keys }));
          })();

    return (Array.isArray(rawGroups) ? rawGroups : []).map((grp) => {
      const alt = grp as unknown as { permissions?: string[] };
      const keys = Array.isArray(grp?.keys)
        ? grp.keys
        : Array.isArray(alt?.permissions)
        ? alt.permissions
        : [];
      return {
        group: grp?.group || 'other',
        keys,
      };
    });
  }, [backendPermissionGroups, customRoles, member.permissions]);

  const activePermSet = useMemo(
    () => new Set(activeRole ? activeRole.permissionKeys : member.permissions),
    [activeRole, member.permissions]
  );

  const handleAssignRole = async () => {
    if (!activeRole) {
      showToast('Avval rolni tanlang', 'error');
      return;
    }
    setRoleSaving(true);
    try {
      await saveStaffPermissions(member.id, activeRole.permissionKeys, 'custom', activeRole.id);
      onUpdated?.();
    } finally {
      setRoleSaving(false);
    }
  };

  const openCreateRole = () => {
    setRoleEditorMode('create');
    setEditingRoleId(undefined);
    setRoleNameInput('');
    setRolePermDraft(new Set(activeRole?.permissionKeys || member.permissions));
  };

  const openEditRole = (role: CustomRole) => {
    setRoleEditorMode('edit');
    setEditingRoleId(role.id);
    setRoleNameInput(role.name);
    setRolePermDraft(new Set(role.permissionKeys));
  };

  const toggleDraftPerm = (key: string) => {
    setRolePermDraft((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleSaveCustomRole = async () => {
    const trimmed = roleNameInput.trim();
    if (!trimmed) {
      showToast('Rol nomini kiriting', 'error');
      return;
    }
    if (rolePermDraft.size === 0) {
      showToast('Kamida bitta ruxsatni tanlang', 'error');
      return;
    }
    setCustomRoleSaving(true);
    try {
      const saved = await saveCustomRole({
        id: editingRoleId,
        name: trimmed,
        description: 'Maxsus filial roli',
        color: 'emerald',
        icon: 'tune',
        baseTemplate: 'custom',
        permissionKeys: Array.from(rolePermDraft),
      });
      if (saved) {
        setSelectedRoleId(saved.id);
        setRoleEditorMode('closed');
        await saveStaffPermissions(member.id, saved.permissionKeys, 'custom', saved.id);
        onUpdated?.();
      }
    } finally {
      setCustomRoleSaving(false);
    }
  };

  const handleSaveSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericFixed = Number(fixedAmountInput.replace(/\D/g, '')) || 0;
    const numericPercent = Number(salesPercentInput.replace(',', '.')) || 0;

    if ((salaryType === 'fixed' || salaryType === 'fixed_plus_percent') && numericFixed <= 0) {
      showToast('Fiks maosh summasini kiriting', 'error');
      return;
    }
    if (
      (salaryType === 'percent' || salaryType === 'fixed_plus_percent') &&
      (numericPercent <= 0 || numericPercent > 100)
    ) {
      showToast('Savdo foizi 0 dan 100 gacha bo‘lishi kerak', 'error');
      return;
    }
    if (paymentDay < 1 || paymentDay > 31) {
      showToast('To‘lov kuni 1 dan 31 gacha bo‘lishi kerak', 'error');
      return;
    }

    setSalarySaving(true);
    try {
      const ok = await updateStaffSalary({
        staffId: member.id,
        salaryType,
        newSalary: salaryType === 'percent' ? 0 : numericFixed,
        salesPercent: salaryType === 'fixed' ? 0 : numericPercent,
        includeOnlineOrders,
        effectiveFromIso: effectiveFrom,
        effectiveDateLabel: effectiveFrom,
        paymentDay,
        reason: 'Xodim sozlamalaridan yangilandi',
      });
      if (ok) {
        onUpdated?.();
      }
    } finally {
      setSalarySaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: ROLE & PERMISSIONS */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h4 className="text-sm font-bold text-on-surface dark:text-white">
              Rol va vakolatlar (Permissions)
            </h4>
            <p className="text-xs text-outline dark:text-slate-400 mt-0.5">
              Xodimga filial rolini biriktiring yoki maxsus ruxsatlar to‘plamini tahrirlang.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (roleEditorMode === 'closed' ? openCreateRole() : setRoleEditorMode('closed'))}
            className="h-9 px-3 rounded-lg border border-surface-container dark:border-slate-700 bg-surface-container-low dark:bg-slate-800 hover:border-primary/40 text-xs font-semibold text-on-surface dark:text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px] text-primary">
              {roleEditorMode === 'closed' ? 'add_moderator' : 'close'}
            </span>
            <span>{roleEditorMode === 'closed' ? 'Maxsus rol yaratish' : 'Tahrirlashni yopish'}</span>
          </button>
        </div>

        {/* Role Selector Buttons */}
        <div className="flex flex-wrap gap-2">
          {customRoles.map((role) => {
            const selected = role.id === activeRole?.id;
            return (
              <div key={role.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRoleId(role.id);
                    setRoleEditorMode('closed');
                  }}
                  className={`h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer ${
                    selected
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-surface-container dark:hover:bg-slate-700'
                  }`}
                >
                  <span>{role.name}</span>
                  <span className="text-[11px] opacity-80 tabular-nums">
                    {role.permissionKeys.length}
                  </span>
                </button>
                {!role.isSystem && selected && roleEditorMode === 'closed' && (
                  <button
                    type="button"
                    aria-label="Rol ruxsatlarini tahrirlash"
                    onClick={() => openEditRole(role)}
                    className="ml-1 h-9 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-primary hover:bg-surface-container text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">edit</span>
                    <span>Tahrirlash</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Inline Custom Role Permission Editor OR Read-Only Role Permission Breakdown */}
        {roleEditorMode !== 'closed' ? (
          <div className="rounded-xl border border-primary/30 bg-surface-container-low/60 dark:bg-slate-800/50 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-primary">
                {roleEditorMode === 'create'
                  ? 'Yangi maxsus rol yaratish va xodimga biriktirish'
                  : 'Maxsus rol ruxsatlarini yangilash'}
              </span>
              <span className="text-xs text-outline tabular-nums">
                {rolePermDraft.size} ta tanlandi
              </span>
            </div>

            <div>
              <label className="text-xs font-semibold text-outline dark:text-slate-400 block mb-1">
                Rol nomi
              </label>
              <input
                type="text"
                value={roleNameInput}
                onChange={(e) => setRoleNameInput(e.target.value)}
                placeholder="Masalan: Katta kassir"
                className="w-full h-10 px-3 rounded-lg bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {effectiveGroups.map((grp) => {
                const meta = getPermissionGroupMetaUz(grp.group);
                return (
                  <div
                    key={grp.group}
                    className="border-b border-surface-container dark:border-slate-700/70 pb-3 last:border-b-0 last:pb-0"
                  >
                    <div className="text-xs font-bold text-on-surface dark:text-white mb-2">
                      {meta.title}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {grp.keys.map((key) => {
                        const checked = rolePermDraft.has(key);
                        return (
                          <label
                            key={key}
                            className={`flex items-center gap-2.5 p-2 rounded-lg text-xs cursor-pointer transition-colors ${
                              checked
                                ? 'bg-primary/10 text-on-surface dark:text-white font-semibold'
                                : 'bg-surface-container-lowest dark:bg-slate-900/70 text-on-surface-variant dark:text-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDraftPerm(key)}
                              className="w-4 h-4 accent-primary rounded cursor-pointer"
                            />
                            <span className="truncate">{getPermissionLabelUz(key)}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-container dark:border-slate-700">
              <button
                type="button"
                onClick={() => setRoleEditorMode('closed')}
                className="h-9 px-3.5 rounded-lg bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-semibold text-on-surface dark:text-slate-200 cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={customRoleSaving}
                onClick={() => void handleSaveCustomRole()}
                className="h-9 px-4 rounded-lg bg-primary hover:bg-primary-container disabled:opacity-60 text-on-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">save</span>
                <span>{customRoleSaving ? 'Saqlanmoqda...' : 'Saqlash va biriktirish'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="divide-y divide-surface-container dark:divide-slate-800 border border-surface-container dark:border-slate-800 rounded-xl overflow-hidden">
              {effectiveGroups.map((grp) => {
                const grpKeys = Array.isArray(grp.keys) ? grp.keys : [];
                const meta = getPermissionGroupMetaUz(grp.group);
                const enabledCount = grpKeys.filter((k) => activePermSet.has(k)).length;
                return (
                  <div
                    key={grp.group}
                    className="p-3 bg-surface-container-lowest dark:bg-slate-900/60 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-on-surface dark:text-white">{meta.title}</span>
                      <span className="text-outline dark:text-slate-400 tabular-nums">
                        {enabledCount} / {grpKeys.length} faol
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {grpKeys.map((key) => {
                        const enabled = activePermSet.has(key);
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-2 text-xs py-1 px-2 rounded-md bg-surface-container-low/70 dark:bg-slate-800/60"
                          >
                            <span
                              className={`truncate ${
                                enabled
                                  ? 'text-on-surface dark:text-white font-medium'
                                  : 'text-outline dark:text-slate-500'
                              }`}
                            >
                              {getPermissionLabelUz(key)}
                            </span>
                            <span
                              className={`text-[11px] font-semibold shrink-0 ${
                                enabled
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-outline dark:text-slate-500'
                              }`}
                            >
                              {enabled ? 'Ochiq' : 'Yopiq'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-xs text-outline dark:text-slate-400">
                Tanlangan rol: <strong className="text-on-surface dark:text-white">{activeRole?.name || '—'}</strong>
                {activeRole?.isSystem ? ' · Tizim roli' : ' · Maxsus rol'}
              </span>
              <button
                type="button"
                disabled={roleSaving || !activeRole}
                onClick={() => void handleAssignRole()}
                className="h-10 px-4 rounded-lg bg-primary hover:bg-primary-container disabled:opacity-60 text-on-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]">verified_user</span>
                <span>
                  {roleSaving
                    ? 'Saqlanmoqda...'
                    : `Rolni yangilash (${activeRole?.name || 'Tanlang'})`}
                </span>
              </button>
            </div>
          </div>
        )}
      </section>

      <hr className="border-surface-container dark:border-slate-800" />

      {/* SECTION 2: SALARY CONFIGURATION (PUT /staff/{id}/salary-config) */}
      <form onSubmit={handleSaveSalary} className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-on-surface dark:text-white">
              Maosh stavkasini sozlash
            </h4>
            <p className="text-xs text-outline dark:text-slate-400 mt-0.5">
              Fiks oylik, savdodan foiz yoki aralash stavka va to‘lov kunini belgilang.
            </p>
          </div>
          {salaryLoading && (
            <span className="text-xs font-semibold text-primary">Yuklanmoqda...</span>
          )}
        </div>

        {/* Salary Type Segmented Control */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-surface-container-low dark:bg-slate-800">
          {(
            [
              { key: 'fixed', label: 'Fiks oylik' },
              { key: 'percent', label: 'Savdodan foiz' },
              { key: 'fixed_plus_percent', label: 'Fiks + Foiz' },
            ] as const
          ).map((opt) => {
            const active = salaryType === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => setSalaryType(opt.key)}
                className={`h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(salaryType === 'fixed' || salaryType === 'fixed_plus_percent') && (
            <div>
              <label className="text-xs font-semibold text-outline dark:text-slate-400 block mb-1">
                Fiks oylik summa (so‘m)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={fixedAmountInput}
                onChange={(e) => setFixedAmountInput(e.target.value.replace(/\D/g, ''))}
                placeholder="3000000"
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm font-bold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              {Number(fixedAmountInput) > 0 && (
                <div className="text-[11px] text-outline mt-1 tabular-nums">
                  {formatSum(Number(fixedAmountInput))} so‘m / oy
                </div>
              )}
            </div>
          )}

          {(salaryType === 'percent' || salaryType === 'fixed_plus_percent') && (
            <div>
              <label className="text-xs font-semibold text-outline dark:text-slate-400 block mb-1">
                Savdodan bonus foizi (%)
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={salesPercentInput}
                onChange={(e) => setSalesPercentInput(e.target.value)}
                placeholder="3"
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm font-bold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-outline dark:text-slate-400 block mb-1">
              Oylik to‘lov kuni (1–31)
            </label>
            <input
              type="number"
              min={1}
              max={31}
              value={paymentDay}
              onChange={(e) => setPaymentDay(Math.max(1, Math.min(31, Number(e.target.value) || 1)))}
              className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm font-bold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-outline dark:text-slate-400 block mb-1">
              Kuchga kirish sanasi
            </label>
            <input
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm font-semibold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>

        {(salaryType === 'percent' || salaryType === 'fixed_plus_percent') && (
          <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70 cursor-pointer">
            <div>
              <div className="text-xs font-semibold text-on-surface dark:text-white">
                Onlayn buyurtmalarni ham foizga qo‘shish
              </div>
              <div className="text-[11px] text-outline dark:text-slate-400">
                Faqat POS kassadan tashqari ilova buyurtmalarini ham hisoblash
              </div>
            </div>
            <input
              type="checkbox"
              checked={includeOnlineOrders}
              onChange={(e) => setIncludeOnlineOrders(e.target.checked)}
              className="w-4 h-4 accent-primary cursor-pointer"
            />
          </label>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={salarySaving}
            className="h-10 px-5 rounded-lg bg-primary hover:bg-primary-container disabled:opacity-60 text-on-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px]">save</span>
            <span>{salarySaving ? 'Saqlanmoqda...' : 'Maosh sozlamasini saqlash'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
