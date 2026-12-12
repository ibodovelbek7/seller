import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { getPermissionGroupMetaUz, getPermissionLabelUz } from '../utils/staffHelpers';

export const CustomRoleEditorScreen: React.FC = () => {
  const {
    customRoles,
    backendPermissionGroups,
    selectedCustomRoleId,
    saveCustomRole,
    deleteCustomRole,
    goBack,
    showToast,
  } = useApp();

  const [editingId, setEditingId] = useState<string | null>(selectedCustomRoleId);
  const existing = customRoles.find((r) => r.id === editingId) || null;
  const isSystemRole = Boolean(existing?.isSystem);

  const [name, setName] = useState(existing?.name || '');
  const [checkedKeys, setCheckedKeys] = useState<string[]>(existing?.permissionKeys || []);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setCheckedKeys(existing.permissionKeys || []);
  }, [existing?.id]);

  const permissionGroups = useMemo(() => {
    const raw =
      backendPermissionGroups.length > 0
        ? backendPermissionGroups
        : (() => {
            const grouped = new Map<string, string[]>();
            customRoles
              .flatMap((r) => r.permissionKeys || [])
              .forEach((key) => {
                const g = key.includes('.') ? key.split('.')[0] : 'other';
                const list = grouped.get(g) || [];
                if (!list.includes(key)) list.push(key);
                grouped.set(g, list);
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
  }, [backendPermissionGroups, customRoles]);

  const allKeys = useMemo(
    () => permissionGroups.flatMap((g) => g.keys),
    [permissionGroups]
  );

  const handleNewBlank = () => {
    setEditingId(null);
    setName('');
    setCheckedKeys([]);
  };

  const toggleGroupBulk = (keys: string[], enable: boolean) => {
    if (isSystemRole) return;
    setCheckedKeys((prev) =>
      enable ? Array.from(new Set([...prev, ...keys])) : prev.filter((k) => !keys.includes(k))
    );
  };

  const toggleItem = (key: string) => {
    if (isSystemRole) return;
    setCheckedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSystemRole) {
      showToast('Tizim rolini o‘zgartirib bo‘lmaydi', 'lock');
      return;
    }
    if (!name.trim()) {
      showToast('Iltimos, rol nomini kiriting', 'warning');
      return;
    }
    setSaving(true);
    try {
      const saved = await saveCustomRole({
        id: editingId || undefined,
        name: name.trim(),
        description: 'Maxsus filial roli',
        color: 'emerald',
        icon: 'tune',
        baseTemplate: 'custom',
        permissionKeys: checkedKeys,
      });
      if (saved) {
        setEditingId(saved.id);
        goBack();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Maxsus Rol Konstruktori"
      rightAction={
        <button
          type="button"
          onClick={handleNewBlank}
          className="px-3 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">add</span>
          <span>Yangi</span>
        </button>
      }
    >
      <form onSubmit={handleSave} className="flex flex-col gap-4 pb-28 max-w-4xl mx-auto">
        {/* Existing Roles Selector */}
        {customRoles.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={handleNewBlank}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                editingId === null
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-900 text-outline border border-surface-container dark:border-slate-800'
              }`}
            >
              + Yangi rol
            </button>
            {customRoles.map((cr) => (
              <button
                key={cr.id}
                type="button"
                onClick={() => setEditingId(cr.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  editingId === cr.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">
                  {cr.isSystem ? 'verified_user' : 'tune'}
                </span>
                <span>{cr.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* System Role Read-Only Notice */}
        {isSystemRole && (
          <div className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 p-4 flex items-start gap-3 text-xs text-amber-950 dark:text-amber-200">
            <span className="material-symbols-outlined text-[20px] shrink-0">lock</span>
            <div>
              <strong>“{existing?.name}” — tizim roli.</strong> Tizim rollarini o‘zgartirib yoki o‘chirib bo‘lmaydi. O‘zingizga mos ruxsatlar uchun “+ Yangi rol” yarating.
            </div>
          </div>
        )}

        {/* Section 1: Role Name */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-4 rounded-full bg-primary" />
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                1. Rol nomi
              </h3>
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Majburiy
            </span>
          </div>

          <div>
            <label
              htmlFor="custom-role-name"
              className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1.5"
            >
              Rol nomi <span className="text-error">*</span>
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3.5 text-outline text-[19px] pointer-events-none">
                badge
              </span>
              <input
                id="custom-role-name"
                type="text"
                required
                maxLength={100}
                disabled={isSystemRole}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masalan: Menejer, Katta Kassir"
                className="w-full h-11 pl-10 pr-4 bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
              />
            </div>
          </div>

          {!isSystemRole && customRoles.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-outline">Roldan nusxa olish:</span>
              {customRoles.map((cr) => (
                <button
                  key={cr.id}
                  type="button"
                  onClick={() => {
                    setCheckedKeys([...cr.permissionKeys]);
                    showToast(`"${cr.name}" ruxsatlari nusxalandi`, 'content_copy');
                  }}
                  className="px-2.5 py-1 rounded-full bg-surface-container-low dark:bg-slate-800 hover:bg-secondary-container text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 cursor-pointer"
                >
                  {cr.name} ({cr.permissionKeys.length})
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Counter & Quick Actions */}
        <section className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-4 rounded-full bg-primary" />
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              2. Ruxsatlar Matritsasi
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-bold tabular-nums">
              <span className="material-symbols-outlined text-[15px]">verified_user</span>
              <span>
                {checkedKeys.length} / {allKeys.length} ta faol
              </span>
            </span>
            {!isSystemRole && (
              <button
                type="button"
                onClick={() => setCheckedKeys([])}
                className="px-3 py-1 rounded-full bg-error-container/70 text-on-error-container text-xs font-semibold cursor-pointer"
              >
                Tozalash
              </button>
            )}
          </div>
        </section>

        {/* Section 3: Backend Permission Accordions */}
        {permissionGroups.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-6 text-center text-xs text-outline border border-surface-container/70 dark:border-slate-800">
            Ruxsatlar ro‘yxati serverdan yuklanmoqda...
          </div>
        ) : (
          <div className="space-y-3">
            {permissionGroups.map((grp) => {
              const meta = getPermissionGroupMetaUz(grp.group);
              const isOpen = openGroups[grp.group] ?? true;
              const selectedInGroup = grp.keys.filter((k) => checkedKeys.includes(k)).length;
              const allGroupSelected =
                grp.keys.length > 0 && grp.keys.every((k) => checkedKeys.includes(k));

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
                    className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-secondary-container/70 text-on-secondary-container flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[20px]">{meta.icon}</span>
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-on-surface dark:text-white truncate">
                          {meta.title}
                        </h4>
                        <span className="text-xs text-primary font-medium tabular-nums">
                          Tanlangan: {selectedInGroup} / {grp.keys.length}
                        </span>
                      </div>
                    </div>
                    <span className="material-symbols-outlined text-outline text-[20px]">
                      {isOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-4 pb-4 space-y-2.5 border-t border-surface-container/60 dark:border-slate-800 pt-3">
                      {!isSystemRole && (
                        <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
                          <div className="flex items-center gap-2">
                            <span className="material-symbols-outlined text-primary text-[18px]">
                              select_all
                            </span>
                            <span className="text-xs font-semibold text-on-surface dark:text-white">
                              Bo‘lim ruxsatlarini to‘liq yoqish
                            </span>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={allGroupSelected}
                            onClick={() => toggleGroupBulk(grp.keys, !allGroupSelected)}
                            className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer ${
                              allGroupSelected
                                ? 'bg-primary justify-end'
                                : 'bg-surface-container-highest dark:bg-slate-700 justify-start'
                            }`}
                          >
                            <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                          </button>
                        </div>
                      )}

                      {grp.keys.map((key) => {
                        const active = checkedKeys.includes(key);
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-3 py-1.5"
                          >
                            <div className="min-w-0 pr-2">
                              <div className="text-xs font-semibold text-on-surface dark:text-white">
                                {getPermissionLabelUz(key)}
                              </div>
                              <p className="text-[11px] font-mono text-outline dark:text-slate-400">
                                {key}
                              </p>
                            </div>

                            <button
                              type="button"
                              role="switch"
                              aria-checked={active}
                              disabled={isSystemRole}
                              onClick={() => toggleItem(key)}
                              className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                                isSystemRole
                                  ? 'opacity-50 cursor-not-allowed'
                                  : 'cursor-pointer'
                              } ${
                                active
                                  ? 'bg-primary justify-end'
                                  : 'bg-surface-container-highest dark:bg-slate-700 justify-start'
                              }`}
                            >
                              <span className="w-4.5 h-4.5 rounded-full bg-white shadow-xs" />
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
        )}

        {editingId && !isSystemRole && (
          <button
            type="button"
            onClick={async () => {
              await deleteCustomRole(editingId);
              handleNewBlank();
            }}
            className="text-xs font-semibold text-error hover:underline self-center cursor-pointer"
          >
            Ushbu maxsus rolni o‘chirish
          </button>
        )}

        {/* Sticky Bottom CTA */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-surface-container dark:border-slate-800 px-4 py-3 pb-safe">
          <div className="max-w-4xl mx-auto flex items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              className="w-1/3 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={isSystemRole || saving || !name.trim()}
              className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              <span>
                {saving
                  ? 'Saqlanmoqda...'
                  : editingId
                  ? 'O‘zgarishlarni saqlash'
                  : 'Maxsus rolni yaratish'}
              </span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
