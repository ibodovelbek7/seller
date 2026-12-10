import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

export const WarehouseIntakeScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    selectedWarehouseItemId,
    suppliers,
    warehouseItems,
    warehouseIntakes,
    addSupplier,
    createWarehouseIntake,
    navigate,
    showToast,
  } = useApp();

  const currentStore = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const storeSuppliers = useMemo(
    () => suppliers.filter((s) => s.storeId === currentStore.id),
    [suppliers, currentStore.id]
  );

  const storeItems = useMemo(
    () => warehouseItems.filter((w) => w.storeId === currentStore.id),
    [warehouseItems, currentStore.id]
  );

  const defaultSupplierId = storeSuppliers[0]?.id ?? '';
  const defaultItemId =
    (selectedWarehouseItemId &&
      storeItems.find((i) => i.id === selectedWarehouseItemId)?.id) ||
    storeItems[0]?.id ||
    '';

  const [supplierId, setSupplierId] = useState(defaultSupplierId);
  const [warehouseItemId, setWarehouseItemId] = useState(defaultItemId);
  const [invoiceNumber, setInvoiceNumber] = useState(
    `#NAK-2025-0${42 + warehouseIntakes.length}`
  );
  const [dateLabel, setDateLabel] = useState('Bugun, 14:20');
  const [quantity, setQuantity] = useState<number>(100);
  const [unitPrice, setUnitPrice] = useState<number>(() => {
    const initial = storeItems.find((i) => i.id === defaultItemId);
    return initial?.lastUnitPrice ?? 9500;
  });
  const [paidAmount, setPaidAmount] = useState<number>(600000);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [quickSupplierOpen, setQuickSupplierOpen] = useState(false);
  const [newSupName, setNewSupName] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('');
  const [newSupCompany, setNewSupCompany] = useState('');

  const selectedProduct = storeItems.find((w) => w.id === warehouseItemId) || storeItems[0];
  const unitLower = selectedProduct ? selectedProduct.unit.toLowerCase() : 'dona';

  const totalAmount = Math.max(0, quantity) * Math.max(0, unitPrice);
  const debtAmount = Math.max(0, totalAmount - Math.max(0, paidAmount));

  const handleProductChange = (nextId: string) => {
    setWarehouseItemId(nextId);
    const found = storeItems.find((i) => i.id === nextId);
    if (found?.lastUnitPrice) {
      setUnitPrice(found.lastUnitPrice);
    }
  };

  const handleQuickAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupName.trim() || !newSupPhone.trim()) return;
    const created = await addSupplier({
      storeId: currentStore.id,
      name: newSupName.trim(),
      phone: newSupPhone.trim(),
      company: newSupCompany.trim() || undefined,
    });
    if (created) {
      setSupplierId(created.id);
    }
    setQuickSupplierOpen(false);
    setNewSupName('');
    setNewSupPhone('');
    setNewSupCompany('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || !warehouseItemId) {
      showToast("Ta'minotchi va mahsulotni tanlang", 'error');
      return;
    }
    if (quantity <= 0) {
      showToast('Miqdorni 0 dan katta kiriting', 'error');
      return;
    }
    const created = await createWarehouseIntake({
      storeId: currentStore.id,
      supplierId,
      invoiceNumber,
      receivedAtIso: new Date().toISOString(),
      paymentMethod: 'cash',
      paidAmount: Math.max(0, paidAmount),
      note: dateLabel || undefined,
      items: [
        {
          product_id: Number(warehouseItemId) || 0,
          quantity,
          cost_price: unitPrice,
        },
      ],
    });
    if (created) {
      navigate('warehouse', { storeId: currentStore.id });
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Omborga kirim (Nakladnoy)"
      rightAction={
        <button
          type="button"
          aria-label="QR kod skanerlash"
          onClick={() => setScannerOpen(true)}
          className="w-11 h-11 rounded-full flex items-center justify-center text-primary hover:bg-surface-container-low dark:hover:bg-slate-800 active:scale-95 transition-transform cursor-pointer"
        >
          <span className="material-symbols-outlined text-[22px]">qr_code_scanner</span>
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="max-w-lg mx-auto space-y-3 pb-28">
        {/* 1. Supplier Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/50 dark:border-slate-800 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="supplier-select"
              className="text-xs font-semibold text-on-surface-variant dark:text-slate-300"
            >
              Kim olib keldi? (Ta&apos;minotchi) <span className="text-error">*</span>
            </label>
            <button
              type="button"
              onClick={() => setQuickSupplierOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-container active:scale-95 transition-transform cursor-pointer"
            >
              <span>+ Yangi</span>
            </button>
          </div>
          <div className="relative">
            <select
              id="supplier-select"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full h-12 pl-3.5 pr-10 rounded-lg border border-outline-variant dark:border-slate-700 bg-surface-container-lowest dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:border-primary focus:ring-1 focus:ring-primary appearance-none cursor-pointer"
            >
              {storeSuppliers.length === 0 && (
                <option value="">Ta&apos;minotchi mavjud emas</option>
              )}
              {storeSuppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name} ({sup.phone})
                </option>
              ))}
            </select>
            <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant">
              expand_more
            </span>
          </div>
        </section>

        {/* 2. Product Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/50 dark:border-slate-800 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <label
              htmlFor="product-select"
              className="text-xs font-semibold text-on-surface-variant dark:text-slate-300"
            >
              Nima olib keldi? (Mahsulot) <span className="text-error">*</span>
            </label>
            <button
              type="button"
              onClick={() =>
                navigate('warehouse-product', { storeId: currentStore.id, warehouseItemId: null })
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-container active:scale-95 transition-transform cursor-pointer"
            >
              <span>+ Yangi</span>
            </button>
          </div>
          <div className="relative">
            <select
              id="product-select"
              value={warehouseItemId}
              onChange={(e) => handleProductChange(e.target.value)}
              className="w-full h-12 pl-3.5 pr-10 rounded-lg border border-outline-variant dark:border-slate-700 bg-surface-container-lowest dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:border-primary focus:ring-1 focus:ring-primary appearance-none cursor-pointer"
            >
              {storeItems.length === 0 && <option value="">Mahsulot mavjud emas</option>}
              {storeItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} (Qoldiq: {item.quantity} {item.unit.toLowerCase()})
                </option>
              ))}
            </select>
            <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant">
              expand_more
            </span>
          </div>
        </section>

        {/* 3. Invoice Number & Date Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/50 dark:border-slate-800 shadow-sm space-y-3">
          <div className="space-y-1.5">
            <label
              htmlFor="invoice-number"
              className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300"
            >
              Nakladnoy / Ro&apos;yxat raqami <span className="text-error">*</span>
            </label>
            <div className="relative">
              <input
                id="invoice-number"
                type="text"
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full h-12 pl-10 pr-3.5 rounded-lg border border-outline-variant dark:border-slate-700 bg-surface-container-lowest dark:bg-slate-800 text-sm font-semibold text-on-surface dark:text-white focus:border-primary focus:ring-1 focus:ring-primary"
              />
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                receipt_long
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="invoice-date"
              className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300"
            >
              Sana va vaqt
            </label>
            <div className="relative">
              <input
                id="invoice-date"
                type="text"
                value={dateLabel}
                onChange={(e) => setDateLabel(e.target.value)}
                className="w-full h-12 pl-10 pr-10 rounded-lg border border-outline-variant dark:border-slate-700 bg-surface-container-low/50 dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:border-primary focus:ring-1 focus:ring-primary"
              />
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                calendar_today
              </span>
              <span className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                schedule
              </span>
            </div>
          </div>
        </section>

        {/* 4. Quantity & Unit Price 2-Column Row */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/50 dark:border-slate-800 shadow-sm">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="qty-input"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                Miqdori (Qancha) <span className="text-error">*</span>
              </label>
              <div className="relative">
                <input
                  id="qty-input"
                  type="number"
                  min={1}
                  required
                  inputMode="numeric"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-12 pl-3.5 pr-12 rounded-lg border border-outline-variant dark:border-slate-700 bg-surface-container-lowest dark:bg-slate-800 text-base font-semibold text-on-surface dark:text-white focus:border-primary focus:ring-1 focus:ring-primary tabular-nums"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant dark:text-slate-400">
                  {unitLower}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="price-input"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                Donasi narxi (Kelish) <span className="text-error">*</span>
              </label>
              <div className="relative">
                <input
                  id="price-input"
                  type="number"
                  min={0}
                  required
                  inputMode="numeric"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-12 pl-3.5 pr-11 rounded-lg border border-outline-variant dark:border-slate-700 bg-surface-container-lowest dark:bg-slate-800 text-base font-semibold text-on-surface dark:text-white focus:border-primary focus:ring-1 focus:ring-primary tabular-nums"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant dark:text-slate-400">
                  UZS
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Auto-Calculated Summary Box (Soft Emerald Tint) */}
        <section className="bg-secondary-container/45 dark:bg-emerald-950/50 rounded-xl p-4 border border-primary/20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[20px]">calculate</span>
            </div>
            <span className="text-sm font-semibold text-on-secondary-fixed-variant dark:text-emerald-200">
              Jami summa:
            </span>
          </div>
          <span className="text-2xl font-bold text-primary dark:text-emerald-300 tabular-nums">
            {formatSum(totalAmount)} UZS
          </span>
        </section>

        {/* 6. Payment & Difference Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/50 dark:border-slate-800 shadow-sm space-y-3.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="paid-input"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                Seller qancha berdi (To&apos;landi) <span className="text-error">*</span>
              </label>
              <button
                type="button"
                onClick={() => setPaidAmount(totalAmount)}
                className="text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                To&apos;liq to&apos;lash
              </button>
            </div>
            <div className="relative">
              <input
                id="paid-input"
                type="number"
                min={0}
                required
                inputMode="numeric"
                value={paidAmount}
                onChange={(e) => setPaidAmount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-12 pl-3.5 pr-12 rounded-lg border border-outline-variant dark:border-slate-700 bg-surface-container-lowest dark:bg-slate-800 text-base font-semibold text-on-surface dark:text-white focus:border-primary focus:ring-1 focus:ring-primary tabular-nums"
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                UZS
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-outline-variant/40 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-sm text-on-surface-variant dark:text-slate-400">
              Oraliqdagi farq (Qarz qoldi):
            </span>
            <span
              className={`text-sm font-bold px-2.5 py-1 rounded-lg tabular-nums ${
                debtAmount === 0
                  ? 'text-primary bg-secondary-container/50'
                  : 'text-error bg-error-container/50'
              }`}
            >
              {formatSum(debtAmount)} UZS
            </span>
          </div>
        </section>

        {/* Sticky Bottom Action Container */}
        <footer className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-sm border-t border-outline-variant/40 dark:border-slate-800 px-4 py-3 shadow-md pb-safe">
          <div className="max-w-lg mx-auto">
            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-all shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
              <span>Kirimni tasdiqlash va saqlash</span>
            </button>
          </div>
        </footer>
      </form>

      {/* Quick Barcode Product Picker Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">
                  qr_code_scanner
                </span>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Shtrix-kod orqali tanlash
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
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {storeItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    handleProductChange(item.id);
                    setScannerOpen(false);
                    showToast(`Tanlandi: ${item.name}`, 'qr_code_scanner');
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container text-left cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-[11px] font-mono text-outline mt-0.5">
                      {item.barcode || 'Shtrix-kod yo‘q'}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-primary shrink-0">Tanlash</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Quick Add Supplier Modal */}
      {quickSupplierOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleQuickAddSupplier}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Yangi ta&apos;minotchi qo&apos;shish
              </h3>
              <button
                type="button"
                onClick={() => setQuickSupplierOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Ismi / Laqabi *</label>
                <input
                  type="text"
                  required
                  value={newSupName}
                  onChange={(e) => setNewSupName(e.target.value)}
                  placeholder="Masalan: Colachi Sardor"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Telefon raqami *</label>
                <input
                  type="tel"
                  required
                  value={newSupPhone}
                  onChange={(e) => setNewSupPhone(e.target.value)}
                  placeholder="+998 90 123 45 67"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Kompaniya nomi</label>
                <input
                  type="text"
                  value={newSupCompany}
                  onChange={(e) => setNewSupCompany(e.target.value)}
                  placeholder="Ixtiyoriy"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setQuickSupplierOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Saqlash
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
