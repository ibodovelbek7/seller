import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { ordersApi, type CommerceOrderDetailDto } from '../services/ordersApi';
import { OrderStatus } from '../types';
import { courierState, dialablePhone } from '../utils/orderCourier';
import { mapOrderLines, parseItemsSummary } from '../utils/orderItems';

const STEPS: { status: OrderStatus; label: string; icon: string }[] = [
  { status: 'pending', label: 'Yangi', icon: 'notifications_active' },
  { status: 'preparing', label: 'Tayyorlanmoqda', icon: 'skillet' },
  { status: 'ready', label: 'Tayyor', icon: 'package_2' },
  { status: 'delivering', label: 'Kuryerda', icon: 'two_wheeler' },
  { status: 'delivered', label: 'Yetkazildi', icon: 'task_alt' },
];

const REJECT_PRESETS = [
  'Mahsulot tugagan',
  'Hozir buyurtma juda ko‘p, vaqtida tayyorlab bo‘lmaydi',
  'Mijoz bilan bog‘lanib bo‘lmadi',
  'Do‘kon yopilishi arafasida',
];

export const OrderDetailScreen: React.FC = () => {
  const {
    orders,
    stores,
    selectedOrderId,
    updateOrderStatus,
    navigate,
    showToast,
  } = useApp();

  // Jonli yangilanishda buyurtma ro‘yxatdan tushib qolsa, o‘rniga boshqasi ochilib ketmasin.
  const found = selectedOrderId ? orders.find((o) => o.id === selectedOrderId) : orders[0];
  const lastSeenRef = useRef(found);
  if (found) lastSeenRef.current = found;
  const order =
    found ?? (lastSeenRef.current?.id === selectedOrderId ? lastSeenRef.current : undefined);
  const store = stores.find((s) => s.id === order?.storeId) || stores[0];

  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState(REJECT_PRESETS[0]);
  const [retryingDelivery, setRetryingDelivery] = useState(false);

  const handleRetryDelivery = async () => {
    if (!order || retryingDelivery) return;
    const numericId = Number(order.id);
    if (!Number.isFinite(numericId) || numericId <= 0) {
      showToast('Buyurtma ID noto‘g‘ri', 'error');
      return;
    }
    setRetryingDelivery(true);
    try {
      await ordersApi.retryOrderDelivery(numericId);
      showToast('Kuryer qayta chaqirildi', 'two_wheeler');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Kuryerni qayta chaqirib bo‘lmadi'), 'error');
    } finally {
      setRetryingDelivery(false);
    }
  };

  // Miqdor va narxlar serverdagi buyurtma qatorlaridan olinadi.
  const [detail, setDetail] = useState<CommerceOrderDetailDto | null>(null);
  const [detailFailed, setDetailFailed] = useState(false);
  const orderId = order?.id;
  const orderStatus = order?.status;
  useEffect(() => {
    const numericId = Number(orderId);
    if (!Number.isFinite(numericId) || numericId <= 0) return;
    let active = true;
    setDetailFailed(false);
    ordersApi
      .getOrderDetail(numericId)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch(() => {
        if (active) setDetailFailed(true);
      });
    return () => {
      active = false;
    };
  }, [orderId, orderStatus]);

  const currentDetail = detail && String(detail.id) === orderId ? detail : null;
  const itemsSummary = order?.itemsSummary ?? '';
  const lines = useMemo(
    () => (currentDetail ? mapOrderLines(currentDetail.items) : parseItemsSummary(itemsSummary)),
    [currentDetail, itemsSummary]
  );

  if (!order) {
    return (
      <AppShell mode="stack" title="Buyurtma tafsilotlari">
        <div className="p-8 text-center bg-surface-container-lowest dark:bg-slate-900 rounded-2xl">
          Buyurtma topilmadi.
        </div>
      </AppShell>
    );
  }

  const currentStepIndex = STEPS.findIndex((s) => s.status === order.status);
  const isCancelled = order.status === 'cancelled';
  const settlement = currentDetail?.store_settlement;
  const courier = courierState(order);
  const callPhone = dialablePhone(
    currentDetail?.recipient_phone,
    currentDetail?.customer_phone,
    order.customerPhone
  );

  const badgeStyle: Record<OrderStatus, string> = {
    pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
    preparing: 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300',
    ready: 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300',
    delivering: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-300',
    delivered: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
    cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
  };

  const statusLabel: Record<OrderStatus, string> = {
    pending: 'Kutilmoqda',
    preparing: 'Tayyorlanmoqda',
    ready: 'Tayyor',
    delivering: 'Yetkazilmoqda',
    delivered: 'Yetkazildi',
    cancelled: 'Bekor qilingan',
  };

  return (
    <AppShell
      mode="stack"
      title={`Buyurtma ${order.orderNumber}`}
      headerBadge={
        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${badgeStyle[order.status]}`}>
          {statusLabel[order.status]}
        </span>
      }
      rightAction={
        <button
          type="button"
          aria-label="Chek chop etish"
          onClick={() => {
            showToast(`Chek ${order.orderNumber} chop etishga tayyorlandi`, 'print');
            window.print?.();
          }}
          className="w-10 h-10 rounded-full bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-on-surface dark:text-slate-200 hover:bg-surface-variant cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">print</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-8">
        {/* Top Status Progress Banner */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 lg:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-bold text-on-surface dark:text-white">
                  {order.orderNumber}
                </span>
                <span className="text-xs text-outline">· {order.timeAgoLabel}</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('store-detail', { storeId: store.id })}
                className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 mt-0.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px]">storefront</span>
                <span>{order.storeName}</span>
              </button>
            </div>
            {order.timerLabel && order.status === 'preparing' && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-bold tabular-nums">
                <span className="material-symbols-outlined text-[17px]">timer</span>
                <span>Tayyorlash vaqti: {order.timerLabel}</span>
              </div>
            )}
          </div>

          {isCancelled ? (
            <div className="p-3.5 rounded-xl bg-error-container/70 dark:bg-red-950/50 space-y-1.5">
              <div className="flex items-center gap-2 text-error dark:text-red-300 text-xs font-bold">
                <span className="material-symbols-outlined text-[18px]">cancel</span>
                <span>{order.cancelReason || 'Buyurtma bekor qilingan'}</span>
              </div>
              {order.refundNote && (
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 pl-6">
                  {order.refundNote}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              {STEPS.map((step, idx) => {
                const done = idx <= currentStepIndex;
                const current = idx === currentStepIndex;
                return (
                  <div key={step.status} className="flex flex-col items-center text-center gap-1.5">
                    <div
                      className={`w-full h-1.5 rounded-full transition-colors ${
                        done ? 'bg-primary' : 'bg-surface-container dark:bg-slate-800'
                      }`}
                    />
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                        current
                          ? 'bg-primary text-on-primary shadow-sm ring-4 ring-primary/15'
                          : done
                          ? 'bg-secondary-container text-primary'
                          : 'bg-surface-container-low dark:bg-slate-800 text-outline'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[17px]">{step.icon}</span>
                    </div>
                    <span
                      className={`text-[10px] sm:text-[11px] font-semibold leading-tight ${
                        done ? 'text-on-surface dark:text-white' : 'text-outline'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Split: Left Items & Notes, Right Customer + Financial Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column (7 cols) */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            {/* Items List */}
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  Buyurtma tarkibi
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-surface-container dark:bg-slate-800 text-xs font-bold tabular-nums">
                  {lines.length} xil
                </span>
              </div>

              <div className="divide-y divide-surface-container dark:divide-slate-800">
                {lines.map((item) => (
                  <div key={item.id} className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-surface-container-low dark:bg-slate-800 shrink-0">
                        <SafeImage
                          src={item.image}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          fallbackIcon="lunch_dining"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-on-surface dark:text-white truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-outline tabular-nums">
                          {item.quantityLabel}
                          {item.unitPrice !== undefined && ` × ${formatSum(item.unitPrice)} so‘m`}
                        </p>
                        {item.comment && <p className="text-xs text-outline">{item.comment}</p>}
                      </div>
                    </div>
                    {item.lineTotal !== undefined && (
                      <span className="text-sm font-bold text-on-surface dark:text-white shrink-0 tabular-nums">
                        {formatSum(item.lineTotal)} so‘m
                      </span>
                    )}
                  </div>
                ))}
              </div>

              {detailFailed && !currentDetail && (
                <p className="text-xs text-error">
                  Mahsulot narxlarini yuklab bo‘lmadi. Sahifani yangilang.
                </p>
              )}

              {order.note && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/50 flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-[18px] text-amber-700 dark:text-amber-300 shrink-0 mt-0.5">
                    sticky_note_2
                  </span>
                  <div>
                    <div className="text-[11px] font-bold uppercase text-amber-800 dark:text-amber-300">
                      Mijoz izohi
                    </div>
                    <p className="text-xs text-amber-950 dark:text-amber-100 mt-0.5">
                      “{order.note}”
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Financial Breakdown */}
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  Moliyaviy hisob-kitob
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${
                    order.isPaid
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : 'bg-surface-container dark:bg-slate-800 text-on-surface-variant'
                  }`}
                >
                  <span className="material-symbols-outlined text-[15px]">
                    {order.isPaid ? 'verified' : 'payments'}
                  </span>
                  {order.paymentMethod}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between text-on-surface-variant dark:text-slate-300">
                  <span>Mahsulotlar qiymati</span>
                  <span className="font-semibold tabular-nums">
                    {currentDetail ? `${formatSum(currentDetail.subtotal)} so‘m` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-on-surface-variant dark:text-slate-300">
                  <span>Yetkazib berish xizmati</span>
                  <span className="font-semibold tabular-nums">
                    {order.deliveryType !== 'delivery'
                      ? 'Olib ketish, bepul'
                      : currentDetail
                      ? `${formatSum(currentDetail.delivering_fee)} so‘m`
                      : '—'}
                  </span>
                </div>
                {!!currentDetail?.service_fee && (
                  <div className="flex items-center justify-between text-on-surface-variant dark:text-slate-300">
                    <span>Servis haqi</span>
                    <span className="font-semibold tabular-nums">
                      {formatSum(currentDetail.service_fee)} so‘m
                    </span>
                  </div>
                )}
                {!!currentDetail?.discount_amount && (
                  <div className="flex items-center justify-between text-on-surface-variant dark:text-slate-300">
                    <span>Chegirma</span>
                    <span className="font-semibold tabular-nums">
                      -{formatSum(currentDetail.discount_amount)} so‘m
                    </span>
                  </div>
                )}
                <div className="h-px bg-surface-container dark:bg-slate-800 my-1" />
                <div className="flex items-center justify-between text-sm font-bold text-on-surface dark:text-white">
                  <span>Jami mijoz to‘lovi</span>
                  <span className="tabular-nums">{formatSum(order.totalAmount)} so‘m</span>
                </div>
                {settlement && !isCancelled && (
                  <>
                    <div className="h-px bg-surface-container dark:bg-slate-800 my-1" />
                    <div className="flex items-center justify-between text-on-surface-variant dark:text-slate-300">
                      <span>Platforma xizmat haqi</span>
                      <span className="font-semibold tabular-nums">
                        {settlement.platform_fee > 0
                          ? `-${formatSum(settlement.platform_fee)} so‘m`
                          : 'olinmaydi'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-sm font-bold text-primary dark:text-emerald-400">
                      <span>Do‘konga tegadigan summa</span>
                      <span className="tabular-nums">{formatSum(settlement.net_amount)} so‘m</span>
                    </div>
                    <p className="text-[11px] text-outline">
                      Yetkazib berish puli do‘konga tegmaydi, mahsulot tannarxi ayirilmagan.
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right Column (5 cols): Customer + Delivery + Actions */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            {/* Customer Card */}
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Mijoz va Manzil
              </h3>
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-secondary-container text-primary flex items-center justify-center shrink-0 font-bold text-sm">
                    {order.customerName
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                      {order.customerName}
                    </div>
                    <div className="text-xs text-outline tabular-nums">{order.customerPhone}</div>
                  </div>
                </div>
                {callPhone && (
                <a
                  href={`tel:${callPhone}`}
                  aria-label="Mijozga qo‘ng‘iroq qilish"
                  className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                >
                  <span className="material-symbols-outlined text-[19px]">call</span>
                </a>
                )}
              </div>

              <div className="flex items-start gap-2.5 text-xs text-on-surface-variant dark:text-slate-300">
                <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">
                  {order.deliveryType === 'pickup' ? 'shopping_bag' : 'location_on'}
                </span>
                <div>
                  <div className="font-semibold text-on-surface dark:text-white">
                    {order.deliveryType === 'pickup' ? 'Mijoz o‘zi olib ketadi' : 'Yetkazib berish manzili'}
                  </div>
                  <p className="mt-0.5 leading-relaxed">{order.address}</p>
                </div>
              </div>
            </div>

            {/* Courier Card */}
            {order.deliveryType === 'delivery' && (
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-on-surface dark:text-white">
                    Kuryer ma’lumoti
                  </h3>
                </div>
                <div
                  className={`flex items-center gap-3 p-3 rounded-xl ${
                    courier.notFound
                      ? 'bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800'
                      : 'bg-surface-container-low dark:bg-slate-800'
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-900/50 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[21px]">local_shipping</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-on-surface dark:text-white">
                      {courier.title}
                    </div>
                    <div className="text-xs text-on-surface-variant dark:text-slate-400">
                      {courier.text}
                    </div>
                  </div>
                </div>
                {(courier.notFound || order.status === 'ready' || order.status === 'delivering') && (
                  <button
                    type="button"
                    disabled={retryingDelivery}
                    onClick={() => void handleRetryDelivery()}
                    className="w-full h-10 rounded-xl bg-purple-600/10 hover:bg-purple-600/15 text-purple-700 dark:text-purple-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <span className={`material-symbols-outlined text-[18px] ${retryingDelivery ? 'animate-spin' : ''}`}>
                      {retryingDelivery ? 'progress_activity' : 'refresh'}
                    </span>
                    <span>{retryingDelivery ? 'Kuryer chaqirilmoqda...' : 'Kuryerni qayta chaqirish'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Primary Workflow Actions */}
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-outline">
                Buyurtma boshqaruvi
              </div>

              {order.status === 'pending' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRejectReason(REJECT_PRESETS[0]);
                      setRejectOpen(true);
                    }}
                    className="h-12 rounded-xl bg-error-container/70 hover:bg-error-container text-error text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">close</span>
                    <span>Rad etish</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOrderStatus(order.id, 'preparing')}
                    className="h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">check_circle</span>
                    <span>Qabul qilish</span>
                  </button>
                </div>
              )}

              {order.status === 'preparing' && (
                <button
                  type="button"
                  onClick={() => updateOrderStatus(order.id, 'ready')}
                  className="w-full h-12 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">done_all</span>
                  <span>Tayyor deb belgilash</span>
                </button>
              )}

              {order.status === 'ready' && (
                <button
                  type="button"
                  onClick={() => updateOrderStatus(order.id, 'delivering')}
                  className="w-full h-12 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">handshake</span>
                  <span>Kuryerga topshirish</span>
                </button>
              )}

              {order.status === 'delivering' && (
                <button
                  type="button"
                  onClick={() => updateOrderStatus(order.id, 'delivered')}
                  className="w-full h-12 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">task_alt</span>
                  <span>Yetkazildi deb yakunlash</span>
                </button>
              )}

              {(order.status === 'delivered' || order.status === 'cancelled') && (
                <button
                  type="button"
                  onClick={() => navigate('orders')}
                  className="w-full h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">arrow_back</span>
                  <span>Barcha buyurtmalarga qaytish</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Reject Reason Modal */}
      {rejectOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase text-error">
                  Buyurtmani rad etish
                </span>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  {order.orderNumber} — {order.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-2">
              {REJECT_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRejectReason(preset)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-medium cursor-pointer ${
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
                className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-error resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={() => {
                  updateOrderStatus(order.id, 'cancelled', `Sabab: ${rejectReason}`);
                  setRejectOpen(false);
                }}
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
