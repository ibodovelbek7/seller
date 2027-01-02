import { formatDateShort } from '../../utils/dateFormat';
import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatSum } from '../../data/seedData';
import { staffApi } from '../../services/staffApi';
import { CustomRole, StaffMember } from '../../types';
import {
  buildSalaryConfigPayload,
  extractIsoDateOnly,
  formatMonthLabelUz,
  getCurrentMonthFirstIso,
  getNextMonthFirstIso,
  getPermissionGroupMetaUz,
  getPermissionLabelUz,
  getTashkentTodayIso,
  normalizeSalaryEffectiveDate,
} from '../../utils/staffHelpers';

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
    payrollRecords,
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
  const todayIso = getTashkentTodayIso();
  const currentMonthFirstIso = getCurrentMonthFirstIso(todayIso);
  const nextMonthFirstIso = getNextMonthFirstIso(todayIso);
  const currentPayrollRow = useMemo(
    () => payrollRecords.find((r) => r.storeId === storeId && r.staffId === member.id),
    [payrollRecords, storeId, member.id]
  );
  const isCurrentMonthLocked = Boolean(currentPayrollRow?.isLocked);

  const [salaryLoading, setSalaryLoading] = useState(false);
  const [salarySaving, setSalarySaving] = useState(false);
  const [salaryError, setSalaryError] = useState<string | null>(null);
  const [salarySavedNote, setSalarySavedNote] = useState<string | null>(null);
  const [previousEffectiveFrom, setPreviousEffectiveFrom] = useState<string | null>(null);
  const [salaryType, setSalaryType] = useState<SalaryTypeOption>(
    (member.salaryType as SalaryTypeOption) || 'fixed'
  );
  const [fixedAmountInput, setFixedAmountInput] = useState<string>(
    member.monthlySalary > 0 ? String(member.monthlySalary) : ''
  );
  const [salesPercentInput, setSalesPercentInput] = useState<string>('0');
  const [paymentDayInput, setPaymentDayInput] = useState<string>(String(member.paymentDay ?? 5));
  const [includeOnlineOrders, setIncludeOnlineOrders] = useState<boolean>(false);
  const [effectiveFrom, setEffectiveFrom] = useState<string>(
    normalizeSalaryEffectiveDate(null, { todayIso, isCurrentMonthLocked })
  );

  useEffect(() => {
    setSelectedRoleId(
      member.customRoleId ||
        (member.roleId != null ? String(member.roleId) : customRoles[0]?.id || '')
    );
    setRoleEditorMode('closed');
  }, [member.id, member.customRoleId, member.roleId]);

  useEffect(() => {
    const staffIdNum = Number(member.id);
    setSalaryError(null);
    setSalarySavedNote(null);
    if (!Number.isFinite(staffIdNum) || staffIdNum <= 0) {
      setPreviousEffectiveFrom(null);
      return;
    }
    let cancelled = false;
    const freshToday = getTashkentTodayIso();
    setSalaryLoading(true);
    staffApi
      .getSalaryConfig(storeId, staffIdNum)
      .then((cfg) => {
        if (cancelled) return;
        if (!cfg) {
          setSalaryType((member.salaryType as SalaryTypeOption) || 'fixed');
          setFixedAmountInput(member.monthlySalary > 0 ? String(member.monthlySalary) : '');
          setSalesPercentInput('0');
          setPaymentDayInput(String(member.paymentDay ?? 5));
          setIncludeOnlineOrders(false);
          setPreviousEffectiveFrom(null);
          setEffectiveFrom(
            normalizeSalaryEffectiveDate(null, {
              todayIso: freshToday,
              isCurrentMonthLocked,
            })
          );
          return;
        }
        setSalaryType(cfg.salary_type || 'fixed');
        setFixedAmountInput(cfg.fixed_amount ? String(cfg.fixed_amount) : '');
        setSalesPercentInput(cfg.sales_percent != null ? String(cfg.sales_percent) : '0');
        setPaymentDayInput(String(cfg.payment_day || 5));
        setIncludeOnlineOrders(Boolean(cfg.include_online_orders));
        const loadedIso = extractIsoDateOnly(cfg.effective_from);
        setPreviousEffectiveFrom(loadedIso || null);
        setEffectiveFrom(
          normalizeSalaryEffectiveDate(cfg.effective_from, {
            todayIso: freshToday,
            isCurrentMonthLocked,
          })
        );
      })
      .catch(() => {
        if (cancelled) return;
        setSalaryType((member.salaryType as SalaryTypeOption) || 'fixed');
        setFixedAmountInput(member.monthlySalary > 0 ? String(member.monthlySalary) : '');
        setSalesPercentInput('0');
        setPaymentDayInput(String(member.paymentDay ?? 5));
        setIncludeOnlineOrders(false);
        setPreviousEffectiveFrom(null);
        setEffectiveFrom(
          normalizeSalaryEffectiveDate(null, {
            todayIso: freshToday,
            isCurrentMonthLocked,
          })
        );
      })
      .finally(() => {
        if (!cancelled) setSalaryLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [storeId, member.id, isCurrentMonthLocked]);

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
    setSalaryError(null);
    setSalarySavedNote(null);

    const freshToday = getTashkentTodayIso();
    const { payload, error } = buildSalaryConfigPayload(
      {
        salaryType,
        fixedAmountRaw: fixedAmountInput,
        salesPercentRaw: salesPercentInput,
        paymentDayRaw: paymentDayInput,
        includeOnlineOrders,
        effectiveFrom,
      },
      freshToday
    );

    if (!payload || error) {
      const msg = error || 'Maosh ma’lumotlarini tekshiring';
      setSalaryError(msg);
      showToast(msg, 'error');
      return;
    }

    setSalarySaving(true);
    try {
      let apiError: string | null = null;
      const ok = await updateStaffSalary({
        storeId,
        staffId: member.id,
        salaryType: payload.salary_type,
        newSalary: payload.fixed_amount,
        salesPercent: payload.sales_percent,
        includeOnlineOrders: payload.include_online_orders,
        effectiveFromIso: payload.effective_from,
        effectiveDateLabel: formatDateShort(payload.effective_from),
        paymentDay: payload.payment_day,
        reason: 'Xodim sozlamalaridan yangilandi',
        onError: (msg) => {
          apiError = msg;
        },
      });
      if (ok) {
        setPreviousEffectiveFrom(payload.effective_from);
        setSalarySavedNote(
          `Saqlandi · ${formatDateShort(payload.effective_from)} sanasidan kuchga kiradi`
        );
        onUpdated?.();
      } else if (apiError) {
        setSalaryError(apiError);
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
      <form noValidate onSubmit={handleSaveSalary} className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-bold text-on-surface dark:text-white">
              Maosh stavkasini sozlash
            </h4>
            <p className="text-xs text-outline dark:text-slate-400 mt-0.5">
              Fiks oylik, savdodan foiz yoki aralash stavka va to‘lov kunini belgilang. Foiz har oy oldingi, tugagan oy savdosidan hisoblanadi.
            </p>
          </div>
          {salaryLoading && (
            <span className="text-xs font-semibold text-primary">Yuklanmoqda...</span>
          )}
        </div>

        {isCurrentMonthLocked && (
          <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0 mt-0.5">
              lock_clock
            </span>
            <div>
              Joriy oyda bu xodimga maosh to‘lovi boshlangan. Yangi stavka{' '}
              <strong>{nextMonthFirstIso}</strong> (keyingi oy 1-kuni) dan kuchga kirishi tavsiya etiladi.
            </div>
          </div>
        )}

        {salaryError && (
          <div
            role="alert"
            className="rounded-xl border border-error/30 bg-error-container/70 dark:bg-red-950/50 p-3 flex items-start gap-2.5 text-xs text-on-error-container dark:text-red-200"
          >
            <span className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5">
              error
            </span>
            <span className="font-medium leading-relaxed">{salaryError}</span>
          </div>
        )}

        {salarySavedNote && !salaryError && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3 flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
            <span className="material-symbols-outlined text-[18px]">check_circle</span>
            <span>{salarySavedNote}</span>
          </div>
        )}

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
                onClick={() => {
                  setSalaryType(opt.key);
                  setSalaryError(null);
                }}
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
                onChange={(e) => {
                  setFixedAmountInput(e.target.value.replace(/\D/g, ''));
                  setSalaryError(null);
                }}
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
                step="any"
                value={salesPercentInput}
                onChange={(e) => {
                  setSalesPercentInput(e.target.value);
                  setSalaryError(null);
                }}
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
              type="text"
              inputMode="numeric"
              value={paymentDayInput}
              onChange={(e) => {
                setPaymentDayInput(e.target.value.replace(/\D/g, '').slice(0, 2));
                setSalaryError(null);
              }}
              placeholder="5"
              className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm font-bold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="text-xs font-semibold text-outline dark:text-slate-400">
                Kuchga kirish oyi (oyning 1-kunidan)
              </label>
              <div className="flex items-center gap-2">
                {!isCurrentMonthLocked && (
                  <button
                    type="button"
                    onClick={() => {
                      setEffectiveFrom(currentMonthFirstIso);
                      setSalaryError(null);
                    }}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Joriy oy
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEffectiveFrom(nextMonthFirstIso);
                    setSalaryError(null);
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
              value={effectiveFrom.slice(0, 7)}
              onChange={(e) => {
                setEffectiveFrom(e.target.value ? `${e.target.value}-01` : currentMonthFirstIso);
                setSalaryError(null);
              }}
              className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm font-semibold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            <div className="text-[11px] text-outline dark:text-slate-400 mt-1 tabular-nums">
              Sana: <strong>{effectiveFrom}</strong> ({formatMonthLabelUz(effectiveFrom.slice(0, 7))})
              {previousEffectiveFrom
                ? ` · Avvalgi: ${formatDateShort(previousEffectiveFrom)}`
                : ''}
            </div>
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
