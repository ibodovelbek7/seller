import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { WarehouseItem } from '../types';

type WarehouseTab = 'all' | 'low' | 'recent';

export const WarehouseScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    selectStore,
    warehouseItems,
    warehouseIntakes,
    deleteWarehouseItem,
    navigate,
    showToast,
  } = useApp();

  const currentStore = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<WarehouseTab>('all');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WarehouseItem | null>(null);

  const storeItems = useMemo(
    () => warehouseItems.filter((item) => item.storeId === currentStore.id),
    [warehouseItems, currentStore.id]
  );

  const storeIntakes = useMemo(
    () =>
      warehouseIntakes
        .filter((int) => int.storeId === currentStore.id)
        .sort((a, b) => b.createdAt - a.createdAt),
    [warehouseIntakes, currentStore.id]
  );

  const lowStockItems = useMemo(
    () => storeItems.filter((item) => item.quantity <= item.minQuantity),
    [storeItems]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return storeItems
      .filter((item) => {
        if (activeTab === 'low' && item.quantity > item.minQuantity) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (item.lastSupplierName || '').toLowerCase().includes(q) ||
          (item.lastInvoiceNumber || '').toLowerCase().includes(q) ||
          (item.barcode || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [storeItems, activeTab, search]);

  const filteredIntakes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return storeIntakes;
    return storeIntakes.filter(
      (int) =>
        int.itemName.toLowerCase().includes(q) ||
        int.supplierName.toLowerCase().includes(q) ||
        int.invoiceNumber.toLowerCase().includes(q)
    );
  }, [storeIntakes, search]);

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteWarehouseItem(deleteTarget.id);
    setDeleteTarget(null);
  };

  return (
    <AppShell
      mode="stack"
      title="Ombor va Nakladnoylar"
      rightAction={
        <button
          type="button"
          onClick={() => navigate('suppliers', { storeId: currentStore.id })}
          className="flex items-center gap-1.5 px-3 h-10 rounded-lg bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold hover:bg-secondary-container/60 active:scale-95 transition-all cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">local_shipping</span>
          <span>Ta&apos;minotchilar</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-10 max-w-3xl mx-auto">
        {/* Store Switcher Strip */}
        <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-secondary-container/60 text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">store</span>
            </span>
            <select
              aria-label="Filialni tanlang"
              value={currentStore.id}
              onChange={(e) => selectStore(e.target.value)}
              className="bg-transparent text-sm font-bold text-on-surface dark:text-white focus:outline-none cursor-pointer truncate"
            >
              {stores.map((s) => (
                <option key={s.id} value={s.id} className="text-slate-900">
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <span className="text-[11px] font-mono text-outline shrink-0">
            {currentStore.branchId}
          </span>
        </div>

        {/* Top Summary KPI Cards (2-column Bento Grid) */}
        <section className="grid grid-cols-2 gap-3">
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-outline-variant/40 dark:border-slate-800 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                Jami mahsulotlar
              </span>
              <div className="w-9 h-9 rounded-lg bg-secondary-container/60 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">inventory_2</span>
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold text-on-surface dark:text-white tabular-nums">
                {storeItems.length} xil
              </p>
              <p className="text-xs text-primary dark:text-emerald-400 mt-0.5 flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">check_circle</span>
                <span>Omborda mavjud</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('low')}
            className="text-left bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-error/25 flex flex-col justify-between gap-3 cursor-pointer hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                Kam qolganlar
              </span>
              <div className="w-9 h-9 rounded-lg bg-error-container text-on-error-container flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">warning</span>
              </div>
            </div>
            <div>
              <p className="text-2xl font-bold text-error tabular-nums">
                {lowStockItems.length} ta
              </p>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] font-semibold mt-1">
                min_quantity dan kam
              </span>
            </div>
          </button>
        </section>

        {/* Quick Action Buttons Row */}
        <section className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() =>
              navigate('warehouse-intake', { storeId: currentStore.id, warehouseItemId: null })
            }
            className="h-12 px-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">receipt_long</span>
            <span>+ Kirim (Nakladnoy)</span>
          </button>
          <button
            type="button"
            onClick={() =>
              navigate('warehouse-product', { storeId: currentStore.id, warehouseItemId: null })
            }
            className="h-12 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white border border-outline-variant/60 dark:border-slate-700 text-sm font-semibold flex items-center justify-center gap-1.5 shadow-sm hover:bg-surface-container-low dark:hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-primary">add_box</span>
            <span>+ Yangi mahsulot</span>
          </button>
        </section>

        {/* Search Bar */}
        <section className="relative">
          <div className="flex items-center h-12 w-full rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/60 dark:border-slate-700 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary px-3 shadow-sm transition-colors">
            <span className="material-symbols-outlined text-on-surface-variant dark:text-slate-400 mr-2.5">
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Mahsulot yoki ta'minotchi qidirish..."
              className="w-full bg-transparent border-0 p-0 text-on-surface dark:text-white placeholder:text-on-surface-variant/70 text-sm focus:outline-none"
            />
            <button
              type="button"
              aria-label="QR kod skanerlash"
              onClick={() => setScannerOpen(true)}
              className="w-10 h-10 -mr-1.5 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-low dark:hover:bg-slate-800 active:scale-95 transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">qr_code_scanner</span>
            </button>
          </div>
        </section>

        {/* Filter Tabs */}
        <section className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(
            [
              { id: 'all', label: `Barchasi (${storeItems.length})` },
              { id: 'low', label: `Kam qolganlar (${lowStockItems.length})` },
              { id: 'recent', label: `Oxirgi kirimlar (${storeIntakes.length})` },
            ] as { id: WarehouseTab; label: string }[]
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 h-10 px-4 rounded-full text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary font-semibold shadow-sm'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-outline-variant/60 dark:border-slate-700 hover:bg-surface-container-low dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </section>

        {/* Content List */}
        {activeTab === 'recent' ? (
          <section className="space-y-3">
            {filteredIntakes.length === 0 ? (
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-8 text-center border border-outline-variant/40 dark:border-slate-800">
                <span className="material-symbols-outlined text-[32px] text-outline">
                  receipt_long
                </span>
                <p className="text-sm font-bold text-on-surface dark:text-white mt-2">
                  Kirim nakladnoylari topilmadi
                </p>
                <p className="text-xs text-outline mt-1">
                  Omborga yangi mahsulot kirimi qiling.
                </p>
              </div>
            ) : (
              filteredIntakes.map((intake) => (
                <article
                  key={intake.id}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-outline-variant/50 dark:border-slate-800 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-[11px] font-semibold">
                        <span className="material-symbols-outlined text-[14px] text-primary">
                          receipt
                        </span>
                        <span>{intake.invoiceNumber}</span>
                      </div>
                      <h3 className="text-base font-bold text-on-surface dark:text-white mt-1.5 truncate">
                        {intake.itemName} (+{intake.quantity} {intake.unit.toLowerCase()})
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        intake.debtAmount > 0
                          ? 'bg-error-container text-on-error-container'
                          : 'bg-secondary-container text-on-secondary-container'
                      }`}
                    >
                      {intake.debtAmount > 0
                        ? `Qarz: ${formatSum(intake.debtAmount)} UZS`
                        : "To'langan"}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/30 dark:border-slate-800 text-xs text-on-surface-variant dark:text-slate-400">
                    <span>
                      {intake.supplierName} • {formatSum(intake.unitPrice)} UZS/
                      {intake.unit.toLowerCase()}
                    </span>
                    <span className="font-semibold text-on-surface dark:text-white tabular-nums">
                      Jami: {formatSum(intake.totalAmount)} UZS · {intake.dateLabel}
                    </span>
                  </div>
                </article>
              ))
            )}
          </section>
        ) : (
          <section className="space-y-3">
            {filteredItems.length === 0 ? (
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-8 text-center border border-outline-variant/40 dark:border-slate-800">
                <span className="material-symbols-outlined text-[32px] text-outline">
                  inventory_2
                </span>
                <p className="text-sm font-bold text-on-surface dark:text-white mt-2">
                  Ombor mahsuloti topilmadi
                </p>
                <p className="text-xs text-outline mt-1">
                  Qidiruvni o&apos;zgartiring yoki yangi ombor mahsuloti qo&apos;shing.
                </p>
              </div>
            ) : (
              filteredItems.map((item) => {
                const isLow = item.quantity <= item.minQuantity;
                const unitLower = item.unit.toLowerCase();
                return (
                  <article
                    key={item.id}
                    className={`bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border space-y-3 ${
                      isLow
                        ? 'border-error/35 dark:border-error/40'
                        : 'border-outline-variant/50 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-16 h-16 rounded-lg object-cover bg-surface-container-low dark:bg-slate-800 shrink-0 border border-outline-variant/40 dark:border-slate-700"
                        fallbackIcon="inventory_2"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-base font-bold text-on-surface dark:text-white truncate">
                            {item.name}
                          </h2>
                          <span
                            className={`shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              isLow
                                ? 'bg-error-container text-on-error-container'
                                : 'bg-secondary-container text-on-secondary-container'
                            }`}
                          >
                            {isLow ? 'Kam qoldi!' : 'Yetarli'}
                          </span>
                        </div>

                        <div className="mt-1 flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-sm font-semibold tabular-nums ${
                              isLow ? 'text-error' : 'text-on-surface dark:text-white'
                            }`}
                          >
                            Qoldiq: {item.quantity} {unitLower}
                          </span>
                          <span className="text-xs text-on-surface-variant dark:text-slate-400">
                            (Min: {item.minQuantity} {unitLower})
                          </span>
                        </div>

                        {item.lastInvoiceNumber && (
                          <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-[11px] font-semibold">
                            <span className="material-symbols-outlined text-[14px] text-primary">
                              receipt
                            </span>
                            <span>{item.lastInvoiceNumber}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-outline-variant/40 dark:border-slate-800 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                          Oxirgi kirim:
                        </p>
                        <p className="text-xs text-on-surface dark:text-slate-200 truncate">
                          {item.lastSupplierName
                            ? `${item.lastSupplierName} • ${formatSum(
                                item.lastUnitPrice || 0
                              )} UZS/${unitLower} • ${item.lastIntakeDateLabel || 'Yaqinda'}`
                            : 'Hali kirim qilinmagan'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          title="Tezkor kirim"
                          onClick={() =>
                            navigate('warehouse-intake', {
                              storeId: currentStore.id,
                              warehouseItemId: item.id,
                            })
                          }
                          className="px-2.5 h-9 rounded-lg bg-secondary-container/60 text-on-secondary-container text-xs font-semibold hover:bg-secondary-container active:scale-95 transition-all cursor-pointer"
                        >
                          + Kirim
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
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-low dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[20px]">edit</span>
                        </button>
                        <button
                          type="button"
                          aria-label="O'chirish"
                          onClick={() => setDeleteTarget(item)}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-error-container/50 active:scale-95 transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[20px]">delete</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        )}
      </div>

      {/* Barcode Quick Scan Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">
                  qr_code_scanner
                </span>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Shtrix-kod / QR skaner
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScannerOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <p className="text-xs text-on-surface-variant dark:text-slate-400">
              Mahsulotni tezkor topish uchun shtrix-kodni tanlang:
            </p>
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
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-error-container text-error flex items-center justify-center shrink-0">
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
