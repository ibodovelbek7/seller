import { tashkentInputToIso, toTashkentInput } from '../utils/dateFormat';
import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { posApi, PosSyncProductDto } from '../services/posApi';
import { warehouseApi } from '../services/warehouseApi';
import {
  calculateIntakeLinesTotals,
  IntakeLineDraft,
  mapWarehouseUnitFromApi,
  PAYMENT_METHOD_OPTIONS,
  resolveWarehouseLinkedProductId,
  WarehousePaymentMethod,
} from '../utils/warehouseHelpers';

interface IntakeProductOption {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  costPrice?: number;
  sellingPrice?: number;
  barcode?: string;
}

export const WarehouseIntakeScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    selectedWarehouseItemId,
    products,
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
    () => (currentStore ? suppliers.filter((s) => s.storeId === currentStore.id) : []),
    [suppliers, currentStore]
  );

  const storeProducts = useMemo(
    () => (currentStore ? products.filter((p) => p.storeId === currentStore.id) : []),
    [products, currentStore]
  );

  const selectedWarehouseItem = useMemo(
    () =>
      currentStore && selectedWarehouseItemId
        ? warehouseItems.find(
            (w) => w.storeId === currentStore.id && w.id === selectedWarehouseItemId
          ) ||
          warehouseItems.find((w) => w.id === selectedWarehouseItemId) ||
          null
        : null,
    [warehouseItems, currentStore, selectedWarehouseItemId]
  );

  const [posSyncItems, setPosSyncItems] = useState<PosSyncProductDto[]>([]);
  const [resolvedTargetProductId, setResolvedTargetProductId] = useState<string>('');
  const [unlinkedWarning, setUnlinkedWarning] = useState(false);

  useEffect(() => {
    if (!currentStore) return;
    let cancelled = false;
    void posApi
      .syncProductsPage(currentStore.id, { page: 1, limit: 200 })
      .then((res) => {
        if (!cancelled) {
          setPosSyncItems(Array.isArray(res?.items) ? res.items : []);
        }
      })
      .catch(() => {
        if (!cancelled) setPosSyncItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [currentStore?.id]);

  const intakeProductOptions = useMemo<IntakeProductOption[]>(() => {
    const byId = new Map<string, IntakeProductOption>();
    for (const p of posSyncItems) {
      byId.set(String(p.id), {
        id: String(p.id),
        name: p.name,
        unit: mapWarehouseUnitFromApi(p.unit),
        quantity: Number(p.stock_qty ?? 0),
        costPrice: p.cost_price ?? undefined,
        sellingPrice: Number(p.price ?? 0) || undefined,
        barcode: p.barcode || undefined,
      });
    }
    for (const p of storeProducts) {
      const existing = byId.get(p.id);
      if (existing) {
        if (!existing.barcode && p.barcode) existing.barcode = p.barcode;
        if (!existing.sellingPrice && p.price > 0) existing.sellingPrice = p.price;
      } else {
        byId.set(p.id, {
          id: p.id,
          name: p.name.uz || p.name.ru || p.name.en || `Mahsulot #${p.id}`,
          unit: mapWarehouseUnitFromApi(p.saleUnit || p.unit),
          quantity: Number(p.stock ?? 0),
          sellingPrice: p.price > 0 ? p.price : undefined,
          barcode: p.barcode || undefined,
        });
      }
    }
    return Array.from(byId.values());
  }, [posSyncItems, storeProducts]);

  useEffect(() => {
    if (!currentStore || !selectedWarehouseItem) {
      setResolvedTargetProductId('');
      setUnlinkedWarning(false);
      return;
    }

    const localPid = resolveWarehouseLinkedProductId(selectedWarehouseItem, storeProducts, {
      allowHeuristicFallback: true,
    });
    if (localPid) {
      setResolvedTargetProductId(String(localPid));
      setUnlinkedWarning(false);
      return;
    }

    let cancelled = false;
    void warehouseApi
      .getItemInsights(currentStore.id, selectedWarehouseItem.id)
      .then((raw) => {
        if (cancelled) return;
        const rawLinked = Array.isArray((raw as { linked_products?: unknown[] }).linked_products)
          ? ((raw as { linked_products: unknown[] }).linked_products)
          : Array.isArray((raw as { products?: unknown[] }).products)
          ? ((raw as { products: unknown[] }).products)
          : [];
        const firstId = rawLinked
          .map((lp) => {
            if (!lp || typeof lp !== 'object') return NaN;
            const rec = lp as Record<string, unknown>;
            return Number(rec.product_id ?? rec.id);
          })
          .find((n) => Number.isFinite(n) && n > 0);
        if (firstId) {
          setResolvedTargetProductId(String(firstId));
          setUnlinkedWarning(false);
        } else {
          setResolvedTargetProductId('');
          setUnlinkedWarning(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedTargetProductId('');
          setUnlinkedWarning(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentStore, selectedWarehouseItem, storeProducts]);

  const initialItemId = useMemo(() => {
    if (
      resolvedTargetProductId &&
      intakeProductOptions.some((o) => o.id === resolvedTargetProductId)
    ) {
      return resolvedTargetProductId;
    }
    return intakeProductOptions[0]?.id || '';
  }, [resolvedTargetProductId, intakeProductOptions]);

  const [supplierId, setSupplierId] = useState('');
  const [receivedAtLocal, setReceivedAtLocal] = useState(() => toTashkentInput(new Date()));
  // Yetkazuvchi hujjatining raqami bo‘lmasa, vaqtdan olingan takrorlanmas raqam qoladi.
  const [invoiceNumber, setInvoiceNumber] = useState(
    () => `#NAK-${receivedAtLocal.replace(/\D/g, '').replace(/^(\d{8})/, '$1-')}`
  );
  const [paymentMethod, setPaymentMethod] = useState<WarehousePaymentMethod>('cash');
  const [paidAmountInput, setPaidAmountInput] = useState<string>('0');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [lines, setLines] = useState<IntakeLineDraft[]>(() => {
    const found = intakeProductOptions.find((w) => w.id === initialItemId);
    return [
      {
        key: 'line-1',
        productId: initialItemId,
        quantity: 1,
        costPrice: found?.costPrice ?? selectedWarehouseItem?.lastUnitPrice ?? 0,
        sellingPrice: found?.sellingPrice ? String(found.sellingPrice) : '',
      },
    ];
  });

  // Sync defaults if suppliers/items finish loading after initial mount
  useEffect(() => {
    if (!supplierId && storeSuppliers.length > 0) {
      setSupplierId(storeSuppliers[0].id);
    }
  }, [supplierId, storeSuppliers]);

  const appliedTargetProductRef = React.useRef<string>('');

  useEffect(() => {
    if (intakeProductOptions.length === 0) return;
    setLines((prev) =>
      prev.map((line, idx) => {
        if (idx !== 0) return line;
        if (
          resolvedTargetProductId &&
          appliedTargetProductRef.current !== resolvedTargetProductId &&
          intakeProductOptions.some((w) => w.id === resolvedTargetProductId)
        ) {
          const found = intakeProductOptions.find((w) => w.id === resolvedTargetProductId);
          if (found) {
            appliedTargetProductRef.current = resolvedTargetProductId;
            return {
              ...line,
              productId: resolvedTargetProductId,
              costPrice:
                selectedWarehouseItem?.lastUnitPrice ??
                found.costPrice ??
                line.costPrice,
              sellingPrice: found.sellingPrice ? String(found.sellingPrice) : line.sellingPrice,
            };
          }
        }
        if (!line.productId && initialItemId) {
          const found = intakeProductOptions.find((w) => w.id === initialItemId);
          if (!found) return line;
          return {
            ...line,
            productId: initialItemId,
            costPrice:
              selectedWarehouseItem?.lastUnitPrice ??
              found.costPrice ??
              line.costPrice,
            sellingPrice: found.sellingPrice ? String(found.sellingPrice) : line.sellingPrice,
          };
        }
        return line;
      })
    );
  }, [intakeProductOptions, initialItemId, resolvedTargetProductId, selectedWarehouseItem]);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [quickSupplierOpen, setQuickSupplierOpen] = useState(false);
  const [newSupName, setNewSupName] = useState('');
  const [newSupPhone, setNewSupPhone] = useState('');
  const [newSupContact, setNewSupContact] = useState('');
  const [newSupAddress, setNewSupAddress] = useState('');
  const [creatingSupplier, setCreatingSupplier] = useState(false);

  const totals = useMemo(
    () => calculateIntakeLinesTotals(lines, Number(paidAmountInput || 0)),
    [lines, paidAmountInput]
  );

  const updateLine = (key: string, patch: Partial<IntakeLineDraft>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const handleSelectLineProduct = (key: string, nextProductId: string) => {
    const found = intakeProductOptions.find((i) => i.id === nextProductId);
    updateLine(key, {
      productId: nextProductId,
      ...(found?.costPrice !== undefined ? { costPrice: found.costPrice } : {}),
      ...(found?.sellingPrice ? { sellingPrice: String(found.sellingPrice) } : {}),
    });
  };

  const handleAddLine = () => {
    const unused =
      intakeProductOptions.find((it) => !lines.some((l) => l.productId === it.id)) ||
      intakeProductOptions[0];
    setLines((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}-${prev.length + 1}`,
        productId: unused?.id || '',
        quantity: 1,
        costPrice: unused?.costPrice ?? 0,
        sellingPrice: unused?.sellingPrice ? String(unused.sellingPrice) : '',
      },
    ]);
  };

  const handleRemoveLine = (key: string) => {
    setLines((prev) => (prev.length <= 1 ? prev : prev.filter((l) => l.key !== key)));
  };

  const handleQuickPickBarcodeItem = (itemId: string) => {
    const found = intakeProductOptions.find((i) => i.id === itemId);
    if (!found) return;
    setLines((prev) => {
      const emptyIdx = prev.findIndex((l) => !l.productId);
      if (emptyIdx >= 0) {
        return prev.map((l, idx) =>
          idx === emptyIdx
            ? {
                ...l,
                productId: found.id,
                costPrice: found.costPrice ?? l.costPrice,
                sellingPrice: found.sellingPrice ? String(found.sellingPrice) : l.sellingPrice,
              }
            : l
        );
      }
      const existingIdx = prev.findIndex((l) => l.productId === found.id);
      if (existingIdx >= 0) {
        return prev.map((l, idx) =>
          idx === existingIdx ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          key: `line-${Date.now()}`,
          productId: found.id,
          quantity: 1,
          costPrice: found.costPrice ?? 0,
          sellingPrice: found.sellingPrice ? String(found.sellingPrice) : '',
        },
      ];
    });
    setScannerOpen(false);
    showToast(`Qo‘shildi: ${found.name}`, 'qr_code_scanner');
  };

  const handleQuickAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStore || !newSupName.trim() || !newSupPhone.trim()) return;
    setCreatingSupplier(true);
    try {
      const created = await addSupplier({
        storeId: currentStore.id,
        name: newSupName.trim(),
        phone: newSupPhone.trim(),
        contactPerson: newSupContact.trim() || undefined,
        address: newSupAddress.trim() || undefined,
      });
      if (created) {
        setSupplierId(created.id);
        setQuickSupplierOpen(false);
        setNewSupName('');
        setNewSupPhone('');
        setNewSupContact('');
        setNewSupAddress('');
      }
    } finally {
      setCreatingSupplier(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStore) return;
    if (!supplierId) {
      showToast("Ta'minotchini tanlang", 'error');
      return;
    }
    if (!invoiceNumber.trim()) {
      showToast('Nakladnoy raqamini kiriting', 'error');
      return;
    }

    const validItems = lines
      .filter((l) => l.productId && Number(l.quantity) > 0 && Number(l.costPrice) >= 0)
      .map((l) => {
        const parsedSell = Number(l.sellingPrice);
        return {
          product_id: Number(l.productId),
          quantity: Number(l.quantity),
          cost_price: Number(l.costPrice),
          ...(l.sellingPrice.trim() && Number.isFinite(parsedSell) && parsedSell > 0
            ? { selling_price: parsedSell }
            : {}),
        };
      });

    if (validItems.length === 0) {
      showToast('Kamida 1 ta mahsulot va musbat miqdor kiriting', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createWarehouseIntake({
        storeId: currentStore.id,
        supplierId,
        invoiceNumber: invoiceNumber.trim(),
        receivedAtIso: tashkentInputToIso(receivedAtLocal),
        paymentMethod,
        paidAmount: totals.paidAmount,
        note: note.trim() || undefined,
        items: validItems,
      });
      if (created) {
        navigate('warehouse', { storeId: currentStore.id });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Omborga kirim (Nakladnoy)"
      subtitle={currentStore?.name || 'Ombor'}
      rightAction={
        <button
          type="button"
          aria-label="Shtrix-kod orqali mahsulot qo‘shish"
          onClick={() => setScannerOpen(true)}
          className="h-10 px-3 rounded-xl flex items-center gap-1.5 text-primary bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]">qr_code_scanner</span>
          <span className="hidden sm:inline">Skaner</span>
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-4 pb-28">
        {/* 1. Header Details: Supplier, Invoice Number, Received At */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-outline-variant/40 dark:border-slate-800 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="supplier-select"
                  className="text-xs font-semibold text-on-surface-variant dark:text-slate-300"
                >
                  Ta&apos;minotchi <span className="text-error">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setQuickSupplierOpen(true)}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  + Yangi ta&apos;minotchi
                </button>
              </div>
              <select
                id="supplier-select"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-low/60 dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
              >
                {storeSuppliers.length === 0 && (
                  <option value="">Ta&apos;minotchi topilmadi...</option>
                )}
                {storeSuppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name} ({sup.phone})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="invoice-number"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                Nakladnoy raqami <span className="text-error">*</span>
              </label>
              <input
                id="invoice-number"
                type="text"
                required
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="#NAK-2026-001"
                className="w-full h-11 px-3.5 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-low/60 dark:bg-slate-800 text-sm font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="invoice-date"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                Qabul qilingan sana va vaqt <span className="text-error">*</span>
              </label>
              <input
                id="invoice-date"
                type="datetime-local"
                required
                value={receivedAtLocal}
                onChange={(e) => setReceivedAtLocal(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-low/60 dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="invoice-note"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                Izoh (ixtiyoriy)
              </label>
              <input
                id="invoice-note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Masalan: Haftalik partiya"
                className="w-full h-11 px-3.5 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-low/60 dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
              />
            </div>
          </div>
        </section>

        {/* 2. Multi-line Product Items */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-outline-variant/40 dark:border-slate-800 space-y-3.5">
          {unlinkedWarning && selectedWarehouseItem && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
              <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400 shrink-0">
                info
              </span>
              <span>
                «{selectedWarehouseItem.name}» ombor elementiga bog‘langan katalog mahsuloti
                topilmadi — nakladnoy uchun ushbu elementga bog‘langan mahsulotni tanlang.
              </span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-on-surface dark:text-white">
                Nakladnoy mahsulotlari ({lines.length} ta qator)
              </h2>
              <p className="text-xs text-on-surface-variant dark:text-slate-400">
                Bir nechta tovarni bitta nakladnoyga kiriting
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddLine}
              className="h-9 px-3 rounded-lg bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 transition-colors cursor-pointer whitespace-nowrap"
            >
              + Mahsulot qo‘shish
            </button>
          </div>

          <div className="divide-y divide-outline-variant/30 dark:divide-slate-800">
            {lines.map((line, idx) => {
              const selectedProduct = intakeProductOptions.find((w) => w.id === line.productId);
              const unitLower = selectedProduct ? selectedProduct.unit.toLowerCase() : 'dona';
              const lineTotal =
                Math.max(0, Number(line.quantity) || 0) *
                Math.max(0, Number(line.costPrice) || 0);

              return (
                <div key={line.key} className="py-3.5 first:pt-1 last:pb-1 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-on-surface-variant dark:text-slate-300">
                      #{idx + 1}-qator
                    </span>
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-bold text-primary tabular-nums">
                        Qator jami: {formatSum(lineTotal)} so‘m
                      </span>
                      {lines.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveLine(line.key)}
                          className="text-xs font-semibold text-error hover:underline cursor-pointer"
                        >
                          Olib tashlash
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
                        Mahsulot *
                      </label>
                      <select
                        value={line.productId}
                        onChange={(e) => handleSelectLineProduct(line.key, e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-low/60 dark:bg-slate-800 text-xs sm:text-sm font-medium text-on-surface dark:text-white focus:outline-none focus:border-primary"
                      >
                        {intakeProductOptions.length === 0 && (
                          <option value="">Mahsulot mavjud emas</option>
                        )}
                        {intakeProductOptions.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name} ({item.quantity} {item.unit.toLowerCase()})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
                        Miqdor ({unitLower}) *
                      </label>
                      <input
                        type="number"
                        min={0.01}
                        step="any"
                        required
                        value={line.quantity}
                        onChange={(e) =>
                          updateLine(line.key, {
                            quantity: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full h-11 px-3 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-low/60 dark:bg-slate-800 text-sm font-semibold tabular-nums focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
                        Kelish narxi (so‘m) *
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        required
                        value={line.costPrice}
                        onChange={(e) =>
                          updateLine(line.key, {
                            costPrice: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full h-11 px-3 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-low/60 dark:bg-slate-800 text-sm font-semibold tabular-nums focus:outline-none focus:border-primary"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
                        Sotuv narxi
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        placeholder="Ixtiyoriy"
                        value={line.sellingPrice}
                        onChange={(e) => updateLine(line.key, { sellingPrice: e.target.value })}
                        className="w-full h-11 px-3 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-low/60 dark:bg-slate-800 text-sm font-semibold tabular-nums focus:outline-none focus:border-primary"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. Grand Total & Payment Details */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-outline-variant/40 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-outline-variant/30 dark:border-slate-800">
            <span className="text-sm font-semibold text-on-surface-variant dark:text-slate-300">
              Nakladnoy umumiy summasi
            </span>
            <span className="text-xl sm:text-2xl font-bold text-primary dark:text-emerald-400 tabular-nums">
              {formatSum(totals.totalAmount)} so‘m
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="paid-input"
                  className="text-xs font-semibold text-on-surface-variant dark:text-slate-300"
                >
                  Hozir to‘langan summa (so‘m) *
                </label>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setPaidAmountInput('0')}
                    className="font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer"
                  >
                    Nasiya (0)
                  </button>
                  <span aria-hidden="true" className="text-outline">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setPaidAmountInput(String(totals.totalAmount))}
                    className="font-semibold text-primary hover:underline cursor-pointer"
                  >
                    To‘liq to‘lash
                  </button>
                </div>
              </div>
              <input
                id="paid-input"
                type="number"
                min={0}
                step="any"
                required
                value={paidAmountInput}
                onChange={(e) => setPaidAmountInput(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-low/60 dark:bg-slate-800 text-base font-bold text-on-surface dark:text-white focus:outline-none focus:border-primary tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="payment-method-select"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                To‘lov usuli *
              </label>
              <select
                id="payment-method-select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as WarehousePaymentMethod)}
                className="w-full h-11 px-3.5 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-low/60 dark:bg-slate-800 text-sm font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary"
              >
                {PAYMENT_METHOD_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-outline-variant/30 dark:border-slate-800 flex items-center justify-between gap-2 text-sm">
            <span className="text-on-surface-variant dark:text-slate-400">
              Qoldiq qarz (keyin to‘lanadi):
            </span>
            <span
              className={`font-bold tabular-nums ${
                totals.remainingDebt === 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-error'
              }`}
            >
              {formatSum(totals.remainingDebt)} so‘m
            </span>
          </div>
        </section>

        {/* Sticky Bottom CTA */}
        <footer className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-sm border-t border-outline-variant/40 dark:border-slate-800 px-4 py-3 pb-safe">
          <div className="max-w-3xl mx-auto">
            <button
              type="submit"
              disabled={submitting || totals.validItemsCount === 0 || !supplierId}
              className="w-full h-11 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-50 text-on-primary text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[19px]">check_circle</span>
              <span>
                {submitting ? 'Nakladnoy saqlanmoqda...' : 'Nakladnoyni tasdiqlash va saqlash'}
              </span>
            </button>
          </div>
        </footer>
      </form>

      {/* Quick Barcode Product Picker Modal */}
      {scannerOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">
                  qr_code_scanner
                </span>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Shtrix-kod orqali qator qo‘shish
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
              {intakeProductOptions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleQuickPickBarcodeItem(item.id)}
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
                  <span className="text-xs font-bold text-primary shrink-0">+ Qo‘shish</span>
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
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Yangi ta&apos;minotchi qo&apos;shish
              </h3>
              <button
                type="button"
                onClick={() => setQuickSupplierOpen(false)}
                className="w-9 h-9 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Nomi *</label>
                <input
                  type="text"
                  required
                  value={newSupName}
                  onChange={(e) => setNewSupName(e.target.value)}
                  placeholder="Masalan: Baraka Distrib"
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
                <label className="text-xs font-semibold block mb-1">Mas&apos;ul shaxs</label>
                <input
                  type="text"
                  value={newSupContact}
                  onChange={(e) => setNewSupContact(e.target.value)}
                  placeholder="Masalan: Sardor"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Manzil</label>
                <input
                  type="text"
                  value={newSupAddress}
                  onChange={(e) => setNewSupAddress(e.target.value)}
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
                disabled={creatingSupplier}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {creatingSupplier ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
