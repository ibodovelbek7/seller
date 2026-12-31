import { useLatestRequest } from '../hooks/useLatestRequest';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { InvoiceDetailModal } from '../components/warehouse/InvoiceDetailModal';
import { UnlinkedProductsPanel } from '../components/warehouse/UnlinkedProductsPanel';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { warehouseApi, WarehouseInvoiceDto, WarehouseOverviewDto } from '../services/warehouseApi';
import { WarehouseIntake, WarehouseItem } from '../types';
import { formatPaymentMethodLabel, getInvoiceStatusMeta } from '../utils/warehouseHelpers';

type WarehouseTab = 'invoices' | 'all' | 'low' | 'no-product' | 'unlinked';
type InvoiceStatusFilter = 'all' | 'paid' | 'partially_paid' | 'unpaid';

function mapOverviewInvoiceToIntake(dto: WarehouseInvoiceDto, storeId: string): WarehouseIntake {
  const paid = Number(dto.paid_amount ?? 0);
  const debt = Number(dto.remaining_debt ?? 0);
  const status =
    dto.payment_status || (debt <= 0 ? 'paid' : paid > 0 ? 'partially_paid' : 'unpaid');
  return {
    id: String(dto.id),
    storeId,
    invoiceNumber: dto.invoice_number,
    supplierId: dto.supplier ? String(dto.supplier.id) : '',
    supplierName: dto.supplier?.name || 'Ta’minotchi',
    supplierPhone: dto.supplier?.phone ?? null,
    warehouseItemId: '',
    itemName: `${dto.items_count} ta pozitsiya`,
    unit: 'Dona',
    quantity: dto.items_count,
    unitPrice: 0,
    totalAmount: Number(dto.total_amount ?? 0),
    paidAmount: paid,
    debtAmount: debt,
    paymentStatus: status,
    paymentMethod: dto.payment_method ?? null,
    receivedBy: dto.received_by ?? null,
    note: dto.note ?? null,
    reconciliationRequired: Boolean(dto.reconciliation_required),
    recordedInvoicePaidAmount: dto.recorded_invoice_paid_amount,
    receivedAtIso: dto.received_at,
    dateLabel: formatDateShort(dto.received_at),
    createdAt: new Date(dto.received_at).getTime() || Date.now(),
  };
}

export const WarehouseScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    selectStore,
    suppliers,
    warehouseItems,
    warehouseIntakes,
    warehouseSummary,
    warehouseLoading,
    warehouseError,
    refreshWarehouse,
    deleteWarehouseItem,
    navigate,
    showToast,
  } = useApp();

  const currentStore = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<WarehouseTab>('invoices');
  const [statusFilter, setStatusFilter] = useState<InvoiceStatusFilter>('all');
  const [supplierFilter, setSupplierFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [invoicePage, setInvoicePage] = useState(1);

  const [filteredOverview, setFilteredOverview] = useState<WarehouseOverviewDto | null>(null);
  const [invoicesLoading, setInvoicesLoading] = useState(false);
  const [invoicesError, setInvoicesError] = useState<string | null>(null);

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WarehouseItem | null>(null);
  const [unlinkedTotal, setUnlinkedTotal] = useState(0);

  const countRequests = useLatestRequest();
  const loadUnlinkedCount = useCallback(async () => {
    if (!currentStore) {
      setUnlinkedTotal(0);
      countRequests.cancel();
      return;
    }
    const { isLatest } = countRequests.start();
    try {
      const res = await warehouseApi.getProductsWithoutIngredients(currentStore.id, {
        page: 1,
        limit: 1,
      });
      if (!isLatest()) return;
      setUnlinkedTotal(Number(res?.pagination?.total_items ?? res?.items?.length ?? 0));
    } catch {
      if (!isLatest()) return;
      // Keep previous count if background count check fails
    }
  }, [currentStore]);

  useEffect(() => {
    void loadUnlinkedCount();
  }, [loadUnlinkedCount]);

  const storeSuppliers = useMemo(
    () => (currentStore ? suppliers.filter((s) => s.storeId === currentStore.id) : []),
    [suppliers, currentStore]
  );

  const storeItems = useMemo(
    () => (currentStore ? warehouseItems.filter((item) => item.storeId === currentStore.id) : []),
    [warehouseItems, currentStore]
  );

  const lowStockItems = useMemo(
    () => storeItems.filter((item) => item.quantity <= item.minQuantity),
    [storeItems]
  );

  const itemsWithoutProduct = useMemo(
    () => storeItems.filter((item) => !item.linkedProductIds?.length),
    [storeItems]
  );

  const hasCustomInvoiceFilters =
    activeTab === 'invoices' &&
    (search.trim() !== '' ||
      statusFilter !== 'all' ||
      supplierFilter !== 'all' ||
      fromDate !== '' ||
      toDate !== '' ||
      invoicePage > 1);

  const invoiceRequests = useLatestRequest();
  const loadFilteredInvoices = useCallback(async () => {
    if (!currentStore || !hasCustomInvoiceFilters) {
      setFilteredOverview(null);
      setInvoicesError(null);
      invoiceRequests.cancel();
      return;
    }
    const { isLatest } = invoiceRequests.start();
    setInvoicesLoading(true);
    setInvoicesError(null);
    try {
      const res = await warehouseApi.getOverview(currentStore.id, {
        search: search.trim() || undefined,
        supplier_id: supplierFilter === 'all' ? 'all' : Number(supplierFilter),
        payment_status: statusFilter,
        from: fromDate || undefined,
        to: toDate || undefined,
        page: invoicePage,
        limit: 20,
      });
      if (!isLatest()) return;
      setFilteredOverview(res);
    } catch (err) {
      if (!isLatest()) return;
      setInvoicesError(getReadableErrorMessage(err, 'Nakladnoylar ro‘yxatini yuklab bo‘lmadi'));
    } finally {
      if (isLatest()) setInvoicesLoading(false);
    }
  }, [currentStore, hasCustomInvoiceFilters, search, supplierFilter, statusFilter, fromDate, toDate, invoicePage]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadFilteredInvoices();
    }, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadFilteredInvoices, search]);

  const storeIntakes = useMemo(() => {
    if (!currentStore) return [];
    if (hasCustomInvoiceFilters && filteredOverview) {
      return (filteredOverview.invoices || []).map((inv) =>
        mapOverviewInvoiceToIntake(inv, currentStore.id)
      );
    }
    return warehouseIntakes
      .filter((int) => int.storeId === currentStore.id)
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [currentStore, hasCustomInvoiceFilters, filteredOverview, warehouseIntakes]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return storeItems
      .filter((item) => {
        if (activeTab === 'low' && item.quantity > item.minQuantity) return false;
        if (activeTab === 'no-product' && item.linkedProductIds?.length) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.sku || '').toLowerCase().includes(q) ||
          (item.barcode || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [storeItems, activeTab, search]);

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    void deleteWarehouseItem(deleteTarget.id);
    setDeleteTarget(null);
  };

  if (!currentStore) {
    return (
      <AppShell mode="stack" title="Ombor va Nakladnoylar">
        <EmptyStateCard
          icon="inventory_2"
          title="Do‘kon topilmadi"
          description="Ombor va nakladnoylarni ko‘rish uchun avval do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  const activeSummary = hasCustomInvoiceFilters && filteredOverview?.summary
    ? {
        totalStockValue: Number(filteredOverview.summary.total_stock_value ?? 0),
        totalInvoicesAmount: Number(filteredOverview.summary.total_invoices_amount ?? 0),
        totalPaidToSuppliers: filteredOverview.summary.total_paid_to_suppliers ?? null,
        totalSupplierDebt: Number(filteredOverview.summary.total_supplier_debt ?? 0),
        lowStockItemsCount: Number(filteredOverview.summary.low_stock_items_count ?? 0),
        reconciliationRequired: Boolean(filteredOverview.summary.reconciliation_required),
        currency: filteredOverview.summary.currency || 'UZS',
      }
    : warehouseSummary;

  const pagination = filteredOverview?.pagination;

  return (
    <AppShell
      mode="stack"
      title="Ombor va Nakladnoylar"
      subtitle={currentStore.name}
      rightAction={
        <button
          type="button"
          onClick={() => navigate('suppliers', { storeId: currentStore.id })}
          className="flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold hover:bg-secondary-container/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]">local_shipping</span>
          <span>Ta&apos;minotchilar</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-12 max-w-5xl mx-auto">
        {/* Top Toolbar: Store Switcher & Primary Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 px-3.5 h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/40 dark:border-slate-800 min-w-0">
            <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
              store
            </span>
            <select
              aria-label="Filialni tanlang"
              value={currentStore.id}
              onChange={(e) => {
                setInvoicePage(1);
                selectStore(e.target.value);
              }}
              className="bg-transparent text-sm font-bold text-on-surface dark:text-white focus:outline-none cursor-pointer truncate pr-2"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id} className="text-slate-900">
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                navigate('warehouse-intake', { storeId: currentStore.id, warehouseItemId: null })
              }
              className="h-11 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[19px]">receipt_long</span>
              <span>Yangi nakladnoy</span>
            </button>
            <button
              type="button"
              onClick={() =>
                navigate('warehouse-product', { storeId: currentStore.id, warehouseItemId: null })
              }
              className="h-11 px-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white border border-outline-variant/60 dark:border-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-surface-container-low dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[19px] text-primary">add_box</span>
              <span>Yangi tovar</span>
            </button>
          </div>
        </div>

        {(warehouseError || invoicesError) && (
          <ErrorRetryBanner
            message={invoicesError || warehouseError || 'Xatolik yuz berdi'}
            onRetry={() => {
              void refreshWarehouse(currentStore.id);
              if (hasCustomInvoiceFilters) void loadFilteredInvoices();
            }}
          />
        )}

        {activeSummary?.reconciliationRequired && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900 flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <span className="material-symbols-outlined text-[19px] text-amber-600 dark:text-amber-400 shrink-0">
              warning
            </span>
            <span>
              Ayrim nakladnoylar bo‘yicha to‘lovlar va umumiy qarz summasi o‘rtasida tafovut bor —
              tafsilotlarni nakladnoy ichidan tekshiring.
            </span>
          </div>
        )}

        {/* 4-Card KPI Summary Strip */}
        {warehouseLoading && !activeSummary ? (
          <KpiRowSkeleton count={4} />
        ) : (
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800">
              <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                Ombor qiymati
              </div>
              <div className="mt-2 text-lg sm:text-xl font-bold text-on-surface dark:text-white tabular-nums truncate">
                {formatSum(activeSummary?.totalStockValue ?? 0)} so‘m
              </div>
              <div className="mt-1 text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                {storeItems.length} xil ombor elementi
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800">
              <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                Jami nakladnoylar
              </div>
              <div className="mt-2 text-lg sm:text-xl font-bold text-on-surface dark:text-white tabular-nums truncate">
                {formatSum(activeSummary?.totalInvoicesAmount ?? 0)}{' '}
                so‘m
              </div>
              <div className="mt-1 text-xs text-emerald-700 dark:text-emerald-400 tabular-nums">
                To‘langan:{' '}
                {activeSummary?.totalPaidToSuppliers !== null &&
                activeSummary?.totalPaidToSuppliers !== undefined
                  ? formatSum(activeSummary.totalPaidToSuppliers)
                  : formatSum(
                      storeIntakes.reduce((sum, i) => sum + i.paidAmount, 0)
                    )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveTab('invoices');
                setStatusFilter('unpaid');
                setInvoicePage(1);
              }}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800 hover:border-error/40 transition-colors cursor-pointer"
            >
              <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                Ta’minotchilarga qarz
              </div>
              <div
                className={`mt-2 text-lg sm:text-xl font-bold tabular-nums truncate ${
                  (activeSummary?.totalSupplierDebt ?? 0) > 0
                    ? 'text-error'
                    : 'text-on-surface dark:text-white'
                }`}
              >
                {formatSum(activeSummary?.totalSupplierDebt ?? 0)}{' '}
                so‘m
              </div>
              <div className="mt-1 text-xs text-on-surface-variant dark:text-slate-400">
                To‘lanmagan nakladnoylar
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('low')}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800 hover:border-amber-400/60 transition-colors cursor-pointer"
            >
              <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                Kam qolgan tovarlar
              </div>
              <div
                className={`mt-2 text-lg sm:text-xl font-bold tabular-nums ${
                  (activeSummary?.lowStockItemsCount ?? lowStockItems.length) > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-on-surface dark:text-white'
                }`}
              >
                {activeSummary?.lowStockItemsCount ?? lowStockItems.length} ta
              </div>
              <div className="mt-1 text-xs text-on-surface-variant dark:text-slate-400">
                Minimal chegaradan past
              </div>
            </button>
          </section>
        )}

        {unlinkedTotal > 0 && activeTab !== 'unlinked' && (
          <section className="p-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/50 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 text-xs">
              <span className="material-symbols-outlined text-[20px] text-primary shrink-0">
                link_off
              </span>
              <div>
                <div className="font-bold text-on-surface dark:text-white tabular-nums">
                  Bog‘lanmagan mahsulotlar ({unlinkedTotal})
                </div>
                <div className="text-on-surface-variant dark:text-slate-400">
                  Katalogdagi ushbu mahsulotlarda ombor elementi bog‘lanishi yo‘q — ommaviy yaratib bog‘lash mumkin.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('unlinked')}
              className="h-9 px-3.5 rounded-lg bg-primary text-on-primary text-xs font-bold hover:bg-primary-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Bog‘lanmaganlarni ochish
            </button>
          </section>
        )}

        {/* Segmented Tabs + Search Row */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/30 dark:border-slate-700 self-start overflow-x-auto max-w-full">
            {(
              [
                { id: 'invoices', label: `Nakladnoylar (${pagination?.total_items ?? storeIntakes.length})` },
                { id: 'all', label: `Ombor elementlari (${storeItems.length})` },
                { id: 'low', label: `Kam qolgan (${lowStockItems.length})` },
                { id: 'no-product', label: `Mahsuloti yo‘q (${itemsWithoutProduct.length})` },
                { id: 'unlinked', label: `Omborsiz mahsulotlar (${unlinkedTotal})` },
              ] as { id: WarehouseTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                      : 'text-on-surface-variant dark:text-slate-300 hover:text-on-surface dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center h-11 w-full md:max-w-sm rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/50 dark:border-slate-700 focus-within:border-primary px-3">
            <span className="material-symbols-outlined text-[19px] text-on-surface-variant dark:text-slate-400 mr-2">
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setInvoicePage(1);
              }}
              placeholder={
                activeTab === 'invoices'
                  ? 'Nakladnoy raqami yoki ta’minotchi...'
                  : activeTab === 'unlinked'
                  ? 'Mahsulot nomi yoki shtrix-kod...'
                  : 'Ombor elementi nomi yoki shtrix-kod...'
              }
              className="w-full bg-transparent border-0 p-0 text-on-surface dark:text-white placeholder:text-on-surface-variant/70 text-sm focus:outline-none"
            />
            {activeTab !== 'invoices' && activeTab !== 'unlinked' && (
              <button
                type="button"
                aria-label="QR kod skanerlash"
                onClick={() => setScannerOpen(true)}
                className="w-9 h-9 -mr-1 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-primary cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">qr_code_scanner</span>
              </button>
            )}
          </div>
        </section>

        {/* Invoices Filters Bar */}
        {activeTab === 'invoices' && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 p-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/40 dark:border-slate-800">
            <div>
              <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
                To‘lov holati
              </label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as InvoiceStatusFilter);
                  setInvoicePage(1);
                }}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white border border-outline-variant/40 dark:border-slate-700 focus:outline-none focus:border-primary"
              >
                <option value="all">Barcha holatlar</option>
                <option value="paid">To‘langan</option>
                <option value="partially_paid">Qisman to‘langan</option>
                <option value="unpaid">To‘lanmagan</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
                Ta’minotchi
              </label>
              <select
                value={supplierFilter}
                onChange={(e) => {
                  setSupplierFilter(e.target.value);
                  setInvoicePage(1);
                }}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white border border-outline-variant/40 dark:border-slate-700 focus:outline-none focus:border-primary"
              >
                <option value="all">Barcha ta’minotchilar</option>
                {storeSuppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
                Dan (sana)
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setInvoicePage(1);
                }}
                className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white border border-outline-variant/40 dark:border-slate-700 focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
                Gacha (sana)
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value);
                    setInvoicePage(1);
                  }}
                  className="flex-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white border border-outline-variant/40 dark:border-slate-700 focus:outline-none focus:border-primary"
                />
                {hasCustomInvoiceFilters && (
                  <button
                    type="button"
                    title="Filtrlarni tozalash"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('all');
                      setSupplierFilter('all');
                      setFromDate('');
                      setToDate('');
                      setInvoicePage(1);
                    }}
                    className="h-10 px-2.5 rounded-lg bg-surface-container dark:bg-slate-800 text-xs font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer shrink-0"
                  >
                    Tozalash
                  </button>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Content List */}
        {activeTab === 'invoices' ? (
          <section className="space-y-3">
            {(warehouseLoading || invoicesLoading) && storeIntakes.length === 0 ? (
              <ListRowSkeleton rows={4} />
            ) : storeIntakes.length === 0 ? (
              <EmptyStateCard
                icon="receipt_long"
                title="Nakladnoylar topilmadi"
                description="Omborga mahsulot qabul qilish uchun birinchi nakladnoyni yarating."
                actionLabel="Yangi nakladnoy yaratish"
                onAction={() =>
                  navigate('warehouse-intake', { storeId: currentStore.id, warehouseItemId: null })
                }
              />
            ) : (
              <>
                <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl border border-outline-variant/40 dark:border-slate-800 divide-y divide-outline-variant/30 dark:divide-slate-800 overflow-hidden">
                  {storeIntakes.map((intake) => {
                    const statusMeta = getInvoiceStatusMeta(
                      intake.paymentStatus,
                      intake.debtAmount
                    );
                    const numericId = Number(intake.id);
                    return (
                      <article
                        key={intake.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-surface-container-low/40 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            if (Number.isFinite(numericId) && numericId > 0) {
                              setSelectedInvoiceId(numericId);
                            }
                          }}
                          onKeyDown={(e) => {
                            if ((e.key === 'Enter' || e.key === ' ') && Number.isFinite(numericId) && numericId > 0) {
                              e.preventDefault();
                              setSelectedInvoiceId(numericId);
                            }
                          }}
                          className="min-w-0 flex-1 cursor-pointer focus:outline-none"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm sm:text-base font-bold text-on-surface dark:text-white truncate">
                              {intake.invoiceNumber}
                            </h3>
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                statusMeta.key === 'paid'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : statusMeta.key === 'partially_paid'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-error'
                              }`}
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                {statusMeta.icon}
                              </span>
                              <span>{statusMeta.label}</span>
                            </span>
                            {intake.reconciliationRequired && (
                              <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                                · Solishtirish zarur
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-on-surface-variant dark:text-slate-400">
                            <span className="font-medium text-on-surface dark:text-slate-200">
                              {intake.supplierName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{intake.quantity} ta pozitsiya</span>
                            <span aria-hidden="true">·</span>
                            <span>{intake.dateLabel}</span>
                            {intake.paymentMethod && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{formatPaymentMethodLabel(intake.paymentMethod)}</span>
                              </>
                            )}
                            {intake.receivedBy && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Qabul: {intake.receivedBy}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                          <div className="text-left sm:text-right tabular-nums">
                            <div className="text-sm font-bold text-on-surface dark:text-white">
                              {formatSum(intake.totalAmount)} so‘m
                            </div>
                            <div className="text-xs text-on-surface-variant dark:text-slate-400">
                              To‘landi: {formatSum(intake.paidAmount)}
                              {intake.debtAmount > 0 && (
                                <span className="text-error font-semibold">
                                  {' '}
                                  · Qarz: {formatSum(intake.debtAmount)}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {intake.debtAmount > 0 && Number.isFinite(numericId) && numericId > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedInvoiceId(numericId)}
                                className="h-9 px-3 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors cursor-pointer whitespace-nowrap"
                              >
                                To‘lash
                              </button>
                            )}
                            {Number.isFinite(numericId) && numericId > 0 && (
                              <button
                                type="button"
                                onClick={() => setSelectedInvoiceId(numericId)}
                                className="h-9 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap"
                              >
                                Batafsil
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {pagination && pagination.total_pages > 1 && (
                  <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                    <span className="text-on-surface-variant dark:text-slate-400 tabular-nums">
                      Sahifa {pagination.current_page} / {pagination.total_pages} (Jami:{' '}
                      {pagination.total_items})
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={pagination.current_page <= 1}
                        onClick={() => setInvoicePage((p) => Math.max(1, p - 1))}
                        className="h-9 px-3 rounded-lg border border-outline-variant/60 dark:border-slate-700 font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Oldingi
                      </button>
                      <button
                        type="button"
                        disabled={!pagination.has_next}
                        onClick={() => setInvoicePage((p) => p + 1)}
                        className="h-9 px-3 rounded-lg border border-outline-variant/60 dark:border-slate-700 font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Keyingi
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        ) : activeTab === 'unlinked' ? (
          <UnlinkedProductsPanel
            storeId={currentStore.id}
            search={search}
            onSummaryCountChange={setUnlinkedTotal}
            onAutoLinkSuccess={() => {
              void refreshWarehouse(currentStore.id);
            }}
            showToast={showToast}
          />
        ) : (
          <section className="space-y-3">
            {warehouseLoading && filteredItems.length === 0 ? (
              <ListRowSkeleton rows={4} />
            ) : filteredItems.length === 0 ? (
              <EmptyStateCard
                icon="inventory_2"
                title="Ombor elementi topilmadi"
                description="Qidiruvni o‘zgartiring yoki omborga yangi element qo‘shing."
                actionLabel="Yangi tovar qo‘shish"
                onAction={() =>
                  navigate('warehouse-product', { storeId: currentStore.id, warehouseItemId: null })
                }
              />
            ) : (
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl border border-outline-variant/40 dark:border-slate-800 divide-y divide-outline-variant/30 dark:divide-slate-800 overflow-hidden">
                {filteredItems.map((item) => {
                  const isLow = item.quantity <= item.minQuantity;
                  const statusLabel =
                    item.quantity <= 0 ? 'Tugagan' : isLow ? 'Kam qoldi' : 'Yetarli';
                  const unitLower = item.unit.toLowerCase();
                  return (
                    <article
                      key={item.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-14 h-14 rounded-xl object-cover bg-surface-container-low dark:bg-slate-800 shrink-0 border border-outline-variant/30 dark:border-slate-700"
                          fallbackIcon="inventory_2"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm sm:text-base font-bold text-on-surface dark:text-white truncate">
                              {item.name}
                            </h2>
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                isLow ? 'text-error' : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              <span className="material-symbols-outlined text-[15px]">
                                {isLow ? 'warning' : 'check_circle'}
                              </span>
                              <span>{statusLabel}</span>
                            </span>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                            <span
                              className={`font-semibold ${
                                isLow ? 'text-error' : 'text-on-surface dark:text-slate-200'
                              }`}
                            >
                              Qoldiq: {item.quantity} {unitLower}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              Minimal chegara: {item.minQuantity} {unitLower}
                            </span>
                            {item.lastUnitPrice !== undefined && item.lastUnitPrice > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Tannarx: {formatSum(item.lastUnitPrice)} so‘m</span>
                              </>
                            )}
                            {item.barcode && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">{item.barcode}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            navigate('warehouse-intake', {
                              storeId: currentStore.id,
                              warehouseItemId: item.id,
                            })
                          }
                          className="h-9 px-3 rounded-lg bg-primary/10 text-primary text-xs font-semibold hover:bg-primary/15 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          + Kirim
                        </button>
                        <button
                          type="button"
                          title="Tahlil"
                          onClick={() =>
                            navigate('warehouse-insights', {
                              storeId: currentStore.id,
                              warehouseItemId: item.id,
                            })
                          }
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-low dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[19px]">insights</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Tahrirlash"
                          onClick={() =>
                            navigate('warehouse-product', {
                              storeId: currentStore.id,
                              warehouseItemId: item.id,
                            })
                          }
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-low dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[19px]">edit</span>
                        </button>
                        <button
                          type="button"
                          aria-label="O'chirish"
                          onClick={() => setDeleteTarget(item)}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container/50 transition-colors cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[19px]">delete</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Invoice Detail & Pay Modal */}
      <InvoiceDetailModal
        storeId={currentStore.id}
        invoiceId={selectedInvoiceId}
        onClose={() => setSelectedInvoiceId(null)}
        onPaymentSuccess={() => {
          void refreshWarehouse(currentStore.id);
          if (hasCustomInvoiceFilters) void loadFilteredInvoices();
        }}
      />

      {/* Barcode Quick Scan Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">
                  qr_code_scanner
                </span>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Shtrix-kod orqali topish
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                className="w-9 h-9 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {storeItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSearch(item.barcode || item.name);
                    setScannerOpen(false);
                    showToast(`Topildi: ${item.name}`, 'qr_code_scanner');
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container text-left cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] font-mono text-outline mt-0.5">
                      {item.barcode || 'Shtrix-kod kiritilmagan'}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-primary shrink-0">Tanlash</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-error-container text-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">delete</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Mahsulotni o&apos;chirasizmi?
                </h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  {deleteTarget.name} ombor ro&apos;yxatidan olib tashlanadi.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-sm font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="h-11 rounded-xl bg-error text-on-error text-sm font-bold cursor-pointer"
              >
                O&apos;chirish
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
