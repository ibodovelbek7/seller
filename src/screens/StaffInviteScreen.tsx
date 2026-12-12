import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { getPermissionLabelUz, normalizePhoneUzE164 } from '../utils/staffHelpers';

export const StaffInviteScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    customRoles,
    staffLoading,
    inviteStaffMember,
    navigate,
  } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [phoneDigits, setPhoneDigits] = useState('');
  const [fullName, setFullName] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState<string>(customRoles[0]?.id || '');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!selectedRoleId && customRoles.length > 0) {
      setSelectedRoleId(customRoles[0].id);
    }
  }, [customRoles, selectedRoleId]);

  const normalizedPhone = normalizePhoneUzE164(phoneDigits);
  const isFormValid =
    Boolean(normalizedPhone) &&
    fullName.trim().length > 0 &&
    Boolean(selectedRoleId) &&
    !submitting;

  const activeRole = useMemo(
    () => customRoles.find((r) => r.id === selectedRoleId) || customRoles[0] || null,
    [customRoles, selectedRoleId]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || !normalizedPhone || !fullName.trim() || !activeRole) return;
    setSubmitting(true);
    try {
      const inv = await inviteStaffMember({
        storeId: store.id,
        fullName: fullName.trim(),
        phone: normalizedPhone,
        roleId: Number(activeRole.id),
        note: note.trim() || undefined,
      });
      if (inv) {
        navigate('staff-invitation', { invitationId: inv.id });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!store) {
    return (
      <AppShell mode="stack" title="Yangi Xodimni Taklif Qilish">
        <div className="p-8 text-center text-sm text-outline">Do‘kon topilmadi.</div>
      </AppShell>
    );
  }

  return (
    <AppShell mode="stack" title="Yangi Xodimni Taklif Qilish">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 pb-28 max-w-3xl mx-auto">
        {/* Top Context Card */}
        <div className="bg-surface-container-low dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">storefront</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Biriktiriluvchi filial
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                Aktiv
              </span>
            </div>
            <h2 className="text-sm font-bold text-on-surface dark:text-white mt-0.5">
              {store.name}
            </h2>
            <p className="text-xs text-outline dark:text-slate-400 mt-0.5 leading-snug">
              Taklif 7 kun amal qiladi. Telefon raqami bo‘yicha OlibKel tizimida ro‘yxatdan o‘tgan faol foydalanuvchi bo‘lishi kerak.
            </p>
          </div>
        </div>

        {/* STEP 1: Candidate Phone & Full Name */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Nomzod ma’lumotlari
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-primary">Majburiy</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block">
              Telefon raqami (OlibKel akkaunti) *
            </label>
            <div className="relative flex items-center bg-surface-container-low dark:bg-slate-800 rounded-xl h-12 px-3 border border-surface-container dark:border-slate-700 focus-within:ring-2 focus-within:ring-primary/40">
              <span className="text-xs font-bold text-on-surface dark:text-white pr-2.5 border-r border-surface-container dark:border-slate-700 shrink-0">
                UZ +998
              </span>
              <input
                type="tel"
                inputMode="numeric"
                required
                value={phoneDigits}
                onChange={(e) => setPhoneDigits(e.target.value)}
                placeholder="90 123 45 67"
                className="w-full h-full bg-transparent pl-3 pr-8 text-sm font-semibold text-on-surface dark:text-white tracking-wide focus:outline-none tabular-nums"
              />
              {normalizedPhone && (
                <span className="material-symbols-outlined material-symbols-filled text-[20px] text-primary">
                  check_circle
                </span>
              )}
            </div>
            <p className="text-[11px] text-outline dark:text-slate-400">
              {normalizedPhone
                ? `Yuboriladigan format: ${normalizedPhone}`
                : '9 xonali raqam kiriting (masalan: 90 123 45 67)'}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block">
              Xodim F.I.Sh *
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Masalan: Ali Valiyev"
              className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white border border-surface-container dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>

        {/* STEP 2: Role Selection from real GET /stores/{store_id}/roles */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Lavozim va rol tanlash
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('custom-role-editor')}
              className="text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              + Yangi rol
            </button>
          </div>

          {customRoles.length === 0 ? (
            <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-4 text-xs text-outline">
              {staffLoading
                ? 'Rollar yuklanmoqda...'
                : 'Filial uchun rollar topilmadi. Avval maxsus rol yarating.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {customRoles.map((role) => {
                const active = activeRole?.id === role.id;
                return (
                  <button
                    key={role.id}
                    type="button"
                    onClick={() => setSelectedRoleId(role.id)}
                    className={`flex items-center gap-2.5 p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-primary/10 border-primary/40 shadow-sm'
                        : 'bg-surface-container-low dark:bg-slate-800 border-transparent hover:border-surface-container-high'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        active ? 'text-primary material-symbols-filled' : 'text-outline'
                      }`}
                    >
                      {role.isSystem ? 'verified_user' : 'tune'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                        {role.name}
                      </div>
                      <div className="text-[11px] text-outline dark:text-slate-400 truncate">
                        {role.permissionKeys.length} ta ruxsat · {role.updatedAtLabel}
                      </div>
                    </div>
                    {active && (
                      <span className="material-symbols-outlined text-[16px] text-primary">
                        check
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected Role Permissions Preview */}
          {activeRole && (
            <div className="bg-surface-container-low dark:bg-slate-800/60 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-on-surface dark:text-white">
                  “{activeRole.name}” roli ruxsatlari
                </span>
                <span className="text-primary font-semibold tabular-nums">
                  {activeRole.permissionKeys.length} ta
                </span>
              </div>
              {activeRole.permissionKeys.length === 0 ? (
                <p className="text-xs text-outline">Ruxsatlar biriktirilmagan</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeRole.permissionKeys.map((key) => (
                    <span
                      key={key}
                      className="px-2 py-0.5 rounded-md bg-surface-container-lowest dark:bg-slate-900 text-[11px] font-medium text-on-surface dark:text-slate-200 border border-surface-container dark:border-slate-700"
                    >
                      {getPermissionLabelUz(key)}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* STEP 3: Invitation Note */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center">
                3
              </span>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Taklif xabari / Izoh
              </h3>
            </div>
            <span className="text-[11px] text-outline">Ixtiyoriy</span>
          </div>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Xodim uchun taklif izohi yozing (ixtiyoriy)..."
            className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white border border-surface-container dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
          />
        </div>

        {/* Sticky Submit Footer */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-30 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800 p-4">
          <div className="max-w-3xl mx-auto">
            <button
              type="submit"
              disabled={!isFormValid}
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-bold text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">send</span>
              <span>{submitting ? 'Yuborilmoqda...' : 'Taklif yuborish'}</span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
