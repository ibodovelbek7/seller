import { useLatestRequest } from '../hooks/useLatestRequest';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { InvoiceDetailModal } from '../components/warehouse/InvoiceDetailModal';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { useServerData } from '../hooks/useServerData';
import { SupplierDto, warehouseApi } from '../services/warehouseApi';
import { loadUnpaidInvoices } from '../services/supplierInvoices';
import { Supplier } from '../types';
import { PAYMENT_METHOD_OPTIONS, WarehousePaymentMethod } from '../utils/warehouseHelpers';

type DebtFilter = 'all' | 'true' | 'false';

function mapSupplierItemDto(dto: SupplierDto, storeId: string): Supplier {
  return {
    id: String(dto.id),
    storeId,
    name: dto.name,
    phone: dto.phone,
    company: dto.contact_person || dto.address || undefined,
    contactPerson: dto.contact_person || undefined,
    address: dto.address || undefined,
    note: dto.note || undefined,
    isActive: dto.is_active,
    totalSuppliedAmount: Number(dto.total_supplied_amount ?? 0),
    totalPaidAmount: dto.total_paid_amount ?? null,
    recordedInvoicePaidAmount: dto.recorded_invoice_paid_amount,
    invoiceDebtAmount: Number(dto.invoice_debt_amount ?? 0),
    debtReconciliationDifference: Number(dto.debt_reconciliation_difference ?? 0),
    reconciliationRequired: Boolean(dto.reconciliation_required),
    debtAmount: Number(dto.current_debt ?? 0),
    lastDeliveryLabel: dto.last_delivery_at ? formatDateShort(dto.last_delivery_at) : undefined,
  };
}

export const SuppliersScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    suppliers,
    warehouseLoading,
    warehouseError,
    refreshWarehouse,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    paySupplierDebt,
    navigate,
    showToast,
  } = useApp();

  const currentStore = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [search, setSearch] = useState('');
  const [debtFilter, setDebtFilter] = useState<DebtFilter>('all');
  const [page, setPage] = useState(1);
  const [serverSuppliers, setServerSuppliers] = useState<Supplier[] | null>(null);
  const [serverPagination, setServerPagination] = useState<{
    current_page: number;
    total_pages: number;
    total_items: number;
    has_next: boolean;
  } | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Create / Edit Form State
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [savingSupplier, setSavingSupplier] = useState(false);

  // Pay Debt Modal State
  const [payModalSupplier, setPayModalSupplier] = useState<Supplier | null>(null);
  const [payInvoiceId, setPayInvoiceId] = useState<string>('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<WarehousePaymentMethod>('cash');
  const [payNote, setPayNote] = useState('');
  const [paying, setPaying] = useState(false);

  // Delete Confirmation & Invoice Detail Modal
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [inspectInvoiceId, setInspectInvoiceId] = useState<number | null>(null);

  const formSectionRef = useRef<HTMLElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const hasCustomQuery = search.trim() !== '' || debtFilter !== 'all' || page > 1;

  const requests = useLatestRequest();
  const loadFilteredSuppliers = useCallback(async () => {
    if (!currentStore || !hasCustomQuery) {
      setServerSuppliers(null);
      setServerPagination(null);
      setListError(null);
      requests.cancel();
      return;
    }
    const { isLatest } = requests.start();
    setLoadingList(true);
    setListError(null);
    try {
      const res = await warehouseApi.getSuppliers(currentStore.id, {
        search: search.trim() || undefined,
        has_debt: debtFilter,
        page,
        limit: 50,
      });
      if (!isLatest()) return;
      setServerSuppliers((res.items || []).map((s) => mapSupplierItemDto(s, currentStore.id)));
      setServerPagination(res.pagination);
    } catch (err) {
      if (!isLatest()) return;
      setListError(getReadableErrorMessage(err, 'Ta’minotchilar ro‘yxatini yuklab bo‘lmadi'));
    } finally {
      if (isLatest()) setLoadingList(false);
    }
  }, [currentStore, hasCustomQuery, search, debtFilter, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadFilteredSuppliers();
    }, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadFilteredSuppliers, search]);

  const baseStoreSuppliers = useMemo(
    () => (currentStore ? suppliers.filter((s) => s.storeId === currentStore.id) : []),
    [suppliers, currentStore]
  );

  const displayedSuppliers = useMemo(() => {
    if (hasCustomQuery && serverSuppliers) return serverSuppliers;
    return baseStoreSuppliers;
  }, [hasCustomQuery, serverSuppliers, baseStoreSuppliers]);

  const totalSupplied = useMemo(
    () => baseStoreSuppliers.reduce((acc, s) => acc + (s.totalSuppliedAmount ?? 0), 0),
    [baseStoreSuppliers]
  );

  const totalDebt = useMemo(
    () => baseStoreSuppliers.reduce((acc, s) => acc + s.debtAmount, 0),
    [baseStoreSuppliers]
  );

  // Ochiq nakladnoylar serverdan ta’minotchi bo‘yicha olinadi: 50 tadan keyingisi ham chiqadi.
  const {
    data: unpaidData,
    error: unpaidError,
    isLoading: unpaidLoading,
    reload: reloadUnpaid,
  } = useServerData(
    payModalSupplier && currentStore ? `${currentStore.id}|${payModalSupplier.id}` : null,
    (signal) => loadUnpaidInvoices(warehouseApi, currentStore!.id, Number(payModalSupplier!.id), signal),
    { errorText: 'Qarzdor nakladnoylarni yuklab bo‘lmadi' }
  );
  const unpaidInvoicesForModalSupplier = unpaidData ?? [];

  useEffect(() => {
    if (!unpaidData) return;
    const first = unpaidData[0];
    setPayInvoiceId(first ? String(first.id) : '');
    setPayAmount(first ? String(first.remaining_debt) : '');
  }, [unpaidData]);

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => nameInputRef.current?.focus(), 250);
  };

  const handleStartEdit = (sup: Supplier) => {
    setEditingSupplier(sup);
    setName(sup.name);
    setPhone(sup.phone);
    setContactPerson(sup.contactPerson || sup.company || '');
    setAddress(sup.address || '');
    setNote(sup.note || '');
    scrollToForm();
  };

  const handleCancelEdit = () => {
    setEditingSupplier(null);
    setName('');
    setPhone('');
    setContactPerson('');
    setAddress('');
    setNote('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentStore) return;
    if (!name.trim() || !phone.trim()) {
      showToast("Nomi va telefon raqamini kiriting", 'error');
      return;
    }

    setSavingSupplier(true);
    try {
      if (editingSupplier) {
        await updateSupplier(editingSupplier.id, {
          name: name.trim(),
          phone: phone.trim(),
          contactPerson: contactPerson.trim() || undefined,
          address: address.trim() || undefined,
          note: note.trim() || undefined,
        });
        setEditingSupplier(null);
      } else {
        await addSupplier({
          storeId: currentStore.id,
          name: name.trim(),
          phone: phone.trim(),
          contactPerson: contactPerson.trim() || undefined,
          address: address.trim() || undefined,
          note: note.trim() || undefined,
        });
      }
      setName('');
      setPhone('');
      setContactPerson('');
      setAddress('');
      setNote('');
      if (hasCustomQuery) void loadFilteredSuppliers();
    } finally {
      setSavingSupplier(false);
    }
  };

  const handleOpenPayModal = (sup: Supplier) => {
    if (!currentStore) return;
    setPayModalSupplier(sup);
    setPayInvoiceId('');
    setPayAmount('');
    reloadUnpaid();
    setPayMethod('cash');
    setPayNote('');
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalSupplier || !payInvoiceId) return;
    const numeric = Number(payAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) return;

    setPaying(true);
    try {
      const ok = await paySupplierDebt(
        payModalSupplier.id,
        numeric,
        payMethod,
        payNote.trim() || undefined,
        Number(payInvoiceId)
      );
      if (ok) {
        setPayModalSupplier(null);
        setPayAmount('');
        setPayNote('');
        if (hasCustomQuery) void loadFilteredSuppliers();
      }
    } finally {
      setPaying(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const ok = await deleteSupplier(deleteTarget.id);
      if (ok) {
        setDeleteTarget(null);
        if (hasCustomQuery) void loadFilteredSuppliers();
      }
    } finally {
      setDeleting(false);
    }
  };

  if (!currentStore) {
    return (
      <AppShell mode="stack" title="Ta'minotchilar">
        <EmptyStateCard
          icon="local_shipping"
          title="Do‘kon topilmadi"
          description="Ta’minotchilarni ko‘rish uchun avval do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      mode="stack"
      title="Ta'minotchilar"
      subtitle={currentStore.name}
      rightAction={
        <button
          type="button"
          onClick={() => {
            handleCancelEdit();
            scrollToForm();
          }}
          className="inline-flex items-center gap-1 px-3.5 h-9 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <span>+ Yangi ta&apos;minotchi</span>
        </button>
      }
    >
      <div className="max-w-5xl mx-auto flex flex-col gap-5 pb-12">
        {(warehouseError || listError) && (
          <ErrorRetryBanner
            message={listError || warehouseError || 'Xatolik yuz berdi'}
            onRetry={() => {
              void refreshWarehouse(currentStore.id);
              if (hasCustomQuery) void loadFilteredSuppliers();
            }}
          />
        )}

        {/* Top Summary KPI Grid */}
        {warehouseLoading && baseStoreSuppliers.length === 0 ? (
          <KpiRowSkeleton count={3} />
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800">
              <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                Jami ta’minotchilar
              </div>
              <div className="mt-1.5 text-xl font-bold text-on-surface dark:text-white tabular-nums">
                {baseStoreSuppliers.length} ta
              </div>
              <div className="mt-1 text-xs text-on-surface-variant dark:text-slate-400">
                {baseStoreSuppliers.filter((s) => s.debtAmount > 0).length} tasida qarz bor
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800">
              <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                Jami yetkazib berilgan
              </div>
              <div className="mt-1.5 text-xl font-bold text-on-surface dark:text-white tabular-nums">
                {formatSum(totalSupplied)} so‘m
              </div>
              <div className="mt-1 text-xs text-on-surface-variant dark:text-slate-400">
                Nakladnoylar bo‘yicha jami
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800">
              <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                Jami ta’minotchilarga qarz
              </div>
              <div
                className={`mt-1.5 text-xl font-bold tabular-nums ${
                  totalDebt > 0 ? 'text-error' : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {formatSum(totalDebt)} so‘m
              </div>
              <div className="mt-1 text-xs text-on-surface-variant dark:text-slate-400">
                Joriy qoldiq qarzdorlik
              </div>
            </div>
          </section>
        )}

        {/* Filter & Search Toolbar */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/30 dark:border-slate-700 self-start">
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'true', label: 'Qarzi bor' },
                { id: 'false', label: 'Qarzsiz' },
              ] as { id: DebtFilter; label: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setDebtFilter(f.id);
                  setPage(1);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  debtFilter === f.id
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative flex items-center w-full sm:max-w-xs">
            <span className="material-symbols-outlined absolute left-3 text-[19px] text-on-surface-variant dark:text-slate-400 pointer-events-none">
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Nomi yoki telefon raqami..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/50 dark:border-slate-700 text-on-surface dark:text-white placeholder:text-on-surface-variant/70 text-sm focus:outline-none focus:border-primary"
            />
          </div>
        </section>

        {/* Main 2-Column Responsive Split on Desktop: List + Create/Edit Form */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Suppliers List */}
          <section
            aria-label="Ta'minotchilar ro'yxati"
            className="lg:col-span-7 flex flex-col gap-3"
          >
            {(warehouseLoading || loadingList) && displayedSuppliers.length === 0 ? (
              <ListRowSkeleton rows={4} />
            ) : displayedSuppliers.length === 0 ? (
              <EmptyStateCard
                icon="local_shipping"
                title="Ta'minotchi topilmadi"
                description="Qidiruvni o‘zgartiring yoki forma orqali yangi ta’minotchi qo‘shing."
              />
            ) : (
              <>
                <div className="bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/40 dark:border-slate-800 rounded-xl divide-y divide-outline-variant/30 dark:divide-slate-800 overflow-hidden">
                  {displayedSuppliers.map((sup) => (
                    <article key={sup.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="text-sm sm:text-base font-bold text-on-surface dark:text-white truncate">
                            {sup.name}
                          </h2>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-on-surface-variant dark:text-slate-400">
                            <a
                              href={`tel:${(sup.phone || '').replace(/\s+/g, '')}`}
                              className="text-primary font-semibold hover:underline tabular-nums"
                            >
                              {sup.phone}
                            </a>
                            {sup.contactPerson && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Mas’ul: {sup.contactPerson}</span>
                              </>
                            )}
                            {sup.address && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{sup.address}</span>
                              </>
                            )}
                            {sup.lastDeliveryLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Oxirgi kirim: {sup.lastDeliveryLabel}</span>
                              </>
                            )}
                          </div>
                          {sup.note && (
                            <p className="mt-1 text-xs text-on-surface-variant dark:text-slate-400">
                              {sup.note}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="Tahrirlash"
                            onClick={() => handleStartEdit(sup)}
                            className="w-9 h-9 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-low dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[19px]">edit</span>
                          </button>
                          <button
                            type="button"
                            aria-label="O‘chirish"
                            onClick={() => setDeleteTarget(sup)}
                            className="w-9 h-9 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/50 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[19px]">delete</span>
                          </button>
                        </div>
                      </div>

                      {sup.reconciliationRequired && (
                        <div className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
                          <span className="material-symbols-outlined text-[15px]">warning</span>
                          <span>
                            To‘langan summa va nakladnoylar qoldig‘ida tafovut bor (farq:{' '}
                            {formatSum(sup.debtReconciliationDifference ?? 0)} so‘m)
                          </span>
                        </div>
                      )}

                      <div className="pt-2.5 border-t border-outline-variant/30 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2 text-on-surface-variant dark:text-slate-400 tabular-nums">
                          <span>
                            Yetkazilgan:{' '}
                            <strong className="text-on-surface dark:text-white">
                              {formatSum(sup.totalSuppliedAmount ?? 0)}
                            </strong>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            To‘langan:{' '}
                            <strong className="text-emerald-700 dark:text-emerald-400">
                              {sup.totalPaidAmount !== null && sup.totalPaidAmount !== undefined
                                ? formatSum(sup.totalPaidAmount)
                                : formatSum(sup.recordedInvoicePaidAmount ?? 0)}
                            </strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {sup.debtAmount > 0 ? (
                            <>
                              <span className="font-bold text-error tabular-nums">
                                Qarz: {formatSum(sup.debtAmount)} so‘m
                              </span>
                              <button
                                type="button"
                                onClick={() => handleOpenPayModal(sup)}
                                className="h-8 px-3 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors cursor-pointer"
                              >
                                To&apos;lash
                              </button>
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                              <span className="material-symbols-outlined text-[15px]">
                                check_circle
                              </span>
                              <span>Qarzi yo‘q</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                {serverPagination && serverPagination.total_pages > 1 && (
                  <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                    <span className="text-on-surface-variant dark:text-slate-400 tabular-nums">
                      Sahifa {serverPagination.current_page} / {serverPagination.total_pages}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={serverPagination.current_page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="h-9 px-3 rounded-lg border border-outline-variant/60 dark:border-slate-700 font-semibold disabled:opacity-40 cursor-pointer"
                      >
                        Oldingi
                      </button>
                      <button
                        type="button"
                        disabled={!serverPagination.has_next}
                        onClick={() => setPage((p) => p + 1)}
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

          {/* Create / Edit Supplier Form */}
          <section
            ref={formSectionRef}
            aria-label="Ta'minotchi formasi"
            className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/40 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4 lg:sticky lg:top-20"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                {editingSupplier
                  ? "Ta'minotchini tahrirlash"
                  : "Yangi ta'minotchi qo'shish"}
              </h2>
              {editingSupplier && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="text-xs font-semibold text-outline hover:text-on-surface cursor-pointer"
                >
                  Bekor qilish
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label
                  htmlFor="supplier-name"
                  className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1"
                >
                  Ta&apos;minotchi nomi *
                </label>
                <input
                  ref={nameInputRef}
                  id="supplier-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Masalan: Baraka Distrib"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="supplier-phone"
                  className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1"
                >
                  Telefon raqami *
                </label>
                <input
                  id="supplier-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+998 90 123 45 67"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="supplier-contact"
                  className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1"
                >
                  Mas&apos;ul shaxs
                </label>
                <input
                  id="supplier-contact"
                  type="text"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  placeholder="Masalan: Sardor"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="supplier-address"
                  className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1"
                >
                  Manzil
                </label>
                <input
                  id="supplier-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Toshkent, Chilonzor..."
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label
                  htmlFor="supplier-note"
                  className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1"
                >
                  Izoh
                </label>
                <textarea
                  id="supplier-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Qo‘shimcha eslatma..."
                  className="w-full p-3 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={savingSupplier}
                className="w-full h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[19px]">check</span>
                <span>
                  {savingSupplier
                    ? 'Saqlanmoqda...'
                    : editingSupplier
                    ? "O'zgarishlarni saqlash"
                    : "Ta'minotchini saqlash"}
                </span>
              </button>
            </form>
          </section>
        </div>
      </div>

      {/* Debt Payment Modal */}
      {payModalSupplier && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handlePaySubmit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Ta&apos;minotchiga qarz to&apos;lash
              </h3>
              <button
                type="button"
                onClick={() => setPayModalSupplier(null)}
                className="w-9 h-9 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs space-y-1">
              <div className="font-bold text-sm text-on-surface dark:text-white">
                {payModalSupplier.name}
              </div>
              <div className="text-error font-semibold tabular-nums">
                Jami qarz: {formatSum(payModalSupplier.debtAmount)} so‘m
              </div>
            </div>

            {unpaidInvoicesForModalSupplier.length > 0 ? (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300">
                    Qarzdor nakladnoy *
                  </label>
                  {payInvoiceId && (
                    <button
                      type="button"
                      onClick={() => setInspectInvoiceId(Number(payInvoiceId))}
                      className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      Nakladnoyni ko‘rish
                    </button>
                  )}
                </div>
                <select
                  value={payInvoiceId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setPayInvoiceId(nextId);
                    const inv = unpaidInvoicesForModalSupplier.find((x) => String(x.id) === nextId);
                    if (inv) setPayAmount(String(inv.remaining_debt));
                  }}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-xs sm:text-sm font-semibold focus:outline-none focus:border-primary"
                >
                  {unpaidInvoicesForModalSupplier.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoice_number} — Qarz: {formatSum(inv.remaining_debt)} so‘m (
                      {formatDateShort(inv.received_at)})
                    </option>
                  ))}
                </select>
              </div>
            ) : unpaidLoading ? (
              <div className="p-3 text-xs text-outline">Qarzdor nakladnoylar yuklanmoqda...</div>
            ) : unpaidError ? (
              <ErrorRetryBanner message={unpaidError} onRetry={reloadUnpaid} />
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200">
                Ushbu ta’minotchining ochiq qarzdor nakladnoyi ro‘yxatda topilmadi. To‘lov faqat
                nakladnoy asosida qabul qilinadi.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Summa (so‘m) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  step="any"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm font-bold tabular-nums focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">To‘lov usuli *</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as WarehousePaymentMethod)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm font-semibold focus:outline-none focus:border-primary"
                >
                  {PAYMENT_METHOD_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold block mb-1">Izoh (ixtiyoriy)</label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Masalan: Qarz yopilishi"
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm focus:outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPayModalSupplier(null)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={paying || !payInvoiceId}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {paying ? 'Yuborilmoqda...' : 'To‘lovni tasdiqlash'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Supplier Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-error-container text-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">delete</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Ta&apos;minotchini o&apos;chirasizmi?
                </h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  {deleteTarget.name} ta&apos;minotchilar ro&apos;yxatidan olib tashlanadi.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-sm font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="h-11 rounded-xl bg-error text-on-error text-sm font-bold disabled:opacity-50 cursor-pointer"
              >
                {deleting ? 'O‘chirilmoqda...' : 'O‘chirish'}
              </button>
            </div>
          </div>
        </div>
      )}

      <InvoiceDetailModal
        storeId={currentStore.id}
        invoiceId={inspectInvoiceId}
        onClose={() => setInspectInvoiceId(null)}
        onPaymentSuccess={() => {
          void refreshWarehouse(currentStore.id);
          if (hasCustomQuery) void loadFilteredSuppliers();
        }}
      />
    </AppShell>
  );
};
