import React, { useState } from 'react';
import { EmptyStateCard } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { tashkentWeekdayIndex } from '../utils/apiMappers';
import { isProductLowStock, isProductOutOfStock } from '../utils/productAnalyticsHelpers';

const UZ_WEEKDAYS = [
  'Dushanba',
  'Seshanba',
  'Chorshanba',
  'Payshanba',
  'Juma',
  'Shanba',
  'Yakshanba',
];

export const StoreDetailScreen: React.FC = () => {
  const {
    stores,
    products,
    orders,
    warehouseItems,
    posShiftOpen,
    selectedStoreId,
    navigate,
    toggleStorePause,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [mapModalOpen, setMapModalOpen] = useState(false);

  if (!store) {
    return (
      <AppShell mode="stack" title="Do‘kon Ko‘rinishi">
        <EmptyStateCard
          icon="storefront"
          title="Do‘kon topilmadi"
          description="Ko‘rish uchun avval do‘konlar ro‘yxatidan filialni tanlang."
          actionLabel="Do‘konlarga o‘tish"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  const storeProducts = products.filter((p) => p.storeId === store.id);
  const storeWarehouseItems = warehouseItems.filter((w) => w.storeId === store.id);
  const warehouseLowCount = storeWarehouseItems.filter(
    (w) => w.minQuantity > 0 && w.quantity <= w.minQuantity
  ).length;
  const storeOrders = orders.filter((o) => o.storeId === store.id);
  const pendingCount = storeOrders.filter((o) => o.status === 'pending').length;
  const outOfStockCount = storeProducts.filter((p) => isProductOutOfStock(p)).length;
  const lowStockCount =
    storeProducts.length > 0
      ? storeProducts.filter((p) => isProductLowStock(p)).length
      : store.lowStockCount ?? 0;
  const activeCount =
    storeProducts.length > 0
      ? storeProducts.filter((p) => p.isActive).length
      : store.activeProductsCount ?? 0;
  const totalProductsBadge =
    storeProducts.length > 0 ? storeProducts.length : store.activeProductsCount ?? 0;
  const isShiftOpen = posShiftOpen[store.id] ?? false;

  const todayIdx = tashkentWeekdayIndex();
  const todayName = UZ_WEEKDAYS[todayIdx] || 'Bugun';
  const workingHoursList = Array.isArray(store.workingHours) ? store.workingHours : [];
  const todaySchedule = workingHoursList[todayIdx] || workingHoursList[0];
  const todayScheduleText = store.is247
    ? '24/7 Kechayu-kunduz'
    : todaySchedule
    ? todaySchedule.isOpen
      ? `${todaySchedule.openTime} – ${todaySchedule.closeTime}`
      : 'Dam olish kuni'
    : store.hoursLabel && store.hoursLabel !== '—'
    ? store.hoursLabel
    : 'Jadval kiritilmagan';
  const galleryList = Array.isArray(store.gallery) ? store.gallery : [];
  const safePhone = store.phone || '';

  return (
    <AppShell
      mode="stack"
      title="Do‘kon Ko‘rinishi"
      headerBadge={
        <button
          type="button"
          onClick={() => toggleStorePause(store.id)}
          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
            store.isPaused
              ? 'bg-amber-100 text-amber-900'
              : 'bg-secondary-container text-on-secondary-container'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              store.isPaused ? 'bg-amber-600' : 'bg-primary'
            }`}
          />
          <span>{store.isPaused ? 'Pauzada' : 'Faol'}</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-6">
        {/* Store Profile Header Card */}
        <div className="relative bg-surface-container-lowest dark:bg-slate-900 rounded-2xl shadow-sm overflow-hidden border border-surface-container/60 dark:border-slate-800">
          {/* Cover Banner */}
          <div className="w-full h-40 lg:h-52 relative bg-surface-container-high dark:bg-slate-800">
            <SafeImage
              src={store.coverImage}
              alt={store.name}
              className="w-full h-full object-cover"
              fallbackIcon={store.categoryIcon}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <button
                type="button"
                aria-label="Do'konni tahrirlash"
                onClick={() => navigate('edit-store', { storeId: store.id })}
                className="w-9 h-9 rounded-full bg-surface-container-lowest/90 backdrop-blur-md flex items-center justify-center text-on-surface shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                <span className="material-symbols-outlined text-[19px]">edit</span>
              </button>
              <button
                type="button"
                aria-label="QR kod"
                onClick={() => navigate('qr-code', { storeId: store.id })}
                className="w-9 h-9 rounded-full bg-surface-container-lowest/90 backdrop-blur-md flex items-center justify-center text-on-surface shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                <span className="material-symbols-outlined text-[19px]">qr_code_2</span>
              </button>
            </div>
          </div>

          {/* Store Profile Info */}
          <div className="px-4 pb-5 pt-0">
            <div className="flex items-end justify-between -mt-10 mb-3 relative z-10">
              <div className="relative w-20 h-20 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 shadow-md p-1">
                <button
                  type="button"
                  aria-label="Logoni o‘zgartirish"
                  onClick={() => navigate('store-logo', { storeId: store.id })}
                  className="block w-full h-full rounded-xl cursor-pointer"
                >
                  <SafeImage
                    src={store.logoImage}
                    alt={store.name}
                    className="w-full h-full rounded-xl object-cover"
                    fallbackIcon={store.categoryIcon}
                  />
                </button>
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-primary flex items-center justify-center shadow-sm">
                  <span className="material-symbols-outlined text-on-primary text-[13px]">
                    verified
                  </span>
                </span>
              </div>

              <div
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full shadow-xs ${
                  store.isPaused
                    ? 'bg-amber-100 text-amber-900'
                    : 'bg-secondary-container text-on-secondary-container'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    store.isPaused ? 'bg-amber-600' : 'bg-primary'
                  }`}
                />
                <span className="text-[11px] font-semibold">
                  {store.isPaused ? 'Vaqtincha yopiq' : 'Hozir ochiq'}
                </span>
                {!store.isPaused && (
                  <span className="text-[11px] opacity-80">
                    {store.is247
                      ? '· 24/7'
                      : todaySchedule?.closeTime
                      ? `· ${todaySchedule.closeTime} gacha`
                      : store.hoursLabel && store.hoursLabel !== '—'
                      ? `· ${store.hoursLabel}`
                      : ''}
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl lg:text-2xl font-bold text-on-surface dark:text-white tracking-tight">
                {store.name}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-surface-container dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-[11px] font-medium">
                  {store.category}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('reviews', { storeId: store.id })}
                  className="flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-slate-100 text-[11px] font-semibold active:opacity-80 cursor-pointer"
                >
                  <span className="material-symbols-outlined material-symbols-filled text-[15px] text-amber-500">
                    star
                  </span>
                  <span className="tabular-nums">{store.rating}</span>
                  <span className="text-outline font-normal">({store.reviewCount} ta sharh)</span>
                </button>
              </div>
            </div>

            {/* All Stores Overview Banner */}
            <div className="mt-3 pt-1">
              <button
                type="button"
                onClick={() => navigate('global-analytics')}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container border border-surface-container dark:border-slate-700 text-on-surface dark:text-white transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="material-symbols-outlined text-[18px] text-tertiary shrink-0">
                    query_stats
                  </span>
                  <span className="text-xs font-semibold truncate">
                    Barcha Do‘konlar Umumiy Tahlili
                  </span>
                </div>
                <div className="flex items-center gap-0.5 text-tertiary shrink-0 text-xs font-semibold">
                  <span>O‘tish</span>
                  <span className="material-symbols-outlined text-[16px] group-hover:translate-x-0.5 transition-transform">
                    arrow_forward
                  </span>
                </div>
              </button>
            </div>

            {/* Quick Action Buttons */}
            <div className="grid grid-cols-3 gap-2 mt-3">
              <button
                type="button"
                onClick={() => navigate('edit-store', { storeId: store.id })}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-white text-xs font-semibold active:bg-surface-container-high transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">edit_note</span>
                <span>Tahrirlash</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('qr-code', { storeId: store.id })}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-white text-xs font-semibold active:bg-surface-container-high transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">
                  qr_code_scanner
                </span>
                <span>QR Kod</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('reviews', { storeId: store.id })}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-white text-xs font-semibold active:bg-surface-container-high transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">chat</span>
                <span>Sharhlar</span>
              </button>
            </div>
          </div>
        </div>

        {/* Segmented Navigation Tabs */}
        <div className="flex items-center p-1 bg-surface-container-high dark:bg-slate-900 rounded-xl">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 w-full">
            <button
              type="button"
              className="py-2 px-3 rounded-lg bg-surface-container-lowest dark:bg-slate-800 text-primary text-xs font-semibold shadow-xs shrink-0 flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">storefront</span>
              <span>Umumiy</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('nasiya', { storeId: store.id })}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface dark:text-slate-200 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">credit_card</span>
              <span>Nasiya va Qarzlar</span>
              <span className="px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-semibold text-[10px]">
                {formatSum(store.nasiyaTotal)} so‘m
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('pos', { storeId: store.id })}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface dark:text-slate-200 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">
                point_of_sale
              </span>
              <span>Kassa &amp; Savdo</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('expenses', { storeId: store.id })}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface dark:text-slate-200 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-outline">payments</span>
              <span>Xarajatlar</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('settlements', { storeId: store.id })}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface dark:text-slate-200 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-tertiary">
                account_balance
              </span>
              <span>Hisob-kitoblar</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('store-financials', { storeId: store.id })}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface dark:text-slate-200 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">
                account_balance_wallet
              </span>
              <span>Umumiy Moliya</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('profit-loss', { storeId: store.id })}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface dark:text-slate-200 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-emerald-600">
                receipt_long
              </span>
              <span>Foyda va zarar</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('sms-dashboard', { storeId: store.id })}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface dark:text-slate-200 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-tertiary">sms</span>
              <span>SMS &amp; Aloqa</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('store-analytics', { storeId: store.id })}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface-variant dark:text-slate-300 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-tertiary">analytics</span>
              <span>Analitika</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('products', { storeId: store.id })}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface-variant dark:text-slate-300 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-secondary">
                inventory_2
              </span>
              <span>Mahsulotlar</span>
              <span className="px-1.5 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant text-[10px]">
                {totalProductsBadge}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('warehouse', { storeId: store.id })}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface-variant dark:text-slate-300 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">
                warehouse
              </span>
              <span>Ombor</span>
              <span className="px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-semibold">
                {storeWarehouseItems.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('orders')}
              className="py-2 px-3 rounded-lg bg-surface-container dark:bg-slate-800/60 text-on-surface-variant dark:text-slate-300 text-xs font-medium shrink-0 flex items-center gap-1.5 hover:bg-surface-container-lowest transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-outline">
                receipt_long
              </span>
              <span>Buyurtmalar</span>
              <span className="px-1.5 py-0.5 rounded-full bg-primary-fixed-dim text-on-primary-fixed-variant font-semibold text-[10px]">
                {store.todayOrdersCount}
              </span>
            </button>
          </div>
        </div>

        {/* Performance Summary Metric Cards */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-on-surface dark:text-white">
              Bugungi ko‘rsatkichlar
            </h3>
            <span className="text-xs text-on-surface-variant dark:text-slate-400">
              Real vaqt rejimida
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-xl shadow-xs border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-lg bg-secondary-container flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[19px]">payments</span>
                </span>
                <span className="flex items-center text-[11px] font-semibold text-primary bg-secondary-container/60 px-1.5 py-0.5 rounded-md">
                  Bugun
                </span>
              </div>
              <div className="mt-3">
                <p className="text-xs text-on-surface-variant dark:text-slate-400">Bugungi tushum</p>
                <p className="text-lg font-bold text-on-surface dark:text-white mt-0.5 tabular-nums">
                  {formatSum(store.todayRevenue)}{' '}
                  <span className="text-xs font-normal text-on-surface-variant">so‘m</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('orders')}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-xl shadow-xs border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between cursor-pointer hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-tertiary">
                  <span className="material-symbols-outlined text-[19px]">receipt_long</span>
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-semibold">
                  {pendingCount} kutilmoqda
                </span>
              </div>
              <div className="mt-3">
                <p className="text-xs text-on-surface-variant dark:text-slate-400">Buyurtmalar</p>
                <p className="text-lg font-bold text-on-surface dark:text-white mt-0.5 tabular-nums">
                  {store.todayOrdersCount}{' '}
                  <span className="text-xs font-normal text-on-surface-variant">ta bugun</span>
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('products', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-xl shadow-xs border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between cursor-pointer hover:shadow-md transition-shadow"
            >
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[19px]">inventory_2</span>
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-error-container text-on-error-container font-semibold">
                  {outOfStockCount} ta tugagan
                </span>
              </div>
              <div className="mt-3">
                <p className="text-xs text-on-surface-variant dark:text-slate-400">Faol mahsulotlar</p>
                <p className="text-lg font-bold text-on-surface dark:text-white mt-0.5 tabular-nums">
                  {activeCount}{' '}
                  <span className="text-xs font-normal text-on-surface-variant">ta faol</span>
                </p>
              </div>
            </button>

            <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-xl shadow-xs border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="w-8 h-8 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-secondary">
                  <span className="material-symbols-outlined text-[19px]">avg_pace</span>
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-md bg-surface-container-highest dark:bg-slate-800 text-on-surface-variant font-semibold">
                  Tezkor
                </span>
              </div>
              <div className="mt-3">
                <p className="text-xs text-on-surface-variant dark:text-slate-400">O‘rtacha vaqt</p>
                <p className="text-lg font-bold text-on-surface dark:text-white mt-0.5 tabular-nums">
                  {store.avgPrepTime || '—'}{' '}
                  {store.avgPrepTime && store.avgPrepTime !== '—' && (
                    <span className="text-xs font-normal text-on-surface-variant">daqiqa</span>
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Store Modules Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Ushbu Do‘kon Modullari
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
                Filial boshqaruvi
              </span>
            </div>
            <span className="text-xs text-on-surface-variant dark:text-slate-400 font-mono">
              Filial ID: {store.branchId}
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => navigate('nasiya', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-secondary-container flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">credit_card</span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-secondary-container/60 text-primary font-semibold tabular-nums">
                  {formatSum(store.nasiyaTotal)} so‘m
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Nasiya va Qarzlar
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Faqat ushbu filial nasiyalari, qarzdorlar ro‘yxati va to‘lovlar
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('store-analytics', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-tertiary">
                  <span className="material-symbols-outlined text-[20px]">analytics</span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-primary-fixed-dim text-on-primary-fixed-variant font-semibold">
                  Hisobot
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Filial Analitikasi
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Tushum, o‘rtacha chek va foyda tahlili
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('pos', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-secondary-container flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">point_of_sale</span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-secondary-container text-on-secondary-container font-semibold">
                  {isShiftOpen ? 'Navbatchilik ochiq' : 'Smena yopiq'}
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Kassa &amp; POS Savdo
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  POS terminal, navbatchilik ochish/yopish va savdolar
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('expenses', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-outline">
                  <span className="material-symbols-outlined text-[20px]">payments</span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-semibold">
                  Shu oy: {formatSum(store.monthlyExpenses)} so‘m
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Do‘kon Xarajatlari
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Ijara, maosh, kommunal va operatsion chiqimlar
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('settlements', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-tertiary">
                  <span className="material-symbols-outlined text-[20px]">account_balance</span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 font-semibold">
                  Kutilayotgan: {formatSum(store.pendingSettlement)} so‘m
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Platforma To‘lovlari
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Platformadan keladigan va kelgan to‘lovlar
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('products', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-secondary">
                  <span className="material-symbols-outlined text-[20px]">inventory_2</span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-semibold">
                  {lowStockCount} ta kam
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Mahsulotlar Katalogi
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Sotuvdagi mahsulotlar, narxlar va qoldiq nazorati
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('warehouse', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-secondary-container flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">warehouse</span>
                </span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-md font-semibold ${
                    warehouseLowCount > 0
                      ? 'bg-error-container text-on-error-container'
                      : 'bg-secondary-container/60 text-primary'
                  }`}
                >
                  {warehouseLowCount > 0
                    ? `${warehouseLowCount} ta kam`
                    : `${storeWarehouseItems.length} xil`}
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Ombor va Nakladnoylar
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Xomashyo kirimi, nakladnoylar va ta&apos;minotchilar qarzi
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('store-financials', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-secondary-container flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">
                    account_balance_wallet
                  </span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-secondary-container/60 text-primary font-semibold">
                  Foyda
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Umumiy Moliya
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Sof foyda, kassa holati, POS va onlayn balans
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('sms-dashboard', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-tertiary">
                  <span className="material-symbols-outlined text-[20px]">sms</span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-tertiary-fixed/70 text-tertiary font-semibold">
                  Eskiz.uz
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    SMS &amp; Aloqa Tizimi
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Yuborilgan SMS xabarlar va sarfi
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('staff', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-secondary-container flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">group</span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-surface-container dark:bg-slate-800 text-on-surface-variant font-medium">
                  {store.staffCount} nafar
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Filial Xodimlari
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Kassir va xodimlar ro‘yxati
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('payroll', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-secondary-container flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">payments</span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-secondary-container/70 text-primary font-semibold">
                  Ish haqi
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Ish Haqi &amp; Vakolatlar
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Oylik maosh vedomosti, avans va xodimlar auditi
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => navigate('store-notifications', { storeId: store.id })}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-3.5 rounded-xl shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between active:scale-[0.98] transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="w-9 h-9 rounded-lg bg-sky-500/10 flex items-center justify-center text-sky-600 dark:text-sky-400">
                  <span className="material-symbols-outlined text-[20px]">notifications_active</span>
                </span>
                <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold">
                  Bot &amp; Push
                </span>
              </div>
              <div className="mt-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-on-surface dark:text-white">
                    Bildirishnomalar &amp; Bot
                  </h4>
                  <span className="material-symbols-outlined text-[16px] text-outline">
                    chevron_right
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5 leading-snug">
                  Kanallar, tinch soatlar va Telegram bot ulanishi
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Store Working Hours Quick Preview Card */}
        <button
          type="button"
          onClick={() => navigate('working-hours', { storeId: store.id })}
          className="w-full text-left bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-xs border border-surface-container/60 dark:border-slate-800 flex items-center justify-between hover:shadow-md transition-shadow cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-secondary-container flex items-center justify-center text-primary shrink-0">
              <span className="material-symbols-outlined text-[20px]">schedule</span>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-on-surface dark:text-white truncate">
                Bugun ({todayName}): {todayScheduleText}
              </p>
              <p className="text-xs text-primary font-medium flex items-center gap-1.5 mt-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block" />
                {store.isPaused ? 'Vaqtincha pauzada' : 'Hozir mijozlar uchun ochiq'}
              </p>
            </div>
          </div>
          <div className="flex items-center text-primary text-xs font-semibold shrink-0 pl-2">
            <span>Jadval</span>
            <span className="material-symbols-outlined text-[18px]">chevron_right</span>
          </div>
        </button>

        {/* Store Information & Gallery Split on Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Store Information Card */}
          <div className="lg:col-span-6 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Do‘kon ma’lumotlari
              </h3>
              <button
                type="button"
                onClick={() => navigate('edit-store', { storeId: store.id })}
                className="text-xs text-primary font-semibold cursor-pointer"
              >
                Tahrirlash
              </button>
            </div>
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl shadow-xs border border-surface-container/60 dark:border-slate-800 overflow-hidden">
              <div className="p-4 flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center text-primary shrink-0 mt-0.5">
                    <span className="material-symbols-outlined text-[19px]">location_on</span>
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                      Manzil
                    </p>
                    <p className="text-sm text-on-surface dark:text-white mt-0.5 leading-snug">
                      {store.address}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMapModalOpen(true)}
                    className="px-2.5 py-1 rounded-lg bg-surface-container dark:bg-slate-800 text-on-surface dark:text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Xarita
                  </button>
                </div>

                {/* Mini Map Viewport */}
                <button
                  type="button"
                  onClick={() => setMapModalOpen(true)}
                  className="w-full h-28 rounded-lg relative overflow-hidden bg-surface-container-high dark:bg-slate-800 cursor-pointer group"
                >
                  <SafeImage
                    src={store.mapPreviewImage}
                    alt="Manzil xaritasi"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    fallbackIcon="map"
                  />
                  <div className="absolute inset-0 bg-black/10" />
                  <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-md bg-surface-container-lowest/90 backdrop-blur-xs text-[11px] text-on-surface font-medium flex items-center gap-1 shadow-xs">
                    <span className="material-symbols-outlined text-[14px] text-primary">
                      near_me
                    </span>
                    <span>{store.landmark}</span>
                  </div>
                </button>
              </div>

              <div className="px-4">
                <div className="h-px bg-surface-container dark:bg-slate-800" />
              </div>

              {/* Phone Row */}
              <div className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center text-primary shrink-0">
                    <span className="material-symbols-outlined text-[19px]">call</span>
                  </span>
                  <div>
                    <p className="text-xs text-on-surface-variant dark:text-slate-400">
                      Aloqa telefoni
                    </p>
                    <p className="text-sm font-semibold text-on-surface dark:text-white tabular-nums">
                      {safePhone || 'Kiritilmagan'}
                    </p>
                  </div>
                </div>
                {safePhone ? (
                  <a
                    href={`tel:${safePhone.replace(/\s+/g, '')}`}
                    className="w-9 h-9 rounded-lg bg-secondary-container text-primary flex items-center justify-center active:scale-95 transition-transform"
                  >
                    <span className="material-symbols-outlined text-[18px]">phone_in_talk</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('edit-store', { storeId: store.id })}
                    className="px-2.5 py-1.5 rounded-lg bg-surface-container text-xs font-semibold text-on-surface-variant cursor-pointer"
                  >
                    Qo‘shish
                  </button>
                )}
              </div>

              <div className="px-4">
                <div className="h-px bg-surface-container dark:bg-slate-800" />
              </div>

              {/* Description Row */}
              <div className="p-4 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                    description
                  </span>
                  <p className="text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                    Do‘kon tavsifi
                  </p>
                </div>
                <p className="text-sm text-on-surface dark:text-slate-200 pl-6 leading-relaxed">
                  {store.description?.replace(/\*\*|__/g, '') || 'Do‘kon tavsifi kiritilmagan'}
                </p>
              </div>
            </div>
          </div>

          {/* Store Gallery Preview & Actions */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-on-surface dark:text-white">
                    Do‘kon galereyasi
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-surface-container-high dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-xs font-semibold">
                    {galleryList.length} ta
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('gallery', { storeId: store.id })}
                  className="text-xs text-primary font-semibold cursor-pointer"
                >
                  Boshqarish
                </button>
              </div>

              <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
                {galleryList.slice(0, 4).map((photo, idx) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => navigate('gallery', { storeId: store.id })}
                    className="relative w-28 h-24 rounded-xl overflow-hidden shrink-0 shadow-xs bg-surface-container-high cursor-pointer group"
                  >
                    <SafeImage
                      src={photo.url}
                      alt={photo.label}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      fallbackIcon="photo_library"
                    />
                    {idx === 3 && store.gallery.length > 4 ? (
                      <div className="absolute inset-0 bg-black/55 backdrop-blur-[1px] flex flex-col items-center justify-center text-white">
                        <span className="text-base font-bold">+{store.gallery.length - 3}</span>
                        <span className="text-[11px]">rasm</span>
                      </div>
                    ) : (
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/60 text-white text-[10px] font-medium">
                        {photo.label}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Operational Quick Action Buttons */}
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('add-product', { storeId: store.id })}
                className="w-full h-12 bg-primary hover:bg-primary-container text-on-primary rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">add_circle</span>
                <span>Yangi mahsulot qo‘shish</span>
              </button>

              <button
                type="button"
                onClick={() => toggleStorePause(store.id)}
                className={`w-full h-11 rounded-xl text-sm font-medium flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer ${
                  store.isPaused
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'bg-surface-container-high dark:bg-slate-800 hover:bg-surface-container-highest text-on-surface-variant dark:text-slate-200'
                }`}
              >
                <span className="material-symbols-outlined text-[19px]">
                  {store.isPaused ? 'play_circle' : 'pause_circle'}
                </span>
                <span>
                  {store.isPaused
                    ? 'Do‘konni qayta ochish (Faollashtirish)'
                    : 'Vaqtinchalik yopish (Pauza)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Map Location Preview Modal */}
      {mapModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-black/50 backdrop-blur-xs p-0 lg:p-4"
          onClick={() => setMapModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl lg:rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="w-12 h-1.5 bg-outline-variant/60 rounded-full mx-auto lg:hidden" />
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-on-surface dark:text-white">
                Do‘kon Joylashuvi
              </h3>
              <button
                type="button"
                onClick={() => setMapModalOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="w-full h-52 rounded-xl overflow-hidden bg-surface-container-high">
              <SafeImage
                src={store.mapPreviewImage}
                alt={store.address}
                className="w-full h-full object-cover"
                fallbackIcon="map"
              />
            </div>
            <div>
              <p className="text-sm font-medium text-on-surface dark:text-white">{store.address}</p>
              <p className="text-xs text-outline mt-0.5">{store.landmark}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(store.address);
                showToast('Manzil nusxalandi!', 'location_on');
              }}
              className="w-full h-11 rounded-xl bg-primary text-on-primary text-sm font-semibold cursor-pointer"
            >
              Manzilni nusxalash
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
};
