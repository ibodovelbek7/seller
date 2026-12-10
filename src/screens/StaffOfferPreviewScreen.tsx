import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum, PERMISSION_GROUPS } from '../data/seedData';

export const StaffOfferPreviewScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffInvitations,
    selectedInvitationId,
    ownerProfile,
    respondToStaffOffer,
    navigate,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const invitation =
    staffInvitations.find((i) => i.id === selectedInvitationId) ||
    staffInvitations[0];

  const [acceptOpen, setAcceptOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [declineReason, setDeclineReason] = useState('');

  if (!invitation) {
    return (
      <AppShell mode="stack" title="Taklif Ko‘rinishi">
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center">
          <p className="text-sm text-outline">Taklif topilmadi.</p>
        </div>
      </AppShell>
    );
  }

  const invStore = stores.find((s) => s.id === invitation.storeId) || store;
  const permLabels = new Map<string, string>();
  PERMISSION_GROUPS.forEach((g) => g.items.forEach((it) => permLabels.set(it.key, it.title)));

  const handleAccept = async () => {
    await respondToStaffOffer(invitation.id, true);
    setAcceptOpen(false);
    navigate('staff-invitation', { invitationId: invitation.id });
  };

  const handleDecline = async () => {
    await respondToStaffOffer(invitation.id, false);
    setDeclineOpen(false);
    setDeclineReason('');
    navigate('staff-invitation', { invitationId: invitation.id });
  };

  return (
    <AppShell
      mode="stack"
      title="Ishga Taklif Ko‘rinishi"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200 text-[10px] font-bold">
          Nomzod ekrani
        </span>
      }
    >
      <div className="flex flex-col gap-5 pb-28 max-w-2xl mx-auto">
        {/* Store Header Hero Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl overflow-hidden shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="relative h-36 bg-surface-container">
            <SafeImage
              src={invStore.coverImage}
              alt={invStore.name}
              className="w-full h-full object-cover"
              fallbackIcon="storefront"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/25 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-3">
              <div className="text-white min-w-0">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold inline-flex items-center gap-1 mb-1">
                  <span className="material-symbols-outlined text-[12px]">verified</span>
                  Rasmiy Hamkor Do‘kon
                </span>
                <h2 className="text-base font-bold truncate">{invStore.name}</h2>
                <p className="text-[11px] text-white/80 truncate">{invStore.address}</p>
              </div>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-outline dark:text-slate-400">Taklif etilgan nomzod:</span>
              <span className="font-bold text-on-surface dark:text-white">
                {invitation.fullName}
              </span>
            </div>

            {invitation.note && (
              <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-primary">
                  <span className="material-symbols-outlined text-[16px]">format_quote</span>
                  <span>{ownerProfile.shortName} (Do‘kon egasi) xabari:</span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-300 italic leading-relaxed">
                  “{invitation.note}”
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Guaranteed Monthly Salary Gradient Card */}
        <div className="rounded-2xl p-5 bg-gradient-to-br from-emerald-700 to-emerald-900 text-white shadow-lg space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
              Taklif etilayotgan lavozim va maosh
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-bold">
              {invitation.code}
            </span>
          </div>
          <div>
            <div className="text-sm font-semibold text-emerald-100">{invitation.customTitle}</div>
            <div className="text-3xl font-bold mt-1 tabular-nums">
              {formatSum(invitation.monthlySalary)}{' '}
              <span className="text-sm font-normal text-emerald-100">so‘m / oy</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/15 text-xs">
            <div>
              <span className="text-emerald-200 block text-[11px]">To‘lov sanasi</span>
              <span className="font-bold">Har oyning {invitation.paymentDay}-kunida</span>
            </div>
            <div>
              <span className="text-emerald-200 block text-[11px]">Ish boshlash</span>
              <span className="font-bold">{invitation.startDateLabel}</span>
            </div>
          </div>
        </div>

        {/* Permissions Transparency Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-on-surface dark:text-white">
            Sizga beriladigan tizim huquqlari
          </h3>
          <div className="space-y-2">
            {invitation.permissionKeys.slice(0, 5).map((key) => (
              <div
                key={key}
                className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="material-symbols-outlined material-symbols-filled text-[18px] text-primary shrink-0">
                    check_circle
                  </span>
                  <span className="text-xs font-medium text-on-surface dark:text-white truncate">
                    {permLabels.get(key) || key}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-primary shrink-0">Ochiq</span>
              </div>
            ))}
            <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 opacity-75">
              <div className="flex items-center gap-2 min-w-0">
                <span className="material-symbols-outlined text-[18px] text-outline shrink-0">
                  lock
                </span>
                <span className="text-xs text-outline dark:text-slate-400 truncate">
                  Do‘kon sof foydasi va bank hisob-kitoblari
                </span>
              </div>
              <span className="text-[11px] font-semibold text-outline shrink-0">Yopiq</span>
            </div>
          </div>
        </div>

        {/* Two-tier Acceptance Notice */}
        <div className="rounded-2xl bg-blue-50/80 dark:bg-blue-950/25 border border-blue-200 dark:border-blue-800/50 p-4 flex items-start gap-3">
          <span className="material-symbols-outlined text-[20px] text-blue-600 dark:text-blue-300 shrink-0">
            info
          </span>
          <p className="text-xs text-blue-950 dark:text-blue-200 leading-relaxed">
            Taklifni qabul qilganingizdan so‘ng do‘kon egasi yakuniy tasdiqni bosadi va sizning shaxsiy ishchi kabinetingiz faollashadi.
          </p>
        </div>

        {/* Sticky Accept / Decline Actions */}
        {(invitation.status === 'pending_acceptance' ||
          invitation.status === 'accepted_awaiting_owner') && (
          <div className="fixed bottom-0 inset-x-0 lg:left-72 z-30 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800 p-4">
            <div className="max-w-2xl mx-auto grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeclineOpen(true)}
                className="h-12 rounded-xl bg-error-container/70 hover:bg-error-container text-on-error-container text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
                <span>Rad etish</span>
              </button>
              <button
                type="button"
                onClick={() => setAcceptOpen(true)}
                className="h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs sm:text-sm font-bold shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">check_circle</span>
                <span>Taklifni qabul qilish</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Accept Confirmation Modal */}
      {acceptOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">task_alt</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Taklifni qabul qilasizmi?
                </h3>
                <p className="text-xs text-outline dark:text-slate-400">
                  {invStore.name} shartlari tasdiqlanadi va rahbariyatga yuboriladi.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setAcceptOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleAccept}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Ha, qabul qilaman
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Decline Modal */}
      {declineOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-on-surface dark:text-white">
              Taklifni rad etish
            </h3>
            <textarea
              rows={3}
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="Sababini ko‘rsating (ixtiyoriy)..."
              className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white border border-surface-container dark:border-slate-700 focus:outline-none resize-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeclineOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Orqaga
              </button>
              <button
                type="button"
                onClick={handleDecline}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
              >
                Rad etish
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
