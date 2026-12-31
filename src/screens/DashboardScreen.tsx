import { CreateStoreButton } from '../components/CreateStoreButton';
import { SellerPlatforms } from '../components/SellerPlatforms';
import { PhoneVerifyModal } from '../components/PhoneVerifyModal';
import { TelegramReminder } from '../components/TelegramReminder';
import { getTashkentTodayIso } from '../utils/expenseMeta';
import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import {
  financeAnalyticsApi,
  MultiStoreAnalyticsDto,
  StoreAnalyticsDto,
} from '../services/financeAnalyticsApi';
import { getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import { authApi } from '../services/authApi';
import { productsApi, ProductAnalyticsResponseDto } from '../services/productsApi';
import {
  formatAnalyticsQty,
  normalizeProductAnalytics,
} from '../utils/productAnalyticsHelpers';

type PeriodKey = 'today' | 'week' | 'month';

const UZ_MONTHS = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

function formatTodayUzLabel(): string {
  const [, month, day] = getTashkentTodayIso().split('-').map(Number);
  return `Bugun, ${day}-${UZ_MONTHS[month - 1]}`;
}

export const DashboardScreen: React.FC = () => {
  const {
    stores,
    storesLoading,
    bootstrapLoading,
    dashboardSummary,
    ordersSummaryBadges,
    productAnalytics,
    products,
    orders,
    ownerProfile,
    selectedStoreId,
    selectStore,
    navigate,
    openQuickStock,
    showToast,
  } = useApp();

  const [period, setPeriod] = useState<PeriodKey>('today');
  const [hideBalance, setHideBalance] = useState(false);
  const [storeMenuOpen, setStoreMenuOpen] = useState(false);
  const [filterAllStores, setFilterAllStores] = useState(true);
  const [storeAnalytics, setStoreAnalytics] = useState<StoreAnalyticsDto | null>(null);
  const [multiAnalytics, setMultiAnalytics] = useState<MultiStoreAnalyticsDto | null>(null);
  const [scopedProductAnalytics, setScopedProductAnalytics] =
    useState<ProductAnalyticsResponseDto | null>(null);
  const [stockPreviewTab, setStockPreviewTab] = useState<'products' | 'warehouse'>('products');
  const [showAllTopProducts, setShowAllTopProducts] = useState(false);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [winAppStatus, setWinAppStatus] = useState<'idle' | 'checking' | 'not_found' | 'started'>('idle');
  const [winAppMessage, setWinAppMessage] = useState<string | null>(null);

  const handleDownloadWindowsApp = async () => {
    if (winAppStatus === 'checking') return;
    setWinAppStatus('checking');
    setWinAppMessage(null);
    try {
      const result = await authApi.downloadSellerWindowsApp();
      if (result.ok) {
        setWinAppStatus('started');
        setWinAppMessage(`Yuklab olish boshlandi: ${result.filename}`);
        showToast('Windows ilovasi yuklab olinmoqda', 'download');
      } else {
        setWinAppStatus('not_found');
        setWinAppMessage(result.message);
        showToast(result.message, 'info');
      }
    } catch (err) {
      const msg = getReadableErrorMessage(err, 'Windows ilovasini yuklab bo‘lmadi');
      setWinAppStatus('not_found');
      setWinAppMessage(msg);
      showToast(msg, 'error');
    }
  };

  const activeStore = stores.find((s) => s.id === selectedStoreId) || stores[0];

  useEffect(() => {
    if (!activeStore && !filterAllStores) return;
    if (stores.length === 0) return;

    let cancelled = false;
    setAnalyticsLoading(true);

    if (filterAllStores) {
      financeAnalyticsApi
        .getMultiStoreAnalytics({ period })
        .then((res) => {
          if (!cancelled) setMultiAnalytics(res);
        })
        .catch(() => {
          if (!cancelled) setMultiAnalytics(null);
        })
        .finally(() => {
          if (!cancelled) setAnalyticsLoading(false);
        });
    } else if (activeStore) {
      financeAnalyticsApi
        .getStoreAnalytics(activeStore.id, { period })
        .then((res) => {
          if (!cancelled) setStoreAnalytics(res);
        })
        .catch(() => {
          if (!cancelled) setStoreAnalytics(null);
        })
        .finally(() => {
          if (!cancelled) setAnalyticsLoading(false);
        });
    } else {
      setAnalyticsLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [period, filterAllStores, activeStore?.id, stores.length]);

  useEffect(() => {
    if (stores.length === 0) return;
    let cancelled = false;
    const storeIdNum =
      !filterAllStores && activeStore && !Number.isNaN(Number(activeStore.id))
        ? Number(activeStore.id)
        : undefined;

    productsApi
      .getProductAnalytics(storeIdNum)
      .then((res) => {
        if (!cancelled) setScopedProductAnalytics(res);
      })
      .catch(() => {
        if (!cancelled) setScopedProductAnalytics(null);
      });

    return () => {
      cancelled = true;
    };
  }, [filterAllStores, activeStore?.id, stores.length]);

  const periodTitle: Record<PeriodKey, string> = {
    today: 'Bugungi umumiy tushum',
    week: 'Oxirgi 7 kunlik tushum',
    month: 'Oxirgi 30 kunlik tushum',
  };

  const periodComparisonLabel: Record<PeriodKey, string> = {
    today: 'kechagiga nisbatan',
    week: 'o‘tgan haftaga nisbatan',
    month: 'o‘tgan oyga nisbatan',
  };

  const todayAllRevenue = stores.reduce((acc, s) => acc + (s.todayRevenue || 0), 0);
  const todaySingleRevenue =
    dashboardSummary?.financial_metrics &&
    activeStore &&
    String(dashboardSummary.active_store?.id) === activeStore.id
      ? dashboardSummary.financial_metrics.gross_revenue ?? 0
      : activeStore?.todayRevenue || 0;

  const displayedRevenue = filterAllStores
    ? multiAnalytics?.overall_kpi?.total_revenue ?? (period === 'today' ? todayAllRevenue : 0)
    : storeAnalytics?.kpi?.total_revenue ?? (period === 'today' ? todaySingleRevenue : 0);

  const growthPct: number | null = filterAllStores
    ? null
    : storeAnalytics?.kpi?.revenue_growth_percent ??
      (period === 'today' &&
      dashboardSummary?.financial_metrics &&
      activeStore &&
      String(dashboardSummary.active_store?.id) === activeStore.id
        ? dashboardSummary.financial_metrics.revenue_growth_pct ?? null
        : null);

  const scopedOrders = filterAllStores
    ? orders
    : activeStore
    ? orders.filter((o) => o.storeId === activeStore.id)
    : [];

  const pendingOrdersCount =
    !filterAllStores &&
    dashboardSummary?.active_orders_summary &&
    activeStore &&
    String(dashboardSummary.active_store?.id) === activeStore.id
      ? dashboardSummary.active_orders_summary.new_orders_count ?? 0
      : ordersSummaryBadges?.new_count ?? scopedOrders.filter((o) => o.status === 'pending').length;

  const totalOrdersCount = filterAllStores
    ? multiAnalytics?.overall_kpi?.total_transactions ??
      stores.reduce((acc, s) => acc + (s.todayOrdersCount || 0), 0)
    : storeAnalytics?.kpi?.total_orders_and_sales_count ??
      (dashboardSummary?.financial_metrics &&
      activeStore &&
      String(dashboardSummary.active_store?.id) === activeStore.id
        ? dashboardSummary.financial_metrics.orders_count ?? 0
        : activeStore?.todayOrdersCount || 0);

  const avgReceipt = filterAllStores
    ? totalOrdersCount > 0
      ? Math.round(displayedRevenue / totalOrdersCount)
      : 0
    : storeAnalytics?.kpi?.average_check ??
      (dashboardSummary?.financial_metrics &&
      activeStore &&
      String(dashboardSummary.active_store?.id) === activeStore.id
        ? dashboardSummary.financial_metrics.average_ticket ?? 0
        : totalOrdersCount > 0
        ? Math.round(displayedRevenue / totalOrdersCount)
        : 0);

  const scopedProducts = filterAllStores
    ? products
    : activeStore
    ? products.filter((p) => p.storeId === activeStore.id)
    : [];

  const analytics = normalizeProductAnalytics(
    scopedProductAnalytics ?? productAnalytics,
    filterAllStores ? null : activeStore?.id ?? null
  );
  const hasLowStock = analytics.totalLowStockCount > 0;

  const topSellingFallback = [...scopedProducts]
    .filter((p) => p.soldCount > 0)
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 5);

  const shiftLabel = dashboardSummary?.pos_shift_status?.is_shift_open
    ? 'Faol smena'
    : 'Smena yopiq';

  const merchantFirstName =
    ownerProfile.shortName ||
    dashboardSummary?.merchant?.full_name?.split(' ')[0] ||
    'Tadbirkor';

  return (
    <AppShell mode="tab" title="Dashboard" activeTab="dashboard">
      <div className="flex flex-col gap-5">
        <PhoneVerifyModal />
        <TelegramReminder />
        {/* Merchant Identity & Store Filter Bar */}
        <div className="flex items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('owner-profile')}
              className="relative w-12 h-12 rounded-full overflow-hidden shadow-sm shrink-0 cursor-pointer"
            >
              <SafeImage
                src={ownerProfile.avatarUrl}
                alt={merchantFirstName}
                className="w-full h-full object-cover"
                fallbackIcon="person"
              />
              <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-primary-container rounded-full border-2 border-white" />
            </button>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-bold text-on-surface dark:text-white truncate">
                  Xush kelibsiz, {merchantFirstName}
                </span>
              </div>
              <span className="text-xs text-outline dark:text-slate-400">
                {formatTodayUzLabel()} · {shiftLabel}
              </span>
            </div>
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              aria-label="Do'kon tanlash"
              onClick={() => setStoreMenuOpen((o) => !o)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-slate-100 hover:bg-surface-variant transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-primary">storefront</span>
              <span className="text-xs font-semibold max-w-[120px] truncate">
                {filterAllStores
                  ? `${stores.length} do‘kon`
                  : activeStore?.name || 'Do‘kon tanlanmagan'}
              </span>
              <span className="material-symbols-outlined text-[16px] text-outline">
                keyboard_arrow_down
              </span>
            </button>

            {storeMenuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setStoreMenuOpen(false)} />
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 shadow-2xl border border-surface-container dark:border-slate-800 py-1.5 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setFilterAllStores(true);
                      setStoreMenuOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2.5 text-xs font-semibold flex items-center justify-between hover:bg-surface-container-low dark:hover:bg-slate-800 cursor-pointer ${
                      filterAllStores ? 'text-primary bg-primary-fixed/20' : 'text-on-surface dark:text-slate-200'
                    }`}
                  >
                    <span>Barcha do‘konlar ({stores.length})</span>
                    {filterAllStores && <span className="material-symbols-outlined text-[16px]">check</span>}
                  </button>
                  {stores.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setFilterAllStores(false);
                        selectStore(s.id);
                        setStoreMenuOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2.5 text-xs font-medium flex items-center justify-between hover:bg-surface-container-low dark:hover:bg-slate-800 cursor-pointer ${
                        !filterAllStores && activeStore && s.id === activeStore.id
                          ? 'text-primary font-semibold bg-primary-fixed/20'
                          : 'text-on-surface dark:text-slate-200'
                      }`}
                    >
                      <span className="truncate">{s.name}</span>
                      {!filterAllStores && activeStore && s.id === activeStore.id && (
                        <span className="material-symbols-outlined text-[16px]">check</span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {(bootstrapLoading || storesLoading) && stores.length === 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 h-48 rounded-2xl bg-surface-container-high dark:bg-slate-800 animate-pulse" />
            <div className="lg:col-span-6 grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 rounded-2xl bg-surface-container-high dark:bg-slate-800 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            {stores.length === 0 && <CreateStoreButton />}
            {/* Top Desktop Grid: Hero Revenue Card + 2x2 Operational KPIs */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* Primary Revenue Card */}
              <div className="lg:col-span-6 relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary-container to-secondary text-on-primary p-5 shadow-md flex flex-col justify-between">
                <svg
                  className="absolute -right-12 -bottom-10 w-48 h-48 opacity-15 pointer-events-none"
                  fill="none"
                  viewBox="0 0 200 200"
                >
                  <circle cx="100" cy="100" r="80" stroke="currentColor" strokeDasharray="16 12" strokeWidth="24" />
                  <circle cx="100" cy="100" fill="currentColor" r="45" />
                </svg>

                <div className="relative z-10 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-on-primary/85">
                      <span className="text-xs font-semibold tracking-wide">{periodTitle[period]}</span>
                      <button
                        type="button"
                        aria-label="Hisobni yashirish"
                        onClick={() => setHideBalance((v) => !v)}
                        className="w-7 h-7 flex items-center justify-center rounded-full hover:bg-on-primary/15 transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {hideBalance ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                    </div>

                    {/* Period Selection Tabs */}
                    <div className="flex items-center gap-1 bg-black/20 p-0.5 rounded-lg backdrop-blur-sm">
                      {([
                        { key: 'today', label: 'Bugun' },
                        { key: 'week', label: '7 kun' },
                        { key: 'month', label: '30 kun' },
                      ] as { key: PeriodKey; label: string }[]).map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setPeriod(tab.key)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            period === tab.key
                              ? 'bg-surface-container-lowest text-primary shadow-xs'
                              : 'text-on-primary hover:bg-white/15'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 my-1">
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl lg:text-4xl font-bold tracking-tight text-on-primary tabular-nums">
                        {hideBalance
                          ? '••••••••'
                          : analyticsLoading && displayedRevenue === 0
                          ? '...'
                          : formatSum(displayedRevenue)}
                      </span>
                      <span className="text-base font-semibold text-on-primary/80">so‘m</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {growthPct !== null ? (
                        <>
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-semibold">
                            <span className="material-symbols-outlined text-[14px]">
                              {growthPct >= 0 ? 'trending_up' : 'trending_down'}
                            </span>
                            <span>
                              {growthPct > 0 ? `+${growthPct.toFixed(1)}%` : `${growthPct.toFixed(1)}%`}
                            </span>
                          </div>
                          <span className="text-xs text-on-primary/80">
                            {periodComparisonLabel[period]}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-on-primary/80">
                          {filterAllStores
                            ? `${stores.length} ta filial bo‘yicha jonli hisobot`
                            : activeStore?.name || 'Jonli hisobot'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 flex items-end justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => navigate('global-analytics')}
                      className="flex flex-col text-left group cursor-pointer"
                    >
                      <span className="text-[10px] uppercase tracking-wider text-on-primary/70 font-semibold">
                        Kunlik grafik · Umumiy tahlil
                      </span>
                      <span className="text-xs font-semibold text-on-primary inline-flex items-center gap-1 group-hover:underline">
                        <span>Barcha filiallar tahlilini ochish</span>
                        <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 2x2 Operational KPI Grid */}
              <div className="lg:col-span-6 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigate('orders')}
                  className="text-left flex flex-col justify-between p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm hover:shadow-md transition-shadow cursor-pointer border border-surface-container/60 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-primary">
                      <span className="material-symbols-outlined text-[20px]">shopping_bag</span>
                    </div>
                    {pendingOrdersCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] font-bold">
                        {pendingOrdersCount} yangi
                      </span>
                    )}
                  </div>
                  <div className="mt-3">
                    <span className="text-xl font-bold text-on-surface dark:text-white tabular-nums">
                      {totalOrdersCount} ta
                    </span>
                    <p className="text-xs text-outline dark:text-slate-400 truncate mt-0.5">
                      {period === 'today'
                        ? 'Bugungi savdo va buyurtmalar'
                        : period === 'week'
                        ? '7 kunlik savdolar'
                        : '30 kunlik savdolar'}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('orders')}
                  className="text-left flex flex-col justify-between p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm hover:shadow-md transition-shadow cursor-pointer border border-surface-container/60 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-tertiary">
                      <span className="material-symbols-outlined text-[20px]">pending_actions</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-surface-container-highest dark:bg-slate-800 text-on-surface dark:text-slate-200 text-[11px] font-bold">
                      {pendingOrdersCount > 0 ? 'Diqqat talab' : 'Tinch'}
                    </span>
                  </div>
                  <div className="mt-3">
                    <span className="text-xl font-bold text-on-surface dark:text-white tabular-nums">
                      {pendingOrdersCount} ta
                    </span>
                    <p className="text-xs text-outline dark:text-slate-400 truncate mt-0.5">
                      Kutilayotgan navbat
                    </p>
                  </div>
                </button>

                <div className="flex flex-col justify-between p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm border border-surface-container/60 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-secondary">
                      <span className="material-symbols-outlined text-[20px]">receipt_long</span>
                    </div>
                  </div>
                  <div className="mt-3">
                    <span className="text-xl font-bold text-on-surface dark:text-white tabular-nums truncate block">
                      {formatSum(Math.round(avgReceipt))}{' '}
                      <span className="text-xs text-outline dark:text-slate-400 font-normal">so‘m</span>
                    </span>
                    <p className="text-xs text-outline dark:text-slate-400 truncate mt-0.5">
                      O‘rtacha chek
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('products')}
                  className="text-left flex flex-col justify-between p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm hover:shadow-md transition-shadow cursor-pointer border border-surface-container/60 dark:border-slate-800"
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        hasLowStock
                          ? 'bg-error-container text-error'
                          : 'bg-secondary-container text-primary'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px]">inventory_2</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        hasLowStock
                          ? 'bg-error-container text-on-error-container'
                          : 'bg-secondary-container/70 text-primary'
                      }`}
                    >
                      {hasLowStock ? 'Zaxira oz' : 'Barqaror'}
                    </span>
                  </div>
                  <div className="mt-3">
                    <span
                      className={`text-xl font-bold tabular-nums ${
                        hasLowStock ? 'text-error' : 'text-on-surface dark:text-white'
                      }`}
                    >
                      {analytics.totalLowStockCount} ta
                    </span>
                    <p className="text-xs text-outline dark:text-slate-400 truncate mt-0.5">
                      {analytics.trackedProductCount > 0
                        ? `Tugayotgan · ${analytics.trackedProductCount} kuzatilmoqda`
                        : 'Tugayotgan tovarlar'}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Tezkor Harakatlar */}
            <div className="flex flex-col gap-2">
              <span className="text-sm font-bold text-on-surface dark:text-white">
                Tezkor harakatlar
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('orders')}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors active:scale-95 cursor-pointer shadow-xs"
                >
                  <div className="w-12 h-12 rounded-full bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[24px]">local_shipping</span>
                  </div>
                  <span className="text-xs font-medium text-on-surface dark:text-slate-200 text-center leading-tight">
                    Buyurtmalar
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('products')}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors active:scale-95 cursor-pointer shadow-xs"
                >
                  <div className="w-12 h-12 rounded-full bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-secondary">
                    <span className="material-symbols-outlined text-[24px]">grid_view</span>
                  </div>
                  <span className="text-xs font-medium text-on-surface dark:text-slate-200 text-center leading-tight">
                    Mahsulotlar
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('warehouse')}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors active:scale-95 cursor-pointer shadow-xs"
                >
                  <div className="w-12 h-12 rounded-full bg-secondary-container/70 dark:bg-slate-800 flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[24px]">warehouse</span>
                  </div>
                  <span className="text-xs font-medium text-on-surface dark:text-slate-200 text-center leading-tight">
                    Ombor
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('store-financials')}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors active:scale-95 cursor-pointer shadow-xs"
                >
                  <div className="w-12 h-12 rounded-full bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-primary">
                    <span className="material-symbols-outlined text-[24px]">
                      account_balance_wallet
                    </span>
                  </div>
                  <span className="text-xs font-medium text-on-surface dark:text-slate-200 text-center leading-tight">
                    Moliya
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('sms-dashboard')}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors active:scale-95 cursor-pointer shadow-xs"
                >
                  <div className="w-12 h-12 rounded-full bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-tertiary">
                    <span className="material-symbols-outlined text-[24px]">sms</span>
                  </div>
                  <span className="text-xs font-medium text-on-surface dark:text-slate-200 text-center leading-tight">
                    SMS Markaz
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const preferredId =
                      analytics.lowStockProducts[0]?.product_id ??
                      analytics.stockProducts[0]?.product_id;
                    const target =
                      (preferredId ? products.find((p) => p.id === String(preferredId)) : null) ||
                      products[0];
                    if (target) openQuickStock(target.id);
                    else navigate('products');
                  }}
                  className="flex flex-col items-center gap-1.5 p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors active:scale-95 cursor-pointer shadow-xs"
                >
                  <div className="w-12 h-12 rounded-full bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-primary-container">
                    <span className="material-symbols-outlined text-[24px]">sync</span>
                  </div>
                  <span className="text-xs font-medium text-on-surface dark:text-slate-200 text-center leading-tight">
                    Qoldiq
                  </span>
                </button>
              </div>
            </div>

            <SellerPlatforms />

            {/* Windows Desktop App Download Bar */}
            <section
              aria-label="Windows ilovasini yuklab olish"
              className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-surface-container-high dark:bg-slate-800 text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">desktop_windows</span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-on-surface dark:text-white truncate">
                    OlibKel Seller · Windows ilovasi
                  </h3>
                  <p
                    className={`text-xs truncate mt-0.5 ${
                      winAppStatus === 'not_found'
                        ? 'text-amber-700 dark:text-amber-400 font-medium'
                        : winAppStatus === 'started'
                        ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                        : 'text-outline dark:text-slate-400'
                    }`}
                  >
                    {winAppMessage || 'Kompyuter (Windows) uchun rasmiy ish stoli dasturini yuklab oling'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={winAppStatus === 'checking'}
                onClick={() => void handleDownloadWindowsApp()}
                className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary-container transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {winAppStatus === 'checking' ? 'hourglass_top' : 'download'}
                </span>
                <span>
                  {winAppStatus === 'checking'
                    ? 'Tekshirilmoqda...'
                    : 'Windows uchun yuklab olish'}
                </span>
              </button>
            </section>

            {/* Lower Section: Store Performance + Low Stock & Top Selling */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Store Performance List */}
              <div className="lg:col-span-6 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-on-surface dark:text-white">
                    Do‘konlar ko‘rsatkichlari
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('stores')}
                    className="text-xs font-semibold text-primary hover:text-primary-container transition-colors flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>Barchasini ko‘rish</span>
                    <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                  </button>
                </div>
                <div className="flex flex-col gap-2">
                  {stores.length === 0 ? (
                    <div className="p-5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 text-center text-xs text-outline">
                      Hozircha biriktirilgan do‘konlar topilmadi
                    </div>
                  ) : (
                    stores.map((store, idx) => (
                      <button
                        key={store.id}
                        type="button"
                        onClick={() => navigate('store-detail', { storeId: store.id })}
                        className="w-full text-left flex items-center justify-between p-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm hover:shadow-md transition-all cursor-pointer border border-surface-container/50 dark:border-slate-800"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center shrink-0 ${
                              idx === 0 ? 'text-primary' : idx === 1 ? 'text-secondary' : 'text-tertiary'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[22px]">
                              {store.categoryIcon}
                            </span>
                          </div>
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-semibold text-on-surface dark:text-white truncate">
                                {store.name}
                              </span>
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  store.isPaused ? 'bg-amber-500' : 'bg-primary-container'
                                }`}
                              />
                            </div>
                            <span className="text-xs text-outline dark:text-slate-400 truncate">
                              {store.todayOrdersCount} ta buyurtma •{' '}
                              {store.isPaused ? 'Yopiq / Pauzada' : 'Ochiq'}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end shrink-0 pl-2">
                          <span className="text-sm text-on-surface dark:text-white font-semibold tabular-nums">
                            {formatSum(store.todayRevenue)}
                          </span>
                          <span className="text-[11px] text-outline dark:text-slate-400">so‘m</span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Right Column: Low Stock Alerts + Tracked Inventory + Top Selling */}
              <div className="lg:col-span-6 flex flex-col gap-5">
                {/* Low Stock Warning Alert & Tracked Inventory */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={`material-symbols-outlined text-[20px] ${
                          hasLowStock ? 'text-error' : 'text-primary'
                        }`}
                      >
                        {hasLowStock ? 'warning' : 'verified'}
                      </span>
                      <span className="text-sm font-bold text-on-surface dark:text-white truncate">
                        Kam qolgan tovarlar
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                        hasLowStock
                          ? 'bg-error-container text-on-error-container'
                          : 'bg-secondary-container/70 text-primary'
                      }`}
                    >
                      {analytics.totalLowStockCount} ta diqqat markazida
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    {analytics.lowStockProducts.slice(0, 4).map((item, i) => (
                      <div
                        key={`low-prod-${item.product_id}`}
                        className="flex items-center justify-between p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm border border-error/20 dark:border-red-900/40"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-surface-container-high dark:bg-slate-800">
                            <SafeImage
                              src={resolveMediaUrl(item.image_url)}
                              alt={item.name}
                              className="w-full h-full object-cover"
                              fallbackIcon="inventory_2"
                            />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm font-semibold text-on-surface dark:text-white truncate">
                              {item.name}
                            </span>
                            <span className="text-xs text-outline dark:text-slate-400 truncate">
                              {item.store_name || 'Filial'} •{' '}
                              <strong className="text-error font-semibold">
                                {formatAnalyticsQty(item.remaining_quantity)} dona qoldi
                              </strong>
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const matched = products.find((p) => p.id === String(item.product_id));
                            if (matched) openQuickStock(matched.id);
                            else
                              navigate('edit-product', {
                                storeId: String(item.store_id),
                                productId: String(item.product_id),
                              });
                          }}
                          className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold transition-transform active:scale-95 cursor-pointer ${
                            i === 0
                              ? 'bg-primary text-on-primary hover:bg-primary-container'
                              : 'bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-slate-100 hover:bg-surface-variant'
                          }`}
                        >
                          {i === 0 ? 'To‘ldirish' : 'Qoldiq'}
                        </button>
                      </div>
                    ))}

                    {analytics.lowStockWarehouseItems.slice(0, 4).map((wh) => (
                      <div
                        key={`low-wh-${wh.id}`}
                        className="flex items-center justify-between p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm border border-amber-500/25 dark:border-amber-900/40"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 rounded-lg bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                            <span className="material-symbols-outlined text-[20px]">warehouse</span>
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm font-semibold text-on-surface dark:text-white truncate">
                              {wh.name}
                            </span>
                            <span className="text-xs text-outline dark:text-slate-400 truncate">
                              {wh.store_name || 'Ombor'} •{' '}
                              <strong className="text-error font-semibold">
                                {formatAnalyticsQty(wh.remaining)} {wh.unit} qoldi
                              </strong>
                              {wh.min_stock > 0
                                ? ` (min: ${formatAnalyticsQty(wh.min_stock)})`
                                : ''}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('warehouse', { storeId: String(wh.store_id) })}
                          className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-slate-100 hover:bg-surface-variant cursor-pointer"
                        >
                          Ombor
                        </button>
                      </div>
                    ))}

                    {!hasLowStock && (
                      <div className="p-3.5 rounded-xl bg-secondary-container/35 dark:bg-emerald-950/30 border border-primary/15 text-on-secondary-container dark:text-emerald-200 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="material-symbols-outlined text-[20px] text-primary shrink-0">
                            check_circle
                          </span>
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs font-semibold truncate">
                              Barcha mahsulotlar va ombor zaxirasi yetarli darajada
                            </span>
                            <span className="text-[11px] opacity-80 truncate">
                              {analytics.trackedProductCount} ta kuzatilayotgan mahsulot ·{' '}
                              {analytics.warehouseItems.length} ta ombor pozitsiyasi
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Tracked Stock & Warehouse Overview from /product-analytics */}
                  {(analytics.stockProducts.length > 0 || analytics.warehouseItems.length > 0) && (
                    <div className="mt-1 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 p-3.5 shadow-xs flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold text-on-surface dark:text-white">
                          Kuzatilayotgan zaxira
                        </span>
                        <div className="flex items-center gap-1 bg-surface-container dark:bg-slate-800 p-0.5 rounded-lg">
                          <button
                            type="button"
                            onClick={() => setStockPreviewTab('products')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              stockPreviewTab === 'products'
                                ? 'bg-surface-container-lowest dark:bg-slate-700 text-primary shadow-xs'
                                : 'text-on-surface-variant dark:text-slate-400'
                            }`}
                          >
                            Mahsulotlar ({analytics.stockProducts.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setStockPreviewTab('warehouse')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                              stockPreviewTab === 'warehouse'
                                ? 'bg-surface-container-lowest dark:bg-slate-700 text-primary shadow-xs'
                                : 'text-on-surface-variant dark:text-slate-400'
                            }`}
                          >
                            Ombor ({analytics.warehouseItems.length})
                          </button>
                        </div>
                      </div>

                      {stockPreviewTab === 'products' ? (
                        <div className="flex flex-col gap-1.5">
                          {analytics.stockProducts.length === 0 ? (
                            <p className="text-xs text-outline text-center py-2">
                              Kuzatilayotgan mahsulotlar mavjud emas
                            </p>
                          ) : (
                            analytics.stockProducts.map((sp) => {
                              const primaryIng = sp.ingredients?.[0];
                              return (
                                <button
                                  key={`stock-prod-${sp.product_id}`}
                                  type="button"
                                  onClick={() => {
                                    const matched = products.find(
                                      (p) => p.id === String(sp.product_id)
                                    );
                                    if (matched) openQuickStock(matched.id);
                                    else
                                      navigate('edit-product', {
                                        storeId: String(sp.store_id),
                                        productId: String(sp.product_id),
                                      });
                                  }}
                                  className="w-full text-left flex items-center justify-between gap-2.5 p-2 rounded-xl hover:bg-surface-container-low dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 bg-surface-container-high dark:bg-slate-800">
                                      <SafeImage
                                        src={resolveMediaUrl(sp.image_url)}
                                        alt={sp.name}
                                        className="w-full h-full object-cover"
                                        fallbackIcon="inventory_2"
                                      />
                                    </div>
                                    <div className="flex flex-col min-w-0">
                                      <span className="text-xs font-semibold text-on-surface dark:text-white truncate">
                                        {sp.name}
                                      </span>
                                      <span className="text-[11px] text-outline dark:text-slate-400 truncate">
                                        {sp.store_name}
                                        {primaryIng
                                          ? ` · ${primaryIng.name} (min: ${formatAnalyticsQty(
                                              primaryIng.min_stock
                                            )})`
                                          : ''}
                                      </span>
                                    </div>
                                  </div>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${
                                      sp.is_low_stock
                                        ? 'bg-error-container text-on-error-container'
                                        : 'bg-secondary-container/60 text-primary'
                                    }`}
                                  >
                                    {formatAnalyticsQty(sp.remaining_quantity)} dona
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-0.5">
                          {analytics.warehouseItems.length === 0 ? (
                            <p className="text-xs text-outline text-center py-2">
                              Ombor pozitsiyalari topilmadi
                            </p>
                          ) : (
                            analytics.warehouseItems.map((wh) => (
                              <button
                                key={`wh-item-${wh.id}`}
                                type="button"
                                onClick={() =>
                                  navigate('warehouse', { storeId: String(wh.store_id) })
                                }
                                className="w-full text-left flex items-center justify-between gap-2.5 p-2 rounded-xl hover:bg-surface-container-low dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-lg bg-surface-container-high dark:bg-slate-800 text-primary flex items-center justify-center shrink-0">
                                    <span className="material-symbols-outlined text-[17px]">
                                      inventory_2
                                    </span>
                                  </div>
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-xs font-semibold text-on-surface dark:text-white truncate">
                                      {wh.name}
                                    </span>
                                    <span className="text-[11px] text-outline dark:text-slate-400 truncate">
                                      {wh.store_name}
                                      {wh.min_stock > 0
                                        ? ` · Min: ${formatAnalyticsQty(wh.min_stock)} ${wh.unit}`
                                        : ''}
                                    </span>
                                  </div>
                                </div>
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums shrink-0 ${
                                    wh.is_low_stock
                                      ? 'bg-error-container text-on-error-container'
                                      : 'bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-slate-200'
                                  }`}
                                >
                                  {formatAnalyticsQty(wh.remaining)} {wh.unit}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Top Selling Products */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-on-surface dark:text-white">
                      Top sotilgan mahsulotlar
                    </span>
                    <span className="text-[11px] font-medium text-outline dark:text-slate-400">
                      {analytics.topProducts.length > 0
                        ? `Oxirgi 30 kun · ${analytics.topProducts.length} ta`
                        : 'Real sotuvlar'}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    {analytics.topProducts.length > 0 ? (
                      <>
                        {(showAllTopProducts
                          ? analytics.topProducts
                          : analytics.topProducts.slice(0, 5)
                        ).map((tp, idx) => (
                          <button
                            key={`top-analytics-${tp.product_id}`}
                            type="button"
                            onClick={() =>
                              navigate('edit-product', {
                                storeId: String(tp.store_id),
                                productId: String(tp.product_id),
                              })
                            }
                            className="w-full text-left flex items-center justify-between p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm hover:shadow-md transition-all cursor-pointer border border-surface-container/50 dark:border-slate-800"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-surface-container-high dark:bg-slate-800">
                                <SafeImage
                                  src={resolveMediaUrl(tp.image_url)}
                                  alt={tp.name}
                                  className="w-full h-full object-cover"
                                  fallbackIcon="restaurant"
                                />
                                <span
                                  className={`absolute top-0 left-0 text-[10px] font-bold px-1.5 py-0.5 rounded-br-md ${
                                    idx === 0
                                      ? 'bg-secondary-fixed text-on-secondary-fixed'
                                      : 'bg-surface-container-highest text-on-surface'
                                  }`}
                                >
                                  #{idx + 1}
                                </span>
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className="text-sm font-semibold text-on-surface dark:text-white truncate">
                                  {tp.name}
                                </span>
                                <div className="flex items-center gap-1.5 flex-wrap text-xs text-outline dark:text-slate-400">
                                  <span className="truncate max-w-[130px]">{tp.store_name}</span>
                                  <span>•</span>
                                  <span className="text-primary font-semibold tabular-nums">
                                    {formatAnalyticsQty(tp.quantity_sold)} ta sotildi
                                  </span>
                                  {tp.remaining_quantity !== null &&
                                    tp.remaining_quantity !== undefined && (
                                      <span
                                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums ${
                                          tp.is_low_stock
                                            ? 'bg-error-container text-on-error-container'
                                            : 'bg-surface-container-high dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                                        }`}
                                      >
                                        {formatAnalyticsQty(tp.remaining_quantity)} qoldi
                                      </span>
                                    )}
                                </div>
                              </div>
                            </div>
                            <div className="flex flex-col items-end shrink-0 pl-2">
                              <span className="text-sm text-on-surface dark:text-white font-semibold tabular-nums">
                                {formatSum(tp.revenue)}
                              </span>
                              <span className="text-[11px] text-outline dark:text-slate-400">
                                so‘m
                              </span>
                            </div>
                          </button>
                        ))}
                        {analytics.topProducts.length > 5 && (
                          <button
                            type="button"
                            onClick={() => setShowAllTopProducts((prev) => !prev)}
                            className="w-full py-2 rounded-xl bg-surface-container-low dark:bg-slate-800/70 hover:bg-surface-container text-xs font-semibold text-primary transition-colors cursor-pointer"
                          >
                            {showAllTopProducts
                              ? 'Yig‘ish'
                              : `Barchasini ko‘rish (${analytics.topProducts.length} ta)`}
                          </button>
                        )}
                      </>
                    ) : storeAnalytics &&
                      storeAnalytics.top_products.length > 0 &&
                      !filterAllStores ? (
                      storeAnalytics.top_products.slice(0, 5).map((tp, idx) => (
                        <button
                          key={tp.product_id}
                          type="button"
                          onClick={() =>
                            navigate('edit-product', {
                              storeId: activeStore?.id,
                              productId: String(tp.product_id),
                            })
                          }
                          className="w-full text-left flex items-center justify-between p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm hover:shadow-md transition-all cursor-pointer border border-surface-container/50 dark:border-slate-800"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-lg bg-secondary-container text-on-secondary-container font-bold text-xs flex items-center justify-center shrink-0">
                              #{idx + 1}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="text-sm font-semibold text-on-surface dark:text-white truncate">
                                {tp.name || `Mahsulot #${tp.product_id}`}
                              </span>
                              <span className="text-xs text-primary font-semibold">
                                {tp.sold_quantity} ta sotildi
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-col items-end shrink-0 pl-2">
                            <span className="text-sm text-on-surface dark:text-white font-semibold tabular-nums">
                              {formatSum(tp.total_revenue)}
                            </span>
                            <span className="text-[11px] text-outline dark:text-slate-400">
                              so‘m
                            </span>
                          </div>
                        </button>
                      ))
                    ) : topSellingFallback.length > 0 ? (
                      topSellingFallback.slice(0, 3).map((item, idx) => {
                        const store = stores.find((s) => s.id === item.storeId);
                        const totalRev = item.price * item.soldCount;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() =>
                              navigate('edit-product', { storeId: item.storeId, productId: item.id })
                            }
                            className="w-full text-left flex items-center justify-between p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm hover:shadow-md transition-all cursor-pointer border border-surface-container/50 dark:border-slate-800"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-surface-container-high dark:bg-slate-800">
                                <SafeImage
                                  src={item.images[0]}
                                  alt={item.name.uz}
                                  className="w-full h-full object-cover"
                                  fallbackIcon="restaurant"
                                />
                                <span
                                  className={`absolute top-0 left-0 text-[10px] font-bold px-1.5 py-0.5 rounded-br-md ${
                                    idx === 0
                                      ? 'bg-secondary-fixed text-on-secondary-fixed'
                                      : 'bg-surface-container-highest text-on-surface'
                                  }`}
                                >
                                  #{idx + 1}
                                </span>
                              </div>
                              <div className="flex flex-col min-w-0">
                                <span className="text-sm font-semibold text-on-surface dark:text-white truncate">
                                  {item.name.uz}
                                </span>
                                <span className="text-xs text-outline dark:text-slate-400 truncate">
                                  {store?.name.split(' ').slice(0, 2).join(' ')} •{' '}
                                  <span className="text-primary font-semibold">
                                    {item.soldCount} ta sotildi
                                  </span>
                                </span>
                              </div>
                            </div>
                            <div className="flex flex-col items-end shrink-0 pl-2">
                              <span className="text-sm text-on-surface dark:text-white font-semibold tabular-nums">
                                {formatSum(totalRev)}
                              </span>
                              <span className="text-[11px] text-outline dark:text-slate-400">
                                so‘m
                              </span>
                            </div>
                          </button>
                        );
                      })
                    ) : (
                      <div className="p-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/50 dark:border-slate-800 text-xs text-outline text-center">
                        Sotuvlar ma’lumoti hali mavjud emas
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
};
