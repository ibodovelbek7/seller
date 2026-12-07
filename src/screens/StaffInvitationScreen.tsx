import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum, PERMISSION_GROUPS } from '../data/seedData';

export const StaffInvitationScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffInvitations,
    selectedInvitationId,
    ownerProfile,
    approveStaffInvitation,
    rejectStaffInvitation,
    cancelStaffInvitation,
    resendStaffInvitation,
    navigate,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const invitation =
    staffInvitations.find((i) => i.id === selectedInvitationId) ||
    staffInvitations.find((i) => i.storeId === store.id) ||
    staffInvitations[0];

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  if (!invitation) {
    return (
      <AppShell mode="stack" title="Taklif Tafsilotlari">
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center">
          <p className="text-sm text-outline">Taklif topilmadi.</p>
        </div>
      </AppShell>
    );
  }

  const invStore = stores.find((s) => s.id === invitation.storeId) || store;
  const initials = invitation.fullName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const permLabels = new Map<string, string>();
  PERMISSION_GROUPS.forEach((g) => g.items.forEach((it) => permLabels.set(it.key, it.title)));

  const currentStep =
    invitation.status === 'pending_acceptance'
      ? 2
      : invitation.status === 'accepted_awaiting_owner'
      ? 4
      : invitation.status === 'approved'
      ? 5
      : 4;

  const isDecisionAvailable =
    invitation.status === 'pending_acceptance' ||
    invitation.status === 'accepted_awaiting_owner';

  const handleApprove = () => {
    const created = approveStaffInvitation(invitation.id);
    if (created) {
      navigate('staff-profile', { staffId: created.id });
    }
  };

  const handleConfirmReject = () => {
    rejectStaffInvitation(invitation.id, rejectReason);
    setRejectModalOpen(false);
    setRejectReason('');
  };

  const handleConfirmCancel = () => {
    cancelStaffInvitation(invitation.id);
    setCancelModalOpen(false);
    navigate('staff', { storeId: invStore.id });
  };

  return (
    <AppShell
      mode="stack"
      title="Taklif Tafsilotlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-mono font-bold">
          {invitation.code}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => navigate('staff-offer-preview', { invitationId: invitation.id })}
          className="px-3 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-xs font-bold text-primary flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">visibility</span>
          <span className="hidden sm:inline">Xodim ko‘rinishi</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-12 max-w-3xl mx-auto">
        {/* Status Highlight Alert Banner */}
        <div
          className={`rounded-2xl p-4 border shadow-sm ${
            invitation.status === 'accepted_awaiting_owner'
              ? 'bg-amber-50/90 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/60'
              : invitation.status === 'approved'
              ? 'bg-emerald-50/90 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60'
              : invitation.status === 'rejected' || invitation.status === 'cancelled'
              ? 'bg-error-container/50 dark:bg-red-950/25 border-red-200 dark:border-red-900/50'
              : 'bg-blue-50/90 dark:bg-blue-950/25 border-blue-200 dark:border-blue-800/60'
          }`}
        >
          <div className="flex items-start gap-3">
            <span className="relative flex h-3 w-3 mt-1.5 shrink-0">
              {invitation.status === 'accepted_awaiting_owner' && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              )}
              <span
                className={`relative inline-flex rounded-full h-3 w-3 ${
                  invitation.status === 'accepted_awaiting_owner'
                    ? 'bg-amber-500'
                    : invitation.status === 'approved'
                    ? 'bg-emerald-500'
                    : invitation.status === 'rejected' || invitation.status === 'cancelled'
                    ? 'bg-error'
                    : 'bg-blue-500'
                }`}
              />
            </span>
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-container-lowest/80 dark:bg-slate-900/70 text-[11px] font-bold uppercase tracking-wide text-on-surface dark:text-white">
                <span className="material-symbols-outlined text-[14px]">
                  {invitation.status === 'approved'
                    ? 'verified'
                    : invitation.status === 'accepted_awaiting_owner'
                    ? 'hourglass_top'
                    : invitation.status === 'pending_acceptance'
                    ? 'mark_email_unread'
                    : 'block'}
                </span>
                <span>
                  {invitation.status === 'accepted_awaiting_owner'
                    ? 'Xodim qabul qildi • Tasdiqlash kutilmoqda'
                    : invitation.status === 'pending_acceptance'
                    ? 'Nomzod javobi kutilmoqda'
                    : invitation.status === 'approved'
                    ? 'Tasdiqlandi va faollashtirildi'
                    : invitation.status === 'rejected'
                    ? 'Rad etilgan taklif'
                    : 'Bekor qilingan taklif'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-on-surface dark:text-slate-200 leading-relaxed">
                {invitation.status === 'accepted_awaiting_owner'
                  ? `${invitation.fullName} taklif shartlariga rozi bo‘ldi. Tizimga to‘liq operatsion kirish huquqini ochish uchun do‘kon egasining yakuniy tasdig‘i zarur.`
                  : invitation.status === 'pending_acceptance'
                  ? `${invitation.fullName} ga SMS havola yuborilgan. Nomzod shartlarni ko‘rib chiqib qabul qilganidan so‘ng sizga tasdiq bildirishnomasi keladi.`
                  : invitation.status === 'approved'
                  ? `${invitation.fullName} filial tizimiga rasman qo‘shildi va ishchi interfeysi ochildi.`
                  : invitation.rejectionReason || 'Ushbu taklif yakunlangan yoki bekor qilingan.'}
              </p>
            </div>
          </div>
        </div>

        {/* Candidate Profile Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-outline dark:text-slate-400">
              Taklif etilgan nomzod
            </span>
            <button
              type="button"
              onClick={() => navigate('staff-offer-preview', { invitationId: invitation.id })}
              className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Xodim ko‘rinishini ochish</span>
              <span className="material-symbols-outlined text-[15px]">open_in_new</span>
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <div className="w-16 h-16 rounded-full bg-primary text-on-primary flex items-center justify-center text-xl font-bold">
                {initials}
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                <span className="material-symbols-outlined text-[14px]">verified</span>
              </div>
            </div>
            <div className="min-w-0 space-y-1">
              <h2 className="text-lg font-bold text-on-surface dark:text-white truncate">
                {invitation.fullName}
              </h2>
              <div className="text-xs text-on-surface-variant dark:text-slate-300 flex items-center gap-1.5 tabular-nums">
                <span className="material-symbols-outlined text-[15px] text-primary">phone</span>
                <span>{invitation.phone}</span>
              </div>
              <div className="text-xs text-outline dark:text-slate-400 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[15px] text-primary">storefront</span>
                <span className="truncate">{invStore.name}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Proposed Employment Terms */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">assignment</span>
              </div>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Kelishilgan shartlar
              </h3>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container dark:bg-slate-800 text-[11px] font-semibold text-outline">
              Rasmiy taklif
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-surface-container-low dark:bg-slate-800 rounded-xl p-3">
              <span className="text-[11px] text-outline dark:text-slate-400 block">Lavozim</span>
              <span className="text-xs sm:text-sm font-bold text-on-surface dark:text-white block mt-0.5 truncate">
                {invitation.customTitle}
              </span>
            </div>
            <div className="bg-surface-container-low dark:bg-slate-800 rounded-xl p-3">
              <span className="text-[11px] text-outline dark:text-slate-400 block">Oylik maosh</span>
              <span className="text-xs sm:text-sm font-bold text-primary block mt-0.5 tabular-nums">
                {formatSum(invitation.monthlySalary)} so‘m
              </span>
              <span className="text-[10px] text-outline dark:text-slate-400">
                Har oyning {invitation.paymentDay}-kunida
              </span>
            </div>
            <div className="bg-surface-container-low dark:bg-slate-800 rounded-xl p-3">
              <span className="text-[11px] text-outline dark:text-slate-400 block">Ish boshlash</span>
              <span className="text-xs sm:text-sm font-bold text-on-surface dark:text-white block mt-0.5">
                {invitation.startDateLabel}
              </span>
            </div>
            <div className="bg-surface-container-low dark:bg-slate-800 rounded-xl p-3">
              <span className="text-[11px] text-outline dark:text-slate-400 block">Huquq paketi</span>
              <span className="text-xs sm:text-sm font-bold text-on-surface dark:text-white block mt-0.5 tabular-nums">
                {invitation.permissionKeys.length} ta amal faol
              </span>
            </div>
          </div>
        </div>

        {/* 5-Step State Machine Timeline */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[18px]">timeline</span>
              </div>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Bosqichlar ketma-ketligi
              </h3>
            </div>
            <span className="text-xs font-bold text-primary tabular-nums">
              {currentStep} / 5 BOSQICH
            </span>
          </div>

          <div className="relative pl-8 space-y-5 before:content-[''] before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-surface-container-high dark:before:bg-slate-800">
            {[
              {
                step: 1,
                title: '1. Taklif yuborildi',
                time: invitation.invitedAtLabel,
                desc: `${ownerProfile.shortName} tomonidan shakllantirildi`,
              },
              {
                step: 2,
                title: '2. Xabarnoma yetkazildi',
                time: invitation.invitedAtLabel,
                desc: 'SMS xabarnoma va mobil havola orqali yuborildi',
              },
              {
                step: 3,
                title: '3. Nomzod shartlarni qabul qildi',
                time: invitation.acceptedAtLabel || 'Kutilmoqda',
                desc:
                  currentStep >= 3
                    ? `${invitation.fullName} mehnat va to‘lov shartlariga rozi bo‘ldi`
                    : 'Nomzodning ilova orqali tasdig‘i kutilmoqda',
              },
              {
                step: 4,
                title: '4. Egasining yakuniy tasdig‘i',
                time:
                  invitation.status === 'approved'
                    ? 'Tasdiqlandi'
                    : currentStep === 4
                    ? 'Kutilmoqda'
                    : 'Navbatda',
                desc: 'Do‘kon egasi tasdiqlashi bilan xodimga ishchi interfeysi ochiladi.',
              },
              {
                step: 5,
                title: '5. Tizimda to‘liq faollashish',
                time: invitation.status === 'approved' ? 'Faol' : 'Kelgusi',
                desc: 'POS kassa, ombor va buyurtma amallari ishga tushiriladi',
              },
            ].map((item) => {
              const completed =
                invitation.status === 'approved' ? true : item.step < currentStep;
              const isCurrent =
                invitation.status !== 'approved' && item.step === currentStep;
              return (
                <div key={item.step} className="relative">
                  <div
                    className={`absolute -left-8 top-0.5 w-6 h-6 rounded-full flex items-center justify-center text-white shadow-xs ${
                      completed
                        ? 'bg-primary'
                        : isCurrent
                        ? 'bg-amber-500 ring-4 ring-amber-100 dark:ring-amber-950/60'
                        : 'bg-surface-container-high dark:bg-slate-800 text-outline'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      {completed ? 'check' : isCurrent ? 'lock_clock' : 'radio_button_unchecked'}
                    </span>
                  </div>
                  <div
                    className={`rounded-xl p-2.5 ${
                      isCurrent
                        ? 'bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/50'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-on-surface dark:text-white">
                        {item.title}
                      </span>
                      <span className="text-[11px] font-semibold text-outline dark:text-slate-400">
                        {item.time}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Assigned Permissions Preview */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Biriktirilgan amallar ({invitation.permissionKeys.length})
            </h3>
            <button
              type="button"
              onClick={() => navigate('staff-roles')}
              className="text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              Matritsani ochish
            </button>
          </div>
          <div className="space-y-2">
            {invitation.permissionKeys.slice(0, 5).map((key) => (
              <div
                key={key}
                className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="material-symbols-outlined text-[18px] text-primary">
                    check_circle
                  </span>
                  <span className="text-xs font-medium text-on-surface dark:text-white truncate">
                    {permLabels.get(key) || key}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
                  Faol
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Owner Decision Frame */}
        {isDecisionAvailable && (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3.5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">verified_user</span>
              </div>
              <div>
                <h4 className="text-sm font-bold text-on-surface dark:text-white">
                  Egasi sifatida yakuniy qaror
                </h4>
                <p className="text-xs text-outline dark:text-slate-400 mt-0.5 leading-relaxed">
                  Tasdiqlasangiz, {invitation.fullName} {invStore.name} tizimida ish boshlashi va POS/ombor amallarini bajarishi mumkin bo‘ladi.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleApprove}
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
              <span>Xodimni tasdiqlash va faollashtirish</span>
            </button>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {invitation.status === 'pending_acceptance' && (
                <button
                  type="button"
                  onClick={() => resendStaffInvitation(invitation.id)}
                  className="h-10 rounded-xl bg-blue-100 hover:bg-blue-200 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">sms</span>
                  <span>Qayta yuborish</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setRejectModalOpen(true)}
                className="h-10 rounded-xl bg-error-container/70 hover:bg-error-container text-on-error-container text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">block</span>
                <span>Rad etish</span>
              </button>
              <button
                type="button"
                onClick={() => setCancelModalOpen(true)}
                className="h-10 rounded-xl bg-surface-container dark:bg-slate-800 hover:bg-surface-container-high text-on-surface-variant dark:text-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">cancel</span>
                <span>Bekor qilish</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Reject Bottom-Sheet Modal */}
      {rejectModalOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">warning</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Taklifni rad etmoqchimisiz?
                </h3>
                <p className="text-xs text-outline dark:text-slate-400">
                  {invitation.fullName} ga rad etish sababi xabar qilinadi.
                </p>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Rad etish sababi
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Masalan: Shtat to‘ldirildi yoki boshqa nomzod tanlandi..."
                className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white border border-surface-container dark:border-slate-700 focus:outline-none resize-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Qaytish
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
              >
                Tasdiqlayman
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel Invitation Modal */}
      {cancelModalOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-on-surface dark:text-white">
              Taklifni bekor qilish
            </h3>
            <p className="text-xs text-outline dark:text-slate-400">
              {invitation.fullName} uchun yuborilgan {invitation.code} taklifnomasi bekor qilinadi.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCancelModalOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Orqaga
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
