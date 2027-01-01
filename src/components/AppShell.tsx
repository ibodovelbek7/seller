import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { ScreenId } from '../types';
import { BrandMark } from './BrandMark';
import { SafeImage } from './SafeImage';
import { ScreenSkeleton } from './Skeleton';

interface AppShellProps {
  children: React.ReactNode;
  mode: 'tab' | 'stack';
  title: string;
  subtitle?: string;
  activeTab?: 'dashboard' | 'stores' | 'orders' | 'profile';
  rightAction?: React.ReactNode;
  headerBadge?: React.ReactNode;
  useCloseIcon?: boolean;
  loading?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  mode,
  title,
  subtitle = 'OlibKel Seller',
  activeTab,
  rightAction,
  headerBadge,
  useCloseIcon = false,
  loading = false,
}) => {
  const {
    screen,
    navigate,
    goBack,
    orders,
    ordersSummaryBadges,
    notifications,
    unreadNotificationsCount,
    markNotificationsRead,
    markNotificationRead,
    stores,
    storesLoading,
    bootstrapLoading,
    selectedStoreId,
    selectStore,
    ownerProfile,
    requestLogout,
  } = useApp();

  const [notifOpen, setNotifOpen] = useState(false);

  const skeletonVariant: 'dashboard' | 'list' | 'form' =
    screen === 'dashboard' ||
    screen === 'payroll' ||
    screen === 'store-financials' ||
    screen === 'expense-analytics' ||
    screen === 'pos-analytics'
      ? 'dashboard'
      : screen === 'custom-role-editor' ||
        screen === 'salary-settings' ||
        screen === 'salary-payment' ||
        screen === 'add-product' ||
        screen === 'edit-product' ||
        screen === 'edit-store' ||
        screen === 'staff-invite' ||
        screen === 'add-expense' ||
        screen === 'add-debt' ||
        screen === 'repay-debt' ||
        screen === 'pos-cart' ||
        screen === 'pos-nasiya-setup' ||
        screen === 'pos-new-debtor' ||
        screen === 'change-password'
      ? 'form'
      : 'list';

  const pendingCount =
    ordersSummaryBadges?.new_count ?? orders.filter((o) => o.status === 'pending').length;
  const unreadCount = unreadNotificationsCount;
  const currentStore = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const navItems: {
    id: 'dashboard' | 'stores' | 'orders' | 'profile';
    target: ScreenId;
    label: string;
    icon: string;
    badge?: number;
  }[] = [
    { id: 'dashboard', target: 'dashboard', label: 'Bosh sahifa', icon: 'dashboard' },
    { id: 'stores', target: 'stores', label: 'Do‘konlar', icon: 'storefront' },
    {
      id: 'orders',
      target: 'orders',
      label: 'Buyurtmalar',
      icon: 'package_2',
      badge: pendingCount,
    },
    { id: 'profile', target: 'profile', label: 'Profil', icon: 'person' },
  ];

  const resolvedActiveTab =
    activeTab ||
    (screen === 'dashboard' || screen === 'global-analytics'
      ? 'dashboard'
      : screen === 'orders' || screen === 'order-detail'
      ? 'orders'
      : screen === 'profile' || screen === 'owner-profile' || screen === 'change-password'
      ? 'profile'
      : 'stores');

  return (
    <div className="min-h-screen bg-background dark:bg-slate-950 text-on-surface dark:text-slate-100 flex">
      {/* Desktop Left Sidebar (lg+) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:fixed lg:inset-y-0 lg:left-0 bg-surface-container-lowest dark:bg-slate-900 border-r border-surface-container dark:border-slate-800 z-40">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-surface-container dark:border-slate-800">
          <BrandMark className="h-9 w-9" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-outline dark:text-slate-400">
              OlibKel Seller
            </div>
            <div className="text-[15px] font-bold text-on-surface dark:text-white truncate">
              Biznes Kabinet
            </div>
          </div>
        </div>

        {/* Active Branch Quick Switcher */}
        <div className="p-4 border-b border-surface-container dark:border-slate-800">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-outline dark:text-slate-400 mb-2">
            Joriy filial
          </div>
          {(storesLoading || bootstrapLoading) && stores.length === 0 ? (
            <div className="h-10 rounded-xl skeleton-shimmer" />
          ) : stores.length === 0 ? (
            <div className="h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs text-outline flex items-center">
              Filiallar topilmadi
            </div>
          ) : (
            <div className="relative">
              <select
                aria-label="Joriy filialni tanlash"
                value={currentStore?.id ?? ''}
                onChange={(e) => selectStore(e.target.value)}
                className="w-full h-10 pl-3 pr-8 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-100 text-xs font-semibold appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <span className="material-symbols-outlined text-[18px] text-outline absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                expand_more
              </span>
            </div>
          )}
        </div>

        {/* Primary Desktop Navigation */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = resolvedActiveTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.target)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`material-symbols-outlined text-[21px] ${
                      isActive ? 'material-symbols-filled' : ''
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      isActive ? 'bg-white/20 text-white' : 'bg-error text-on-error'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Store Quick Tools Section on Desktop */}
          <div className="pt-5 mt-4 border-t border-surface-container dark:border-slate-800">
            <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-outline dark:text-slate-400">
              Filial bo‘limlari
            </div>
            {[
              { target: 'store-detail' as ScreenId, label: 'Do‘kon ko‘rinishi', icon: 'store' },
              { target: 'pos' as ScreenId, label: 'Kassa & POS Savdo', icon: 'point_of_sale' },
              { target: 'pos-cart' as ScreenId, label: 'Kassa Savatcha', icon: 'shopping_bag' },
              { target: 'pos-scanner' as ScreenId, label: 'Shtrix-kod Skaner', icon: 'barcode_scanner' },
              { target: 'pos-history' as ScreenId, label: 'Kassa Tarixi & Cheklar', icon: 'receipt_long' },
              { target: 'pos-shift' as ScreenId, label: 'Kassa Smena & Z-Hisobot', icon: 'assignment_turned_in' },
              { target: 'pos-shifts' as ScreenId, label: 'Smenalar tarixi', icon: 'history' },
              { target: 'pos-payment-qr' as ScreenId, label: 'To‘lov QR kodlari', icon: 'qr_code' },
              { target: 'pos-analytics' as ScreenId, label: 'Kassa Analitikasi', icon: 'analytics' },
              { target: 'nasiya' as ScreenId, label: 'Nasiya va Qarzlar', icon: 'credit_card' },
              { target: 'debt-calendar' as ScreenId, label: 'Nasiya To‘lov Taqvimi', icon: 'calendar_month' },
              { target: 'products' as ScreenId, label: 'Mahsulotlar (Katalog)', icon: 'inventory_2' },
              { target: 'warehouse' as ScreenId, label: 'Ombor va Nakladnoylar', icon: 'warehouse' },
              { target: 'suppliers' as ScreenId, label: 'Ta’minotchilar', icon: 'local_shipping' },
              { target: 'staff' as ScreenId, label: 'Xodimlar', icon: 'group' },
              { target: 'reviews' as ScreenId, label: 'Mijozlar Sharhlari', icon: 'reviews' },
              { target: 'working-hours' as ScreenId, label: 'Ish vaqtlari', icon: 'schedule' },
              { target: 'edit-store' as ScreenId, label: 'Do‘kon ma’lumotlari', icon: 'edit_note' },
              { target: 'store-logo' as ScreenId, label: 'Do‘kon logosi', icon: 'account_circle' },
              { target: 'gallery' as ScreenId, label: 'Do‘kon galereyasi', icon: 'photo_library' },
              { target: 'qr-code' as ScreenId, label: 'Do‘kon QR kodi', icon: 'qr_code_2' },
            ].map((sub) => {
              const isStaffRoute =
                screen === 'staff' ||
                screen === 'staff-invite' ||
                screen === 'staff-invitation' ||
                screen === 'staff-offer-preview' ||
                screen === 'staff-profile' ||
                screen === 'staff-roles' ||
                screen === 'custom-role-editor' ||
                screen === 'payroll' ||
                screen === 'salary-settings' ||
                screen === 'salary-payment' ||
                screen === 'salary-payment-history' ||
                screen === 'staff-audit';
              const active =
                sub.target === 'staff' ? isStaffRoute : screen === sub.target;
              return (
                <button
                  key={sub.target}
                  type="button"
                  onClick={() => navigate(sub.target)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-secondary-container/70 text-on-secondary-container font-semibold'
                      : 'text-on-surface-variant dark:text-slate-400 hover:bg-surface-container-low dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[19px]">{sub.icon}</span>
                  <span className="truncate">{sub.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 mt-3 border-t border-surface-container dark:border-slate-800">
            <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-outline dark:text-slate-400">
              Moliya va Tahlil
            </div>
            {[
              { target: 'store-financials' as ScreenId, label: 'Do‘kon Umumiy Moliyasi', icon: 'account_balance_wallet' },
              { target: 'global-analytics' as ScreenId, label: 'Umumiy Biznes Tahlili', icon: 'query_stats' },
              { target: 'store-analytics' as ScreenId, label: 'Filial Analitikasi', icon: 'analytics' },
              { target: 'product-analytics' as ScreenId, label: 'Mahsulotlar Analitikasi', icon: 'inventory' },
              { target: 'expenses' as ScreenId, label: 'Do‘kon Xarajatlari', icon: 'receipt_long' },
              { target: 'expense-analytics' as ScreenId, label: 'Xarajatlar Analitikasi', icon: 'monitoring' },
              { target: 'recurring-expenses' as ScreenId, label: 'Doimiy Xarajatlar', icon: 'event_repeat' },
              { target: 'expense-categories' as ScreenId, label: 'Xarajat Kategoriyalari', icon: 'category' },
              { target: 'settlements' as ScreenId, label: 'Platforma To‘lovlari', icon: 'account_balance' },
              { target: 'unsettled-orders' as ScreenId, label: 'Kutilayotgan Buyurtmalar', icon: 'hourglass_top' },
            ].map((sub) => {
              const active = screen === sub.target;
              return (
                <button
                  key={sub.target}
                  type="button"
                  onClick={() => navigate(sub.target)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-secondary-container/70 text-on-secondary-container font-semibold'
                      : 'text-on-surface-variant dark:text-slate-400 hover:bg-surface-container-low dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[19px]">{sub.icon}</span>
                  <span className="truncate">{sub.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-4 mt-3 border-t border-surface-container dark:border-slate-800">
            <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-outline dark:text-slate-400">
              Aloqa va Bildirishnomalar
            </div>
            {[
              { target: 'store-notifications' as ScreenId, label: 'Bildirishnoma Qoidalari', icon: 'notifications_active' },
              { target: 'sms-dashboard' as ScreenId, label: 'SMS Xabarnomalar Jurnali', icon: 'sms' },
              { target: 'sms-history' as ScreenId, label: 'Aloqa Tarixi', icon: 'history' },
            ].map((sub) => {
              const active = screen === sub.target;
              return (
                <button
                  key={sub.target}
                  type="button"
                  onClick={() => navigate(sub.target)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-secondary-container/70 text-on-secondary-container font-semibold'
                      : 'text-on-surface-variant dark:text-slate-400 hover:bg-surface-container-low dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[19px]">{sub.icon}</span>
                  <span className="truncate">{sub.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Merchant Footer Card */}
        <div className="p-3 border-t border-surface-container dark:border-slate-800">
          <button
            type="button"
            onClick={() => navigate('owner-profile')}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container transition-colors text-left cursor-pointer"
          >
            <SafeImage
              src={ownerProfile.avatarUrl}
              alt={ownerProfile.shortName || 'Profil'}
              className="w-9 h-9 rounded-full object-cover shrink-0"
              fallbackIcon="person"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                {ownerProfile.shortName || ownerProfile.fullName || 'Foydalanuvchi'}
              </div>
              <div className="text-[11px] text-outline dark:text-slate-400 truncate">
                {ownerProfile.primaryPhone || ownerProfile.roleTitle}
              </div>
            </div>
            <span className="material-symbols-outlined text-[18px] text-outline">chevron_right</span>
          </button>
          <button
            type="button"
            onClick={requestLogout}
            className="mt-2 w-full h-10 flex items-center justify-center gap-2 rounded-xl text-error text-sm font-semibold hover:bg-error-container/60 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px]">logout</span>
            <span>Hisobdan chiqish</span>
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-72">
        {/* Top Fixed App Header */}
        <header className="fixed top-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/90 dark:bg-slate-900/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] pt-safe border-b border-surface-container/60 dark:border-slate-800/80">
          <div className="h-16 px-4 lg:px-8 max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {mode === 'stack' ? (
                <button
                  type="button"
                  aria-label="Orqaga"
                  onClick={goBack}
                  className="w-11 h-11 min-w-[44px] min-h-[44px] -ml-1.5 rounded-full flex items-center justify-center text-on-surface dark:text-slate-100 hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[24px]">
                    {useCloseIcon ? 'close' : 'arrow_back'}
                  </span>
                </button>
              ) : (
                <BrandMark className="h-8 w-8 lg:hidden" />
              )}

              <div className="flex flex-col min-w-0">
                {mode === 'tab' && (
                  <span className="text-[11px] font-semibold text-outline dark:text-slate-400 uppercase tracking-wider leading-tight">
                    {subtitle}
                  </span>
                )}
                <h1 className="text-[17px] lg:text-[19px] font-bold text-on-surface dark:text-white truncate leading-tight">
                  {title}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {headerBadge}
              {rightAction}

              {mode === 'tab' && (
                <div className="relative">
                  <button
                    type="button"
                    aria-label="Xabarlar"
                    onClick={() => setNotifOpen((o) => !o)}
                    className="w-11 h-11 flex items-center justify-center text-on-surface-variant dark:text-slate-300 hover:text-on-surface hover:bg-surface-container-high dark:hover:bg-slate-800 rounded-full transition-colors relative cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[24px]">notifications</span>
                    {unreadCount > 0 && (
                      <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 rounded-full bg-error ring-2 ring-white dark:ring-slate-900" />
                    )}
                  </button>

                  {notifOpen && (
                    <>
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setNotifOpen(false)}
                      />
                      <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl bg-surface-container-lowest dark:bg-slate-900 shadow-2xl border border-surface-container dark:border-slate-800 z-50 overflow-hidden">
                        <div className="px-4 py-3 border-b border-surface-container dark:border-slate-800 flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-on-surface dark:text-white">
                            Bildirishnomalar
                          </span>
                          <div className="flex items-center gap-3">
                            {unreadCount > 0 && (
                              <button
                                type="button"
                                onClick={() => void markNotificationsRead()}
                                className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                              >
                                Barchasini o‘qish
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setNotifOpen(false)}
                              className="text-xs font-semibold text-outline cursor-pointer"
                            >
                              Yopish
                            </button>
                          </div>
                        </div>
                        <div className="divide-y divide-surface-container dark:divide-slate-800 max-h-80 overflow-y-auto">
                          {notifications.length === 0 ? (
                            <div className="p-6 text-center text-xs text-outline">
                              Bildirishnomalar hozircha yo‘q
                            </div>
                          ) : (
                            notifications.map((n) => (
                              <button
                                key={n.id}
                                type="button"
                                onClick={() => {
                                  setNotifOpen(false);
                                  if (n.unread) {
                                    void markNotificationRead(n.id);
                                  }
                                  if (n.targetScreen) navigate(n.targetScreen);
                                }}
                                className={`w-full text-left p-3.5 hover:bg-surface-container-low dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                                  n.unread ? 'bg-primary/5 dark:bg-primary/10' : ''
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-on-surface dark:text-white truncate">
                                    {n.title}
                                  </span>
                                  <span className="text-[11px] text-outline shrink-0">{n.time}</span>
                                </div>
                                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-1 line-clamp-2">
                                  {n.body}
                                </p>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              <button
                type="button"
                aria-label="Profil"
                onClick={() => navigate('profile')}
                className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <SafeImage
                  src={ownerProfile.avatarUrl}
                  alt={ownerProfile.shortName || 'Profil'}
                  className="w-8 h-8 rounded-full object-cover ring-2 ring-primary/20"
                  fallbackIcon="person"
                />
              </button>
            </div>
          </div>
        </header>

        {/* Main Scrollable Viewport */}
        <main
          className={`flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 pt-20 ${
            mode === 'tab' ? 'pb-24 lg:pb-10' : 'pb-28'
          }`}
        >
          {loading ? <ScreenSkeleton variant={skeletonVariant} /> : children}
        </main>

        {/* Mobile Bottom Tab Bar (hidden on lg+) */}
        {mode === 'tab' && (
          <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-[0_-2px_12px_rgba(0,0,0,0.05)] border-t border-surface-container/70 dark:border-slate-800">
            <div className="grid grid-cols-4 items-center h-16 px-1">
              {navItems.map((item) => {
                const isActive = resolvedActiveTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => navigate(item.target)}
                    className={`flex flex-col items-center justify-center min-h-[48px] py-1 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-primary font-semibold'
                        : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface'
                    }`}
                  >
                    <div className="relative flex items-center justify-center">
                      <span
                        className={`material-symbols-outlined text-[24px] ${
                          isActive ? 'material-symbols-filled' : ''
                        }`}
                      >
                        {item.icon}
                      </span>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="absolute -top-1.5 -right-3.5 px-1.5 py-0.5 bg-error text-on-error text-[10px] leading-none rounded-full min-w-[18px] text-center font-bold tabular-nums">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] font-medium mt-0.5 tracking-tight">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
};
