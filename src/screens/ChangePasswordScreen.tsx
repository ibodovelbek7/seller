import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { getReadableErrorMessage } from '../services/apiClient';
import { authApi } from '../services/authApi';

export const ChangePasswordScreen: React.FC = () => {
  const { goBack, showToast, ownerProfile } = useApp();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const isLengthValid = newPassword.length >= 6;
  const isDifferent = newPassword.length > 0 && newPassword !== currentPassword;
  const isMatchValid = confirmPassword.length > 0 && newPassword === confirmPassword;
  const canSubmit =
    currentPassword.trim().length > 0 &&
    isLengthValid &&
    isDifferent &&
    isMatchValid &&
    !submitting;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!currentPassword.trim()) {
      setError('Joriy parolni kiriting');
      return;
    }
    if (!isLengthValid) {
      setError('Yangi parol kamida 6 ta belgidan iborat bo‘lishi kerak');
      return;
    }
    if (newPassword === currentPassword) {
      setError('Yangi parol joriy paroldan farq qilishi kerak');
      return;
    }
    if (!isMatchValid) {
      setError('Yangi parol va tasdiqlash paroli mos kelmadi');
      return;
    }

    setSubmitting(true);
    try {
      await authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Parol muvaffaqiyatli yangilandi', 'success');
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Parolni o‘zgartirib bo‘lmadi'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Parolni o‘zgartirish"
      subtitle="Hisob xavfsizligi"
      activeTab="profile"
    >
      <div className="max-w-xl mx-auto space-y-5">
        <div className="rounded-2xl p-5 bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/80 dark:border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[24px]">lock_reset</span>
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-on-surface dark:text-white">
              Kabinet parolini yangilash
            </h2>
            <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
              {ownerProfile.primaryPhone
                ? `${ownerProfile.primaryPhone} hisobi uchun xavfsiz parol o‘rnating`
                : 'Hisobingiz xavfsizligi uchun kuchli paroldan foydalaning'}
            </p>
          </div>
        </div>

        {success && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 text-emerald-800 dark:text-emerald-200">
              <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5">
                check_circle
              </span>
              <div className="text-xs font-medium leading-relaxed">
                Parolingiz muvaffaqiyatli o‘zgartirildi. Keyingi kirishda yangi paroldan foydalaning.
              </div>
            </div>
            <button
              type="button"
              onClick={goBack}
              className="shrink-0 h-8 px-3 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
            >
              Ortga
            </button>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-error-container/80 dark:bg-rose-950/50 border border-error/25 flex items-start gap-2.5 text-on-error-container dark:text-rose-200">
            <span className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5">
              error_outline
            </span>
            <span className="text-xs font-medium leading-relaxed">{error}</span>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-surface-container/80 dark:border-slate-800 space-y-4"
        >
          {/* Current Password */}
          <div className="space-y-1.5">
            <label
              htmlFor="current-password"
              className="block text-xs font-semibold text-on-surface dark:text-slate-200"
            >
              Joriy parol
            </label>
            <div className="relative">
              <input
                id="current-password"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Amaldagi parolingizni kiriting"
                className="w-full h-12 pl-4 pr-11 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface dark:hover:text-white cursor-pointer"
                aria-label="Parolni ko‘rsatish"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showCurrent ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          {/* New Password */}
          <div className="space-y-1.5">
            <label
              htmlFor="new-password"
              className="block text-xs font-semibold text-on-surface dark:text-slate-200"
            >
              Yangi parol
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Kamida 6 ta belgi"
                className="w-full h-12 pl-4 pr-11 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface dark:hover:text-white cursor-pointer"
                aria-label="Yangi parolni ko‘rsatish"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showNew ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          {/* Confirm Password */}
          <div className="space-y-1.5">
            <label
              htmlFor="confirm-password"
              className="block text-xs font-semibold text-on-surface dark:text-slate-200"
            >
              Yangi parolni tasdiqlang
            </label>
            <div className="relative">
              <input
                id="confirm-password"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Yangi parolni qayta kiriting"
                className="w-full h-12 pl-4 pr-11 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface dark:hover:text-white cursor-pointer"
                aria-label="Tasdiqlash parolini ko‘rsatish"
              >
                <span className="material-symbols-outlined text-[20px]">
                  {showConfirm ? 'visibility_off' : 'visibility'}
                </span>
              </button>
            </div>
          </div>

          {/* Live Validation Checklist */}
          <div className="p-3.5 rounded-xl bg-surface-container-low/80 dark:bg-slate-800/60 space-y-2 text-xs">
            <div className={`flex items-center gap-2 ${isLengthValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-on-surface-variant dark:text-slate-400'}`}>
              <span className="material-symbols-outlined text-[16px]">
                {isLengthValid ? 'check_circle' : 'radio_button_unchecked'}
              </span>
              <span>Kamida 6 ta belgi</span>
            </div>
            <div className={`flex items-center gap-2 ${isDifferent ? 'text-emerald-600 dark:text-emerald-400' : 'text-on-surface-variant dark:text-slate-400'}`}>
              <span className="material-symbols-outlined text-[16px]">
                {isDifferent ? 'check_circle' : 'radio_button_unchecked'}
              </span>
              <span>Joriy paroldan farq qiladi</span>
            </div>
            <div className={`flex items-center gap-2 ${isMatchValid ? 'text-emerald-600 dark:text-emerald-400' : 'text-on-surface-variant dark:text-slate-400'}`}>
              <span className="material-symbols-outlined text-[16px]">
                {isMatchValid ? 'check_circle' : 'radio_button_unchecked'}
              </span>
              <span>Tasdiqlash paroli bilan mos keladi</span>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={goBack}
              className="h-11 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200 text-sm font-semibold hover:bg-surface-container cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="h-11 px-5 rounded-xl bg-primary text-on-primary text-sm font-bold hover:bg-primary-container transition-colors disabled:opacity-50 cursor-pointer inline-flex items-center gap-2"
            >
              {submitting && (
                <span className="material-symbols-outlined text-[18px] animate-spin">
                  progress_activity
                </span>
              )}
              <span>{submitting ? 'Saqlanmoqda...' : 'Parolni saqlash'}</span>
            </button>
          </div>
        </form>
      </div>
    </AppShell>
  );
};
