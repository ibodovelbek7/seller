import React from 'react';
import { useApp } from '../context/AppContext';

export const LogoutConfirmModal: React.FC = () => {
  const { isAuthenticated, logoutConfirmOpen, logout, cancelLogout } = useApp();
  if (!isAuthenticated || !logoutConfirmOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      onClick={cancelLogout}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="logout-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && cancelLogout()}
        className="w-full max-w-sm rounded-2xl p-5 space-y-4 shadow-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800"
      >
        <div>
          <h3 id="logout-title" className="text-base font-bold text-on-surface dark:text-white">
            Hisobdan chiqasizmi?
          </h3>
          <p className="mt-1 text-sm text-on-surface-variant dark:text-slate-400">
            Qayta kirish uchun telefon raqami va parol kerak bo‘ladi.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            autoFocus
            onClick={cancelLogout}
            className="flex-1 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-sm font-semibold cursor-pointer"
          >
            Bekor qilish
          </button>
          <button
            type="button"
            onClick={logout}
            className="flex-1 h-11 rounded-xl bg-error text-on-error text-sm font-semibold cursor-pointer"
          >
            Chiqish
          </button>
        </div>
      </div>
    </div>
  );
};
