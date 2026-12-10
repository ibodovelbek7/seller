import React from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { Language } from '../types';

export const ProfileScreen: React.FC = () => {
  const {
    stores,
    products,
    orders,
    ownerProfile,
    smsBillingSettings,
    language,
    setLanguage,
    darkMode,
    toggleDarkMode,
    resetDemoData,
    logout,
    navigate,
    showToast,
  } = useApp();

  const totalTodayRevenue = stores.reduce((acc, s) => acc + s.todayRevenue, 0);

  return (
    <AppShell mode="tab" activeTab="profile" title="Profil" subtitle="OlibKel Seller">
      <div className="flex flex-col gap-5 pb-8 max-w-3xl mx-auto">
        {/* Merchant Profile Header Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <SafeImage
              src={ownerProfile.avatarUrl}
              alt={ownerProfile.shortName}
              className="w-16 h-16 rounded-2xl object-cover ring-2 ring-primary/20 shrink-0"
              fallbackIcon="person"
            />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-on-surface dark:text-white">
                  {ownerProfile.shortName}
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
                  <span className="material-symbols-outlined text-[13px]">verified</span>
                  OneID Tasdiqlangan
                </span>
              </div>
              <p className="text-sm text-on-surface-variant dark:text-slate-400 mt-0.5">
                {ownerProfile.primaryPhone}
              </p>
              <p className="text-xs text-outline mt-0.5">
                {ownerProfile.legalEntityName} · STIR: {ownerProfile.inn}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:items-end gap-2">
            <button
              type="button"
              onClick={() => navigate('owner-profile')}
              className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">badge</span>
              <span>Shaxsiy va Yuridik Ma’lumotlar</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('stores')}
              className="px-4 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container text-primary dark:text-emerald-400 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">storefront</span>
              <span>{stores.length} ta do‘konni ko‘rish</span>
            </button>
          </div>
        </section>

        {/* Cross-Store Summary Stats */}
        <section className="grid grid-cols-3 gap-3">
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm text-center">
            <div className="text-xs text-outline">Filiallar</div>
            <div className="text-xl font-bold text-on-surface dark:text-white mt-1 tabular-nums">
              {stores.length}
            </div>
          </div>
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm text-center">
            <div className="text-xs text-outline">Mahsulotlar</div>
            <div className="text-xl font-bold text-primary dark:text-emerald-400 mt-1 tabular-nums">
              {products.length}
            </div>
          </div>
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm text-center">
            <div className="text-xs text-outline">Buyurtmalar</div>
            <div className="text-xl font-bold text-on-surface dark:text-white mt-1 tabular-nums">
              {orders.length}
            </div>
          </div>
        </section>

        {/* Revenue Snapshot & Business Modules */}
        <section className="bg-gradient-to-br from-primary to-primary-container text-on-primary rounded-2xl p-5 shadow-md flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-white/80 font-medium">Bugungi umumiy tushum</div>
            <div className="text-2xl font-bold mt-1 tabular-nums">
              {formatSum(totalTodayRevenue)} so‘m
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('store-financials')}
            className="px-4 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold backdrop-blur-sm cursor-pointer"
          >
            Umumiy moliya
          </button>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => navigate('settlements')}
            className="text-left bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs flex items-center justify-between gap-3 hover:shadow-md transition-shadow cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[21px]">account_balance</span>
              </span>
              <div>
                <div className="text-sm font-bold text-on-surface dark:text-white">
                  Platforma Hisob-kitoblari
                </div>
                <div className="text-xs text-outline">To‘lovlar, bank rekvizitlari</div>
              </div>
            </div>
            <span className="material-symbols-outlined text-outline text-[19px]">chevron_right</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('sms-dashboard')}
            className="text-left bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs flex items-center justify-between gap-3 hover:shadow-md transition-shadow cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-tertiary/10 text-tertiary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[21px]">sms</span>
              </span>
              <div>
                <div className="text-sm font-bold text-on-surface dark:text-white">
                  SMS &amp; Aloqa Tahlili
                </div>
                <div className="text-xs text-outline tabular-nums">
                  Balans: {formatSum(smsBillingSettings.balance)} so‘m
                </div>
              </div>
            </div>
            <span className="material-symbols-outlined text-outline text-[19px]">chevron_right</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('store-notifications')}
            className="text-left bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs flex items-center justify-between gap-3 hover:shadow-md transition-shadow cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[21px]">notifications_active</span>
              </span>
              <div>
                <div className="text-sm font-bold text-on-surface dark:text-white">
                  Bildirishnoma Qoidalari
                </div>
                <div className="text-xs text-outline">Push, SMS va tinch soatlar</div>
              </div>
            </div>
            <span className="material-symbols-outlined text-outline text-[19px]">chevron_right</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('telegram-bot')}
            className="text-left bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs flex items-center justify-between gap-3 hover:shadow-md transition-shadow cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[21px]">smart_toy</span>
              </span>
              <div>
                <div className="text-sm font-bold text-on-surface dark:text-white">
                  Telegram Bot Ulanishi
                </div>
                <div className="text-xs text-outline">@OlibKelSellerBot</div>
              </div>
            </div>
            <span className="material-symbols-outlined text-outline text-[19px]">chevron_right</span>
          </button>
        </section>

        {/* Preferences & Settings */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-on-surface dark:text-white px-1">
            Ilova sozlamalari
          </h3>

          {/* Language Switcher */}
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-[22px]">translate</span>
              <div>
                <div className="text-sm font-semibold text-on-surface dark:text-white">
                  Interfeys tili
                </div>
                <div className="text-xs text-on-surface-variant dark:text-slate-400">
                  Kabinet tilini tanlang
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 bg-surface-container-lowest dark:bg-slate-900 p-1 rounded-lg shadow-sm">
              {(['uz', 'ru', 'en'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    setLanguage(lang);
                    showToast(`Til o‘zgartirildi: ${lang.toUpperCase()}`, 'language');
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase cursor-pointer ${
                    language === lang
                      ? 'bg-primary text-on-primary'
                      : 'text-outline hover:text-on-surface dark:hover:text-white'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>

          {/* Dark Mode Switch */}
          <label className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 cursor-pointer select-none">
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-[22px]">dark_mode</span>
              <div>
                <div className="text-sm font-semibold text-on-surface dark:text-white">
                  Tungi rejim (Dark Mode)
                </div>
                <div className="text-xs text-on-surface-variant dark:text-slate-400">
                  Kechki vaqtda ko‘zga qulay ko‘rinish
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={darkMode}
              onChange={toggleDarkMode}
              className="sr-only"
            />
            <span
              className={`relative w-12 h-7 rounded-full transition-colors p-0.5 ${
                darkMode ? 'bg-primary' : 'bg-outline-variant dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-6 h-6 bg-white rounded-full shadow transition-transform ${
                  darkMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </label>

          {/* Change Password */}
          <button
            type="button"
            onClick={() => navigate('change-password')}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-[22px]">
                lock_reset
              </span>
              <div>
                <div className="text-sm font-semibold text-on-surface dark:text-white">
                  Parolni o‘zgartirish
                </div>
                <div className="text-xs text-on-surface-variant dark:text-slate-400">
                  Hisobingiz kirish parolini yangilash
                </div>
              </div>
            </div>
            <span className="material-symbols-outlined text-outline text-[20px]">
              chevron_right
            </span>
          </button>

          {/* Support Link */}
          <a
            href="tel:+998712000000"
            className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-primary text-[22px]">
                support_agent
              </span>
              <div>
                <div className="text-sm font-semibold text-on-surface dark:text-white">
                  Hamkorlar qo‘llab-quvvatlash markazi
                </div>
                <div className="text-xs text-on-surface-variant dark:text-slate-400">
                  +998 (71) 200-00-00 · 24/7 aloqa
                </div>
              </div>
            </div>
            <span className="material-symbols-outlined text-outline text-[20px]">call</span>
          </a>

          {/* Reset Demo Data */}
          <button
            type="button"
            onClick={resetDemoData}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-amber-600 text-[22px]">
                restart_alt
              </span>
              <div>
                <div className="text-sm font-semibold text-on-surface dark:text-white">
                  Ma’lumotlarni boshlang‘ich holatga qaytarish
                </div>
                <div className="text-xs text-on-surface-variant dark:text-slate-400">
                  Demo do‘kon, mahsulot va buyurtmalarni tiklash
                </div>
              </div>
            </div>
            <span className="material-symbols-outlined text-outline text-[20px]">
              chevron_right
            </span>
          </button>
        </section>

        {/* Sign Out */}
        <button
          type="button"
          onClick={logout}
          className="w-full h-12 rounded-2xl bg-error-container/70 hover:bg-error-container text-error font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">logout</span>
          <span>Chiqish (Login ekranini ko‘rish)</span>
        </button>
      </div>
    </AppShell>
  );
};
