import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { CardGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { Order, OrderStatus } from '../types';
import { formatQuantity } from '../utils/orderItems';

type OrderTab = 'all' | OrderStatus;

const STATUS_META: Record<
  OrderStatus,
  {
    label: string;
    barClass: string;
    badgeClass: string;
    dotClass?: string;
    pulse?: boolean;
  }
> = {
  pending: {
    label: 'Kutilmoqda',
    barClass: 'bg-amber-500 h-1.5',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
    dotClass: 'bg-amber-600',
    pulse: true,
  },
  preparing: {
    label: 'Tayyorlanmoqda',
    barClass: 'bg-blue-600 h-1',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300',
    dotClass: 'bg-blue-600',
    pulse: true,
  },
  ready: {
    label: 'Tayyor',
    barClass: 'bg-purple-600 h-1',
    badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300',
  },
  delivering: {
    label: 'Yetkazilmoqda',
    barClass: 'bg-indigo-600 h-1',
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300',
    dotClass: 'bg-indigo-600',
    pulse: true,
  },
  delivered: {
    label: 'Yetkazildi',
    barClass: 'bg-emerald-600 h-1',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
  },
  cancelled: {
    label: 'Bekor qilingan',
    barClass: 'bg-error h-1',
    badgeClass: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
  },
};

const REJECT_PRESETS = [
  'Mahsulot tugagan',
  'Hozir buyurtma juda ko‘p, vaqtida tayyorlab bo‘lmaydi',
  'Mijoz bilan bog‘lanib bo‘lmadi',
  'Do‘kon yopilishi arafasida',
];

const PAGE_SIZE = 20;

function tashkentDay(iso: string): string {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? '' : new Date(time + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export const OrdersScreen: React.FC = () => {
  const { stores, orders, ordersLoading, updateOrderStatus, navigate, showToast } = useApp();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [storeMenuOpen, setStoreMenuOpen] = useState(false);
  const [statusTab, setStatusTab] = useState<OrderTab>('all');
  const [search, setSearch] = useState('');
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | 'delivery' | 'pickup'>('all');
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);

  const [rejectOrderTarget, setRejectOrderTarget] = useState<Order | null>(null);
  const [rejectReason, setRejectReason] = useState(REJECT_PRESETS[0]);

  const storeScopedOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (storeFilter !== 'all' && o.storeId !== storeFilter) return false;
        if (!dateFrom && !dateTo) return true;
        const day = o.createdAt ? tashkentDay(o.createdAt) : '';
        return Boolean(day) && (!dateFrom || day >= dateFrom) && (!dateTo || day <= dateTo);
      }),
    [orders, storeFilter, dateFrom, dateTo]
  );

  const counts = useMemo(() => {
    return {
      all: storeScopedOrders.length,
      pending: storeScopedOrders.filter((o) => o.status === 'pending').length,
      preparing: storeScopedOrders.filter((o) => o.status === 'preparing').length,
      ready: storeScopedOrders.filter((o) => o.status === 'ready').length,
      delivering: storeScopedOrders.filter((o) => o.status === 'delivering').length,
      delivered: storeScopedOrders.filter((o) => o.status === 'delivered').length,
      cancelled: storeScopedOrders.filter((o) => o.status === 'cancelled').length,
    };
  }, [storeScopedOrders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return storeScopedOrders.filter((o) => {
      if (statusTab !== 'all' && o.status !== statusTab) return false;
      if (deliveryFilter !== 'all' && o.deliveryType !== deliveryFilter) return false;
      if (q) {
        const hit =
          o.orderNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.itemsSummary.toLowerCase().includes(q) ||
          o.storeName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [storeScopedOrders, statusTab, deliveryFilter, search]);

  const selectedStoreLabel =
    storeFilter === 'all'
      ? 'Barcha do‘konlar'
      : stores.find((s) => s.id === storeFilter)?.name || 'Barcha do‘konlar';

  const tabs: { id: OrderTab; label: string; count: number; badgeClass: string }[] = [
    {
      id: 'all',
      label: 'Barchasi',
      count: counts.all,
      badgeClass: 'bg-surface-container dark:bg-slate-700 text-on-surface dark:text-slate-100',
    },
    {
      id: 'pending',
      label: 'Kutilmoqda',
      count: counts.pending,
      badgeClass: 'bg-amber-500 text-white',
    },
    {
      id: 'preparing',
      label: 'Tayyorlanmoqda',
      count: counts.preparing,
      badgeClass: 'bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-200',
    },
    {
      id: 'ready',
      label: 'Tayyor',
      count: counts.ready,
      badgeClass: 'bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-200',
    },
    {
      id: 'delivering',
      label: 'Yetkazilmoqda',
      count: counts.delivering,
      badgeClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-200',
    },
    {
      id: 'delivered',
      label: 'Yetkazildi',
      count: counts.delivered,
      badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200',
    },
    {
      id: 'cancelled',
      label: 'Bekor qilingan',
      count: counts.cancelled,
      badgeClass: 'bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-200',
    },
  ];

  const handleConfirmReject = () => {
    if (!rejectOrderTarget) return;
    updateOrderStatus(
      rejectOrderTarget.id,
      'cancelled',
      `Sabab: ${rejectReason.trim() || 'Do‘kon tomonidan rad etildi'}`
    );
    setRejectOrderTarget(null);
  };

  return (
    <AppShell
      mode="tab"
      activeTab="orders"
      title="Buyurtmalar"
      subtitle="OlibKel Seller"
    >
      <div className="flex flex-col gap-4 pb-6">
        {/* Top Store Selector + Live Pending Counter */}
        <div className="flex items-center justify-between gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setStoreMenuOpen((o) => !o)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-surface-container-high dark:bg-slate-800 rounded-full shadow-sm active:scale-95 transition-transform text-on-surface dark:text-white cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px] text-primary">
                storefront
              </span>
              <span className="text-xs sm:text-sm font-semibold max-w-[190px] truncate">
                {selectedStoreLabel}
              </span>
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                expand_more
              </span>
            </button>

            {storeMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setStoreMenuOpen(false)}
                />
                <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 shadow-2xl border border-surface-container dark:border-slate-800 z-30 py-1.5 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      setStoreFilter('all');
                      setStoreMenuOpen(false);
                    }}
                    className={`w-full text-left px-4 py-2.5 text-xs font-semibold flex items-center justify-between cursor-pointer ${
                      storeFilter === 'all'
                        ? 'text-primary bg-primary-fixed/30 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'text-on-surface dark:text-slate-200 hover:bg-surface-container-low dark:hover:bg-slate-800'
                    }`}
                  >
                    <span>Barcha do‘konlar</span>
                    {storeFilter === 'all' && (
                      <span className="material-symbols-outlined text-[18px]">check</span>
                    )}
                  </button>
                  {stores.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setStoreFilter(s.id);
                        setStoreMenuOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2.5 text-xs font-semibold flex items-center justify-between cursor-pointer ${
                        storeFilter === s.id
                          ? 'text-primary bg-primary-fixed/30 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'text-on-surface dark:text-slate-200 hover:bg-surface-container-low dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate pr-2">{s.name}</span>
                      {storeFilter === s.id && (
                        <span className="material-symbols-outlined text-[18px] shrink-0">
                          check
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary-container dark:bg-emerald-950/70 text-on-secondary-container dark:text-emerald-300 rounded-full shadow-sm">
            <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
            <span className="text-[11px] uppercase tracking-wider font-bold tabular-nums">
              {counts.pending} ta yangi
            </span>
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex items-center gap-2 relative">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buyurtma raqami yoki mijoz..."
              className="w-full h-12 pl-10 pr-10 bg-surface-container-lowest dark:bg-slate-900 rounded-xl shadow-sm text-on-surface dark:text-white text-sm placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            <button
              type="button"
              aria-label="Buyurtma QR skanerlash"
              onClick={() => {
                const firstActive = orders[0];
                if (firstActive) {
                  setSearch(firstActive.orderNumber);
                  showToast(`Buyurtma topildi: ${firstActive.orderNumber}`, 'qr_code_scanner');
                }
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-outline hover:text-primary transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">qr_code_scanner</span>
            </button>
          </div>

          <div className="relative">
            <button
              type="button"
              aria-label="Yetkazib berish filtri"
              onClick={() => setFilterPopoverOpen((o) => !o)}
              className="relative w-12 h-12 shrink-0 flex items-center justify-center bg-surface-container-lowest dark:bg-slate-900 rounded-xl shadow-sm active:scale-95 text-on-surface dark:text-slate-100 transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">tune</span>
              {deliveryFilter !== 'all' && (
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-error" />
              )}
            </button>

            {filterPopoverOpen && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setFilterPopoverOpen(false)}
                />
                <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 shadow-2xl border border-surface-container dark:border-slate-800 z-30 p-2 space-y-1">
                  <div className="px-2.5 py-1 text-[11px] font-bold uppercase text-outline">
                    Topshirish turi
                  </div>
                  {[
                    { id: 'all' as const, label: 'Barchasi' },
                    { id: 'delivery' as const, label: 'Yetkazib berish' },
                    { id: 'pickup' as const, label: 'Samovivoz (Olib ketish)' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setDeliveryFilter(opt.id);
                        setFilterPopoverOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between cursor-pointer ${
                        deliveryFilter === opt.id
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface dark:text-slate-200 hover:bg-surface-container-low dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {deliveryFilter === opt.id && (
                        <span className="material-symbols-outlined text-[16px]">check</span>
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Horizontal Scrolling Status Tabs */}
        <div className="-mx-4 px-4 lg:mx-0 lg:px-0 overflow-x-auto no-scrollbar py-1">
          <div className="flex items-center gap-2 min-w-max">
            {tabs.map((tab) => {
              const active = statusTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl shadow-sm text-xs font-semibold active:scale-95 transition-all cursor-pointer ${
                    active
                      ? tab.id === 'pending'
                        ? 'bg-amber-100 text-amber-950 ring-1 ring-amber-300 dark:bg-amber-900/60 dark:text-amber-100'
                        : 'bg-primary text-on-primary'
                      : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-low'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                      active && tab.id !== 'pending'
                        ? 'bg-white/20 text-white'
                        : tab.badgeClass
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Orders Grid / Queue */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5">
            <span className="text-outline">Sanadan</span>
            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-9 px-2.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800"
            />
          </label>
          <label className="flex items-center gap-1.5">
            <span className="text-outline">gacha</span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-9 px-2.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800"
            />
          </label>
          {(dateFrom || dateTo) && (
            <button
              type="button"
              onClick={() => {
                setDateFrom('');
                setDateTo('');
              }}
              className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 font-semibold cursor-pointer"
            >
              Sanani tozalash
            </button>
          )}
          {orders.length >= 100 && <span className="text-outline">Oxirgi 100 ta buyurtma ichida</span>}
        </div>

        {ordersLoading && orders.length === 0 ? (
          <CardGridSkeleton count={4} />
        ) : filteredOrders.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center shadow-sm flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center text-outline">
              <span className="material-symbols-outlined text-[28px]">receipt_long</span>
            </div>
            <div>
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Buyurtmalar topilmadi
              </h3>
              <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-1">
                Ushbu bo‘lim yoki qidiruv bo‘yicha faol buyurtma mavjud emas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setStatusTab('all');
                setSearch('');
                setDeliveryFilter('all');
                setStoreFilter('all');
                setDateFrom('');
                setDateTo('');
              }}
              className="px-4 py-2 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-100 text-xs font-semibold cursor-pointer"
            >
              Barchasini ko‘rsatish
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredOrders.slice(0, visibleCount).map((order) => {
              const meta = STATUS_META[order.status];
              return (
                <div
                  key={order.id}
                  onClick={() =>
                    navigate('order-detail', { orderId: order.id, storeId: order.storeId })
                  }
                  className={`relative bg-surface-container-lowest dark:bg-slate-900 rounded-2xl shadow-sm overflow-hidden transition-all duration-200 hover:shadow-md cursor-pointer border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between ${
                    order.status === 'delivered' || order.status === 'cancelled'
                      ? 'opacity-95 hover:opacity-100'
                      : ''
                  }`}
                >
                  <div>
                    {/* Status Top Accent Bar */}
                    <div className={`w-full ${meta.barClass}`} />

                    <div className="p-4 flex flex-col gap-3">
                      {/* Header Row */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-base font-bold text-on-surface dark:text-white tracking-tight">
                              {order.orderNumber}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${meta.badgeClass}`}
                            >
                              {meta.dotClass && (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${meta.dotClass} ${
                                    meta.pulse ? 'animate-pulse' : ''
                                  }`}
                                />
                              )}
                              {order.status === 'delivered' && (
                                <span className="material-symbols-outlined text-[13px]">
                                  done_all
                                </span>
                              )}
                              {order.status === 'cancelled' && (
                                <span className="material-symbols-outlined text-[13px]">
                                  cancel
                                </span>
                              )}
                              <span>{meta.label}</span>
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 mt-1 text-xs text-on-surface-variant dark:text-slate-400">
                            <span className="material-symbols-outlined text-[15px] text-outline">
                              schedule
                            </span>
                            <span>{order.timeAgoLabel}</span>
                            <span className="text-outline">•</span>
                            <span className="font-medium text-primary dark:text-emerald-400 truncate">
                              {order.storeName}
                            </span>
                          </div>
                        </div>

                        {order.status === 'preparing' && order.timerLabel ? (
                          <div className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-bold shrink-0 tabular-nums">
                            <span className="material-symbols-outlined text-[16px]">timer</span>
                            <span>{order.timerLabel}</span>
                          </div>
                        ) : order.status === 'pending' ? (
                          <span className="material-symbols-outlined text-amber-600 text-[22px] shrink-0">
                            notifications_active
                          </span>
                        ) : order.status === 'ready' ? (
                          <span className="material-symbols-outlined text-purple-600 text-[22px] shrink-0">
                            package_2
                          </span>
                        ) : (
                          <span className="text-sm font-bold text-on-surface dark:text-white shrink-0 tabular-nums">
                            {formatSum(order.totalAmount)} so‘m
                          </span>
                        )}
                      </div>

                      {/* Customer & Delivery Panel */}
                      <div
                        className={`flex items-center gap-3 p-3 rounded-xl ${
                          order.status === 'ready'
                            ? 'bg-purple-50/70 dark:bg-purple-950/30'
                            : 'bg-surface-container-low dark:bg-slate-800/80'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                            order.status === 'pending'
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              : order.status === 'preparing'
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                              : order.status === 'ready'
                              ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-200'
                              : order.status === 'cancelled'
                              ? 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300'
                              : 'bg-primary/10 text-primary'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[20px]">
                            {order.deliveryType === 'pickup'
                              ? 'shopping_bag'
                              : order.status === 'ready' || order.status === 'delivering'
                              ? 'local_shipping'
                              : order.status === 'cancelled' || order.status === 'delivered'
                              ? 'person'
                              : 'two_wheeler'}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-sm font-semibold text-on-surface dark:text-white truncate">
                              {order.customerName}
                            </h4>
                            {order.deliveryType === 'pickup' ? (
                              <span className="px-2 py-0.5 rounded bg-surface-variant dark:bg-slate-700 text-on-surface-variant dark:text-slate-200 text-[10px] font-bold shrink-0">
                                SAMOVIVOZ
                              </span>
                            ) : order.courierNotFound ? (
                              <span className="text-amber-800 dark:text-amber-300 text-[11px] font-bold shrink-0">
                                Kuryer topilmadi
                              </span>
                            ) : order.courierName ? (
                              <span className="text-purple-800 dark:text-purple-300 text-[11px] font-semibold shrink-0">
                                {order.courierName}
                              </span>
                            ) : (
                              <span className="text-[11px] text-outline shrink-0">
                                {order.customerPhone}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-on-surface-variant dark:text-slate-400 truncate mt-0.5">
                            {order.courierEta || order.address}
                          </p>
                        </div>
                      </div>

                      {/* Items & Notes */}
                      <div className="space-y-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm text-on-surface dark:text-slate-200 line-clamp-1">
                            {order.itemsSummary}
                          </span>
                          <span className="text-[11px] font-semibold text-outline shrink-0">
                            {formatQuantity(order.itemCount)} birlik
                          </span>
                        </div>
                        {order.note && (
                          <p className="text-xs text-on-surface-variant dark:text-slate-400 italic">
                            Qo‘shimcha izoh: "{order.note}"
                          </p>
                        )}
                      </div>

                      {/* Cancellation Box */}
                      {order.status === 'cancelled' && (
                        <div className="p-3 rounded-xl bg-error-container/60 dark:bg-red-950/40 space-y-1">
                          <div className="flex items-center gap-1.5 text-error dark:text-red-300 text-xs font-medium">
                            <span className="material-symbols-outlined text-[16px]">info</span>
                            <span>{order.cancelReason || 'Buyurtma bekor qilindi'}</span>
                          </div>
                          {order.refundNote && (
                            <div className="flex items-center gap-1 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold">
                              <span className="material-symbols-outlined text-[14px] text-emerald-600">
                                verified
                              </span>
                              <span>{order.refundNote}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Pricing & Payment Row */}
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-lg font-bold text-on-surface dark:text-white tabular-nums">
                          {formatSum(order.totalAmount)} so‘m
                        </span>
                        <div
                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                            order.isPaid
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                              : 'bg-surface-container dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                          }`}
                        >
                          <span
                            className={`material-symbols-outlined text-[16px] ${
                              order.isPaid ? 'text-emerald-600' : 'text-outline'
                            }`}
                          >
                            {order.isPaid ? 'verified' : 'payments'}
                          </span>
                          <span>{order.paymentMethod}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Workflow Actions Footer */}
                  <div
                    className="px-4 pb-4 pt-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {order.status === 'pending' && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRejectReason(REJECT_PRESETS[0]);
                            setRejectOrderTarget(order);
                          }}
                          className="h-11 px-3 rounded-xl bg-error-container/60 hover:bg-error-container text-error text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">close</span>
                          <span>Rad etish</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => updateOrderStatus(order.id, 'preparing')}
                          className="h-11 px-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            check_circle
                          </span>
                          <span>Qabul qilish</span>
                        </button>
                      </div>
                    )}

                    {order.status === 'preparing' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, 'ready')}
                        className="w-full h-11 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">done_all</span>
                        <span>Tayyor deb belgilash</span>
                      </button>
                    )}

                    {order.status === 'ready' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, 'delivering')}
                        className="w-full h-11 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">handshake</span>
                        <span>Kuryerga topshirish</span>
                      </button>
                    )}

                    {order.status === 'delivering' && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.id, 'delivered')}
                        className="w-full h-11 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">task_alt</span>
                        <span>Yetkazildi deb yakunlash</span>
                      </button>
                    )}

                    {(order.status === 'delivered' || order.status === 'cancelled') && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate('order-detail', { orderId: order.id, storeId: order.storeId })
                        }
                        className="w-full h-11 rounded-xl bg-surface-container dark:bg-slate-800 hover:bg-surface-container-high text-on-surface dark:text-slate-100 text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
                      >
                        <span>Batafsil ko‘rish</span>
                        <span className="material-symbols-outlined text-[18px]">chevron_right</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Reject Reason Modal */}
      {rejectOrderTarget && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase text-error">
                  Buyurtmani rad etish
                </span>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  {rejectOrderTarget.orderNumber} — {rejectOrderTarget.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectOrderTarget(null)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-on-surface-variant dark:text-slate-300">
                Sababni tanlang:
              </div>
              {REJECT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    rejectReason === preset
                      ? 'bg-error-container text-on-error-container font-bold'
                      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
              <textarea
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Boshqa sabab yozing..."
                className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-error resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setRejectOrderTarget(null)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Ortga
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
              >
                Rad etishni tasdiqlash
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
