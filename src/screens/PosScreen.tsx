import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PosQtyControl } from '../components/PosQtyControl';
import { PosStepBar } from '../components/PosStepBar';
import { SafeImage } from '../components/SafeImage';
import { CardGridSkeleton } from '../components/Skeleton';
import { initialShiftBoardView, ShiftBoard, ShiftBoardView } from '../components/ShiftBoard';
import { ShiftCashierSelect } from '../components/ShiftCashierSelect';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { shiftNetTurnover } from '../utils/shiftReport';
import { cartTotals, lineAmount, sellableFromDto, unitLabel } from '../utils/posCart';
import { roundQuantity } from '../utils/orderItems';
import { ApiClientError, getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import { posApi, PosSyncProductDto } from '../services/posApi';

interface DisplayPosItem {
  id: string;
  name: string;
  price: number;
  stockQty: number | null;
  inStock: boolean;
  step?: number;
  min?: number;
  unit: string;
  sku: string;
  barcode: string;
  categoryKey: string;
  categoryLabel: string;
  imageUrl: string | null;
  soldCount: number;
  threshold: number;
}

/** Chekdan qaytilganda shu smena va vaqt yana ochiladi. */
let returnTo: { storeId: string; view: ShiftBoardView } | null = null;

export const PosScreen: React.FC = () => {
  const {
    stores,
    products,
    posCatalog,
    posCurrentShift,
    posSalesSummary,
    posOutbox,
    apiSync,
    selectedStoreId,
    posTransactions,
    posCart,
    posDiscount,
    ownerProfile,
    openPosShift,
    closePosShiftWithZReport,
    refreshPosState,
    syncPosCatalog,
    flushPosOutbox,
    discardPosOutboxEntry,
    addPosCartItem,
    clearPosCart,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const isShiftOpen = Boolean(posCurrentShift?.is_open);

  const storeProductsMap = useMemo(() => {
    const map = new Map<string, (typeof products)[number]>();
    products
      .filter((p) => p.storeId === store.id)
      .forEach((p) => map.set(p.id, p));
    return map;
  }, [products, store.id]);

  const catalogItems = useMemo<DisplayPosItem[]>(() => {
    if (posCatalog.length > 0) {
      return posCatalog
        .filter((c) => c.is_active)
        .map((c) => {
          const matched = storeProductsMap.get(String(c.id));
          return {
            id: String(c.id),
            name: c.name,
            price: Number(c.price),
            stockQty: c.stock_qty,
            inStock: c.in_stock,
            step: c.quantity_step,
            min: c.min_quantity,
            unit: c.unit || matched?.unit || 'dona',
            sku: c.sku || matched?.sku || `#${c.id}`,
            barcode: c.barcode || matched?.barcode || '',
            categoryKey: matched?.categoryKey || (c.category_id ? `cat-${c.category_id}` : 'other'),
            categoryLabel: matched?.category || (c.category_id ? `Bo‘lim #${c.category_id}` : 'Umumiy'),
            imageUrl: resolveMediaUrl(c.image_url) || matched?.images[0] || null,
            soldCount: matched?.soldCount ?? 0,
            threshold: matched?.threshold ?? 5,
          };
        });
    }

    return products
      .filter((p) => p.storeId === store.id && p.isActive)
      .map((p) => ({
        id: p.id,
        name: p.name.uz,
        price: Math.round(p.price * (1 - p.discountPercent / 100)),
        stockQty: p.isStockTracked === false ? null : p.stock,
        inStock: p.inStock ?? p.stock > 0,
        unit: p.unit || 'dona',
        sku: p.sku,
        barcode: p.barcode,
        categoryKey: p.categoryKey,
        categoryLabel: p.category,
        imageUrl: p.images[0] || null,
        soldCount: p.soldCount,
        threshold: p.threshold,
      }));
  }, [posCatalog, products, store.id, storeProductsMap]);

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    catalogItems.forEach((p) => {
      if (p.categoryKey && p.categoryLabel) {
        map.set(p.categoryKey, p.categoryLabel);
      }
    });
    return [{ key: 'all', label: 'Barchasi' }].concat(
      Array.from(map.entries()).map(([key, label]) => ({ key, label }))
    );
  }, [catalogItems]);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [inlineQuery, setInlineQuery] = useState<string>('');
  const [remoteItems, setRemoteItems] = useState<PosSyncProductDto[] | null>(null);
  const [searchingRemote, setSearchingRemote] = useState(false);
  const [loadingCat, setLoadingCat] = useState<boolean>(false);

  const [section, setSection] = useState<'sale' | 'shifts'>(returnTo?.storeId === store.id ? 'shifts' : 'sale');
  const [board, setBoard] = useState(() =>
    returnTo?.storeId === store.id ? returnTo.view : initialShiftBoardView()
  );
  const [boardStore, setBoardStore] = useState(store.id);
  if (boardStore !== store.id) {
    setBoardStore(store.id);
    setBoard(initialShiftBoardView());
  }
  useEffect(() => {
    returnTo = null;
  }, []);
  const [openedShifts, setOpenedShifts] = useState(0);

  const [openShiftModal, setOpenShiftModal] = useState(false);
  const [shiftCashierId, setShiftCashierId] = useState<number | null>(null);
  const [openingCashStr, setOpeningCashStr] = useState('300000');
  const [closeShiftModal, setCloseShiftModal] = useState(false);
  const [actualCashStr, setActualCashStr] = useState('');
  const [closeNote, setCloseNote] = useState('');
  const [shiftBusy, setShiftBusy] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);

  useEffect(() => {
    setLoadingCat(true);
    const t = window.setTimeout(() => setLoadingCat(false), 100);
    return () => window.clearTimeout(t);
  }, [selectedCategory, selectedStoreId]);

  useEffect(() => {
    const q = inlineQuery.trim();
    if (q.length < 2) {
      setRemoteItems(null);
      return;
    }
    let cancelled = false;
    setSearchingRemote(true);
    const t = window.setTimeout(async () => {
      try {
        const res = await posApi.searchProducts(store.id, { q, limit: 30 });
        if (!cancelled) setRemoteItems(res.items || []);
      } catch {
        if (!cancelled) setRemoteItems(null);
      } finally {
        if (!cancelled) setSearchingRemote(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [inlineQuery, store.id]);

  const fastMovingProducts = useMemo(
    () =>
      [...catalogItems]
        .filter((p) => (p.stockQty !== null ? p.stockQty > 0 : p.inStock))
        .sort((a, b) => b.soldCount - a.soldCount)
        .slice(0, 4),
    [catalogItems]
  );

  const filteredProducts = useMemo(() => {
    if (remoteItems && inlineQuery.trim().length >= 2) {
      return remoteItems
        .filter((c) => c.is_active)
        .map((c): DisplayPosItem => {
          const matched = storeProductsMap.get(String(c.id));
          return {
            id: String(c.id),
            name: c.name,
            price: Number(c.price),
            stockQty: c.stock_qty,
            inStock: c.in_stock,
            step: c.quantity_step,
            min: c.min_quantity,
            unit: c.unit || matched?.unit || 'dona',
            sku: c.sku || matched?.sku || `#${c.id}`,
            barcode: c.barcode || matched?.barcode || '',
            categoryKey: matched?.categoryKey || 'other',
            categoryLabel: matched?.category || (c.category_id ? `Bo‘lim #${c.category_id}` : 'Umumiy'),
            imageUrl: resolveMediaUrl(c.image_url) || matched?.images[0] || null,
            soldCount: matched?.soldCount ?? 0,
            threshold: matched?.threshold ?? 5,
          };
        })
        .filter((p) => selectedCategory === 'all' || p.categoryKey === selectedCategory);
    }

    const q = inlineQuery.trim().toLowerCase();
    return catalogItems.filter((p) => {
      const catMatch = selectedCategory === 'all' || p.categoryKey === selectedCategory;
      const queryMatch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [catalogItems, remoteItems, inlineQuery, selectedCategory, storeProductsMap]);

  const storeReceipts = posTransactions.filter((t) => t.storeId === store.id);
  const shiftSalesTotal = isShiftOpen
    ? shiftNetTurnover(posCurrentShift)
    : posSalesSummary?.net_amount ??
      storeReceipts
        .filter((t) => t.status !== 'refunded')
        .reduce((acc, r) => acc + r.totalAmount, 0);

  const refundedCash = Number(posCurrentShift?.cash_refunds ?? 0);
  const refundedCard = Number(posCurrentShift?.card_refunds ?? 0);

  const shiftReceiptsCount = isShiftOpen
    ? posCurrentShift?.sales_count ?? 0
    : posSalesSummary?.total_sales_count ?? storeReceipts.length;

  const cartItemCount = roundQuantity(posCart.reduce((acc, item) => acc + item.qty, 0));
  const { total: cartTotal } = cartTotals(posCart, posDiscount);

  const handleAdd = (item: DisplayPosItem) => {
    if (!isShiftOpen) {
      showToast('Avval kassa smenasini oching', 'lock');
      setOpenShiftModal(true);
      return;
    }
    const ok = addPosCartItem(item.id, {
      name: item.name,
      price: item.price,
      sku: item.sku,
      unit: item.unit,
      step: item.step,
      min: item.min,
      stock: item.stockQty,
      inStock: item.inStock,
    });
    if (ok) {
      showToast(`${item.name} savatchaga qo‘shildi`, 'add_shopping_cart');
    }
  };

  const handleSearchKeyDown = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const code = inlineQuery.trim();
    if (!code) return;
    e.preventDefault();
    if (!isShiftOpen) {
      showToast('Avval kassa smenasini oching', 'lock');
      setOpenShiftModal(true);
      return;
    }
    try {
      const res = await posApi.lookupBarcode(store.id, code);
      const prod = res.item;
      const ok = addPosCartItem(String(prod.id), sellableFromDto(prod));
      if (ok) {
        showToast(`${prod.name} shtrix-kod bo‘yicha qo‘shildi`, 'barcode_scanner');
        setInlineQuery('');
        setRemoteItems(null);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        showToast('Bir nechta mahsulotda bir xil shtrix-kod — ro‘yxatdan tanlang', 'warning');
      } else if (err instanceof ApiClientError && err.status === 404) {
        showToast('Shtrix-kod topilmadi, nom bo‘yicha qidirilmoqda', 'search');
      } else {
        showToast(getReadableErrorMessage(err, 'Shtrix-kod qidiruvida xatolik'), 'error');
      }
    }
  };

  const handleOpenShiftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(openingCashStr.replace(/\D/g, '') || 0);
    setShiftBusy(true);
    const opened = await openPosShift(store.id, numeric, shiftCashierId);
    setShiftBusy(false);
    if (opened) {
      setShiftCashierId(null);
      setOpenShiftModal(false);
      setOpenedShifts((n) => n + 1);
      setBoard({ ...initialShiftBoardView(), shiftId: opened.id });
    }
  };

  // Another cashier may sell in this shift while its cash is being counted.
  useEffect(() => {
    if (!closeShiftModal || !store?.id) return;
    void refreshPosState(store.id);
    const timer = window.setInterval(() => void refreshPosState(store.id), 5000);
    return () => window.clearInterval(timer);
  }, [closeShiftModal, store?.id, refreshPosState]);

  const handleCloseShiftSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actualCashStr.trim()) {
      showToast('Kassadagi naqd pulni sanab kiriting', 'error');
      return;
    }
    const numeric = Number(actualCashStr.replace(/\D/g, ''));
    setShiftBusy(true);
    const report = await closePosShiftWithZReport({
      storeId: store.id,
      actualCash: numeric,
      expectedCash: posCurrentShift?.expected_cash ?? 0,
      note: closeNote.trim() || undefined,
    });
    setShiftBusy(false);
    if (report) {
      setCloseShiftModal(false);
      setCloseNote('');
    }
  };

  const handleSyncNow = async () => {
    setSyncBusy(true);
    await syncPosCatalog(store.id, true);
    await flushPosOutbox(store.id);
    setSyncBusy(false);
    showToast('POS katalog va navbat sinxronlandi', 'cloud_done');
  };

  return (
    <AppShell
      mode="stack"
      title="Kassa Asosiy (POS)"
      headerBadge={
        <button
          type="button"
          onClick={() => navigate('pos-shift')}
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            isShiftOpen
              ? 'bg-secondary-container text-on-secondary-container'
              : 'bg-error-container text-error'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${isShiftOpen ? 'bg-primary' : 'bg-error'}`} />
          <span>
            {isShiftOpen ? `Smena #${posCurrentShift?.id} ochiq` : 'Smena yopiq'}
          </span>
        </button>
      }
      rightAction={
        <button
          type="button"
          aria-label="Shtrix-kod skaneri"
          onClick={() => navigate('pos-scanner')}
          className="w-10 h-10 rounded-full bg-secondary-container/70 text-primary flex items-center justify-center hover:bg-secondary-container transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[21px]">barcode_scanner</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-28 lg:pb-10">
        <PosStepBar currentStep={2} shiftOpen={isShiftOpen} cartCount={cartItemCount} />

        <div role="tablist" aria-label="Kassa bo‘limlari" className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-surface-container dark:bg-slate-800">
          {(
            [
              ['sale', 'Sotuv', 'point_of_sale'],
              ['shifts', 'Smenalar va cheklar', 'history'],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={section === id}
              onClick={() => setSection(id)}
              className={`h-10 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                section === id
                  ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-sm'
                  : 'text-on-surface-variant dark:text-slate-300'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">{icon}</span>
              <span>{label}</span>
            </button>
          ))}
        </div>

        {section === 'shifts' ? (
          <ShiftBoard
            key={`${store.id}|${openedShifts}`}
            storeId={store.id}
            view={board}
            onView={setBoard}
            onOpenShift={() => {
              setShiftCashierId(null);
              setOpenShiftModal(true);
            }}
            onLeave={() => {
              returnTo = { storeId: store.id, view: board };
            }}
          />
        ) : (
          <>
            {/* Store Shift Banner + Quick Terminal Nav */}
            <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-secondary-container text-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[24px]">point_of_sale</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs text-outline dark:text-slate-400 truncate">
                      {store.name} ·{' '}
                      {isShiftOpen
                        ? `Smena #${posCurrentShift?.id} (${posCurrentShift?.cashier_name || ownerProfile.shortName || 'Kassir'})`
                        : 'Faol smena yo‘q'}
                    </div>
                    <div className="text-lg font-bold text-on-surface dark:text-white tabular-nums">
                      {formatSum(shiftSalesTotal)} so‘m{' '}
                      <span className="text-xs font-normal text-outline">
                        ({shiftReceiptsCount} ta chek)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate('pos-history')}
                    className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-[17px] text-primary">receipt_long</span>
                    <span>Tarix</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('pos-analytics')}
                    className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-[17px] text-primary">analytics</span>
                    <span>Tahlil</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('pos-shift')}
                    className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-[17px] text-primary">
                      assignment_turned_in
                    </span>
                    <span>Smena / Z</span>
                  </button>
                  {isShiftOpen ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActualCashStr('');
                        setCloseShiftModal(true);
                      }}
                      className="h-9 px-3.5 rounded-xl bg-error-container text-error text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Smenani yopish
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setOpenShiftModal(true)}
                      className="h-9 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Smenani ochish
                    </button>
                  )}
                </div>
              </div>

              {isShiftOpen && posCurrentShift && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2.5 border-t border-surface-container/60 dark:border-slate-800 text-xs">
                  <div className="px-3 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800/80">
                    <span className="text-[10px] text-outline block">Boshlang‘ich naqd</span>
                    <strong className="tabular-nums">{formatSum(posCurrentShift.opening_cash)} so‘m</strong>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800/80">
                    <span className="text-[10px] text-outline block">Naqd tushum</span>
                    <strong className="text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatSum(posCurrentShift.cash_revenue)} so‘m
                    </strong>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800/80">
                    <span className="text-[10px] text-outline block">Karta tushum</span>
                    <strong className="text-sky-700 dark:text-sky-400 tabular-nums">
                      {formatSum(posCurrentShift.card_revenue)} so‘m
                    </strong>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800/80">
                    <span className="text-[10px] text-outline block">Qaytarilgan</span>
                    <strong className={`tabular-nums ${refundedCash + refundedCard > 0 ? 'text-error' : ''}`}>
                      {refundedCash + refundedCard > 0 && '-'}
                      {formatSum(refundedCash + refundedCard)} so‘m
                    </strong>
                    {refundedCard > 0 && (
                      <span className="text-[11px] text-outline block tabular-nums">
                        naqd {formatSum(refundedCash)} · karta {formatSum(refundedCard)}
                      </span>
                    )}
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-secondary-container/50 col-span-2 sm:col-span-1">
                    <span className="text-[10px] text-on-secondary-container block">Kutilayotgan naqd</span>
                    <strong className="text-primary tabular-nums">
                      {formatSum(posCurrentShift.expected_cash)} so‘m
                    </strong>
                  </div>
                </div>
              )}

              {posOutbox.some((entry) => entry.last_error) && (
                <div role="alert" className="p-3 rounded-xl bg-error-container/50 space-y-2 text-xs">
                  <div className="font-bold text-error">Server qabul qilmagan cheklar</div>
                  {posOutbox
                    .filter((entry) => entry.last_error)
                    .map((entry) => (
                      <div key={entry.offline_id} className="flex items-center justify-between gap-2">
                        <span className="min-w-0">
                          <b className="tabular-nums">{formatSum(entry.payload.total_amount)} so‘m</b> ·{' '}
                          {formatDateTime(entry.created_at)} · {entry.last_error}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                'Bu savdo hisobga olinmagan. Navbatdan olib tashlansa, uni qo‘lda qayta kiritish kerak bo‘ladi. Olib tashlansinmi?'
                              )
                            ) {
                              discardPosOutboxEntry(entry.offline_id);
                            }
                          }}
                          className="h-8 px-2.5 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-error font-bold shrink-0 cursor-pointer"
                        >
                          Olib tashlash
                        </button>
                      </div>
                    ))}
                </div>
              )}

              {/* Catalog Sync & Outbox Status */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-surface-container/50 dark:border-slate-800 text-[11px] text-outline">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px] text-primary">sync</span>
                    <span>Katalog: {catalogItems.length} ta tovar</span>
                  </span>
                  {apiSync.lastSyncedAt && <span>· Oxirgi: {apiSync.lastSyncedAt}</span>}
                </div>
                <div className="flex items-center gap-2">
                  {posOutbox.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void flushPosOutbox(store.id)}
                      className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300 font-bold cursor-pointer"
                    >
                      Navbatda: {posOutbox.length} chek (Yuborish)
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={syncBusy || apiSync.status === 'syncing'}
                    onClick={handleSyncNow}
                    className="px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-slate-800 font-bold text-primary hover:bg-surface-container cursor-pointer disabled:opacity-50"
                  >
                    {syncBusy || apiSync.status === 'syncing' ? 'Yangilanmoqda...' : 'Katalogni yangilash'}
                  </button>
                </div>
              </div>
            </section>

            {!isShiftOpen && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200 font-semibold">
                  <span className="material-symbols-outlined text-[20px]">lock</span>
                  <span>Smena yopiq. 1-qadam sifatida boshlang‘ich naqd pulni kiritib smena oching.</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenShiftModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  Smenani ochish
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Main POS Catalog Column */}
              <div className="lg:col-span-8 space-y-5">
                {/* Search & Scanner Quick Strip */}
                <div className="flex items-center gap-2.5">
                  <div className="relative flex-1">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
                      search
                    </span>
                    <input
                      type="text"
                      value={inlineQuery}
                      onChange={(e) => setInlineQuery(e.target.value)}
                      onKeyDown={handleSearchKeyDown}
                      placeholder="Nomi, SKU yoki shtrix-kod + Enter..."
                      className="w-full h-11 pl-10 pr-24 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                    <button
                      type="button"
                      onClick={() => navigate('pos-search')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-slate-800 text-[11px] font-bold text-primary hover:bg-surface-container cursor-pointer whitespace-nowrap"
                    >
                      Tez qidiruv
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('pos-scanner')}
                    className="h-11 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-primary font-bold text-xs flex items-center gap-1.5 hover:border-primary/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span className="material-symbols-outlined text-[20px]">barcode_scanner</span>
                    <span className="hidden sm:inline">Skaner</span>
                  </button>
                </div>

                {/* Fast Moving 2x2 Grid */}
                {!inlineQuery && selectedCategory === 'all' && fastMovingProducts.length > 0 && (
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between px-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[18px] text-amber-500 material-symbols-filled">
                          bolt
                        </span>
                        <h2 className="text-sm font-bold text-on-surface dark:text-white">
                          Tez-tez sotiladiganlar
                        </h2>
                      </div>
                      <span className="text-[11px] font-medium text-outline">
                        1 bosish bilan savatga
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {fastMovingProducts.map((prod) => {
                        const inCart = posCart.find((c) => c.productId === prod.id);
                        const isOut = prod.stockQty !== null ? prod.stockQty <= 0 : !prod.inStock;
                        return (
                          <button
                            key={prod.id}
                            type="button"
                            disabled={!isShiftOpen || isOut}
                            onClick={() => handleAdd(prod)}
                            className={`text-left p-3 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border transition-all cursor-pointer disabled:opacity-45 active:scale-[0.98] ${
                              inCart
                                ? 'border-primary ring-2 ring-primary/15'
                                : 'border-surface-container/70 dark:border-slate-800 hover:border-primary/30'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-container-low dark:bg-slate-800 text-outline truncate">
                                {prod.categoryLabel}
                              </span>
                              {inCart && (
                                <span className="px-1.5 py-0.5 rounded-full bg-primary text-on-primary text-[10px] font-bold tabular-nums">
                                  {inCart.qty}×
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-bold text-on-surface dark:text-white line-clamp-1">
                              {prod.name}
                            </div>
                            <div className="text-xs font-extrabold text-primary dark:text-emerald-400 tabular-nums mt-1">
                              {formatSum(prod.price)} so‘m
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Category Filter Chips */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {categories.map((cat) => {
                    const active = selectedCategory === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setSelectedCategory(cat.key)}
                        className={`h-9 px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-primary text-on-primary shadow-xs'
                            : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800 hover:bg-surface-container-low'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>

                {/* Product Catalog Grid */}
                {loadingCat || searchingRemote ? (
                  <CardGridSkeleton count={6} />
                ) : filteredProducts.length === 0 ? (
                  <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center border border-dashed border-surface-container-highest dark:border-slate-700 space-y-2">
                    <span className="material-symbols-outlined text-[36px] text-outline">
                      search_off
                    </span>
                    <p className="text-sm font-semibold text-on-surface dark:text-white">
                      Mos mahsulot topilmadi
                    </p>
                    <p className="text-xs text-outline">
                      Qidiruv so‘zini o‘zgartiring yoki katalogni yangilang
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {filteredProducts.map((prod) => {
                      const inCart = posCart.find((c) => c.productId === prod.id);
                      const isOut = prod.stockQty !== null ? prod.stockQty <= 0 : !prod.inStock;
                      const isLow =
                        prod.stockQty !== null && prod.stockQty > 0 && prod.stockQty <= prod.threshold;

                      return (
                        <div
                          key={prod.id}
                          className={`flex flex-col justify-between p-2.5 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border transition-all ${
                            inCart
                              ? 'border-primary ring-2 ring-primary/15'
                              : 'border-surface-container/70 dark:border-slate-800 hover:shadow-sm'
                          } ${isOut ? 'opacity-60' : ''}`}
                        >
                          <button
                            type="button"
                            disabled={!isShiftOpen || isOut}
                            onClick={() => handleAdd(prod)}
                            className="text-left cursor-pointer disabled:cursor-not-allowed"
                          >
                            <div className="relative h-24 rounded-xl overflow-hidden bg-surface-container-low dark:bg-slate-800 mb-2">
                              <SafeImage
                                src={prod.imageUrl}
                                alt={prod.name}
                                className="w-full h-full object-cover"
                                fallbackIcon="inventory_2"
                              />
                              {inCart && (
                                <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-primary text-on-primary text-[11px] font-bold tabular-nums shadow-sm">
                                  {inCart.qty}×
                                </span>
                              )}
                              <span
                                className={`absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-sm tabular-nums ${
                                  isOut
                                    ? 'bg-error text-on-error'
                                    : isLow
                                    ? 'bg-amber-500/90 text-white'
                                    : 'bg-slate-900/65 text-white'
                                }`}
                              >
                                {isOut
                                  ? 'Tugagan'
                                  : prod.stockQty !== null
                                  ? `${prod.stockQty} ${unitLabel(prod.unit)}`
                                  : 'Mavjud'}
                              </span>
                            </div>

                            <h4 className="text-xs font-bold text-on-surface dark:text-white line-clamp-2 min-h-[32px]">
                              {prod.name}
                            </h4>
                          </button>

                          <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-surface-container/60 dark:border-slate-800">
                            <span className="text-xs font-extrabold text-primary dark:text-emerald-400 tabular-nums">
                              {formatSum(prod.price)} so‘m
                            </span>
                            {inCart ? (
                              <PosQtyControl productId={prod.id} name={prod.name} compact />
                            ) : (
                              <button
                                type="button"
                                disabled={!isShiftOpen || isOut}
                                onClick={() => handleAdd(prod)}
                                className="w-7 h-7 rounded-lg bg-secondary-container text-primary flex items-center justify-center hover:bg-primary hover:text-on-primary disabled:opacity-40 transition-colors cursor-pointer"
                                aria-label="Savatchaga qo‘shish"
                              >
                                <span className="material-symbols-outlined text-[18px]">add</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Desktop Side-Cart Preview */}
              <aside className="hidden lg:flex lg:col-span-4 flex-col bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4 sticky top-20">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-on-surface dark:text-white">
                      Joriy savatcha
                    </h3>
                    <p className="text-xs text-outline">{cartItemCount} ta mahsulot tanlandi</p>
                  </div>
                  {posCart.length > 0 && (
                    <button
                      type="button"
                      onClick={clearPosCart}
                      className="text-xs font-semibold text-error hover:underline cursor-pointer"
                    >
                      Tozalash
                    </button>
                  )}
                </div>

                {posCart.length === 0 ? (
                  <div className="py-10 text-center space-y-2 border border-dashed border-surface-container-highest dark:border-slate-700 rounded-xl">
                    <span className="material-symbols-outlined text-[32px] text-outline">
                      shopping_basket
                    </span>
                    <p className="text-xs text-outline px-4">
                      Savdo boshlash uchun mahsulot kartasini bosing yoki skanerni oching
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-surface-container dark:divide-slate-800 max-h-72 overflow-y-auto pr-1">
                    {posCart.map((item) => (
                      <div key={item.productId} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-outline tabular-nums">
                            {formatSum(item.unitPrice)} × {item.qty} ={' '}
                            <span className="font-semibold text-on-surface dark:text-slate-200">
                              {formatSum(lineAmount(item.unitPrice, item.qty))} so‘m
                            </span>
                          </div>
                        </div>
                        <PosQtyControl productId={item.productId} name={item.name} compact />
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-3 border-t border-surface-container dark:border-slate-800 space-y-3">
                  {posDiscount > 0 && (
                    <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
                      <span>Chegirma</span>
                      <span className="font-bold tabular-nums">-{formatSum(posDiscount)} so‘m</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-outline">Jami summa</span>
                    <span className="text-xl font-extrabold text-primary dark:text-emerald-400 tabular-nums">
                      {formatSum(cartTotal)} so‘m
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={posCart.length === 0}
                      onClick={() => navigate('pos-cart')}
                      className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold text-on-surface dark:text-white disabled:opacity-40 hover:bg-surface-container-high cursor-pointer"
                    >
                      Savatcha ({cartItemCount})
                    </button>
                    <button
                      type="button"
                      disabled={!isShiftOpen || posCart.length === 0}
                      onClick={() => navigate('pos-checkout')}
                      className="h-11 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <span>To‘lov</span>
                      <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
                    </button>
                  </div>
                </div>
              </aside>
            </div>
          </>
        )}
      </div>

      {/* Mobile / Tablet Sticky Bottom Cart Bar */}
      {section === 'sale' && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
          <div className="max-w-lg mx-auto flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-outline">
                Savatcha · {cartItemCount} ta mahsulot
              </div>
              <div className="text-base font-extrabold text-on-surface dark:text-white tabular-nums">
                {formatSum(cartTotal)} so‘m
              </div>
            </div>
            <button
              type="button"
              disabled={posCart.length === 0}
              onClick={() => navigate('pos-cart')}
              className="h-11 px-4 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]">shopping_bag</span>
              <span>Savatcha</span>
            </button>
          </div>
        </div>
      )}

      {/* Open Shift Modal */}
      {openShiftModal && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleOpenShiftSubmit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Kassa smenasini ochish</h3>
              <button
                type="button"
                onClick={() => setOpenShiftModal(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1.5">
                Boshlang‘ich naqd pul (Razmen, so‘m)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={openingCashStr}
                onChange={(e) => setOpeningCashStr(e.target.value.replace(/\D/g, ''))}
                placeholder="300000"
                className="w-full h-12 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-lg font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <div className="flex flex-wrap gap-2 mt-2">
                {[0, 100000, 300000, 500000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setOpeningCashStr(String(v))}
                    className="px-3 py-1.5 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold tabular-nums cursor-pointer"
                  >
                    {formatSum(v)} so‘m
                  </button>
                ))}
              </div>
            </div>
            <ShiftCashierSelect storeId={store.id} value={shiftCashierId} onChange={setShiftCashierId} />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setOpenShiftModal(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={shiftBusy}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {shiftBusy ? 'Ochilmoqda...' : 'Smenani ochish'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Close Shift Modal */}
      {closeShiftModal && posCurrentShift && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCloseShiftSubmit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">
                Smena #{posCurrentShift.id} ni yopish
              </h3>
              <button
                type="button"
                onClick={() => setCloseShiftModal(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs flex justify-between">
              <span className="text-outline">Kutilayotgan naqd qoldiq:</span>
              <strong className="tabular-nums text-primary">
                {formatSum(posCurrentShift.expected_cash)} so‘m
              </strong>
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">
                Kassadagi haqiqiy naqd pul (so‘m) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={actualCashStr}
                onChange={(e) => setActualCashStr(e.target.value.replace(/\D/g, ''))}
                className="w-full h-12 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-lg font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-xs font-bold block mb-1">Yopish izohi (ixtiyoriy)</label>
              <input
                type="text"
                value={closeNote}
                onChange={(e) => setCloseNote(e.target.value)}
                placeholder="Masalan: Kassa muvozanati tekshirildi"
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setCloseShiftModal(false);
                  navigate('pos-shift');
                }}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                To‘liq Z-hisobot
              </button>
              <button
                type="submit"
                disabled={shiftBusy}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {shiftBusy ? 'Yopilmoqda...' : 'Smenani yopish'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
