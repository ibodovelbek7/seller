import React, { useMemo, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { Supplier } from '../types';

export const SuppliersScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    suppliers,
    addSupplier,
    updateSupplier,
    paySupplierDebt,
    showToast,
  } = useApp();

  const currentStore = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [search, setSearch] = useState('');
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [company, setCompany] = useState('');

  const [payModalSupplier, setPayModalSupplier] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState('');

  const formSectionRef = useRef<HTMLElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const storeSuppliers = useMemo(
    () => suppliers.filter((s) => s.storeId === currentStore.id),
    [suppliers, currentStore.id]
  );

  const totalDebt = useMemo(
    () => storeSuppliers.reduce((acc, s) => acc + s.debtAmount, 0),
    [storeSuppliers]
  );

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return storeSuppliers;
    return storeSuppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        (s.company || '').toLowerCase().includes(q)
    );
  }, [storeSuppliers, search]);

  const scrollToForm = () => {
    formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => nameInputRef.current?.focus(), 250);
  };

  const handleStartEdit = (sup: Supplier) => {
    setEditingSupplier(sup);
    setName(sup.name);
    setPhone(sup.phone);
    setCompany(sup.company || '');
    scrollToForm();
  };

  const handleCancelEdit = () => {
    setEditingSupplier(null);
    setName('');
    setPhone('');
    setCompany('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      showToast("Ism va telefon raqamini kiriting", 'error');
      return;
    }

    if (editingSupplier) {
      updateSupplier(editingSupplier.id, {
        name: name.trim(),
        phone: phone.trim(),
        company: company.trim() || undefined,
      });
      setEditingSupplier(null);
    } else {
      addSupplier({
        storeId: currentStore.id,
        name: name.trim(),
        phone: phone.trim(),
        company: company.trim() || undefined,
      });
    }
    setName('');
    setPhone('');
    setCompany('');
  };

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalSupplier) return;
    const numeric = Number(payAmount.replace(/\D/g, ''));
    if (!numeric || numeric <= 0) return;
    paySupplierDebt(payModalSupplier.id, numeric);
    setPayModalSupplier(null);
    setPayAmount('');
  };

  return (
    <AppShell
      mode="stack"
      title="Ta'minotchilar"
      rightAction={
        <button
          type="button"
          onClick={() => {
            handleCancelEdit();
            scrollToForm();
          }}
          className="inline-flex items-center gap-1 px-3.5 h-9 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold active:scale-95 transition-all cursor-pointer"
        >
          <span>+ Qo&apos;shish</span>
        </button>
      }
    >
      <div className="max-w-2xl mx-auto flex flex-col gap-4 pb-10">
        {/* Top Summary Banner */}
        <section
          aria-label="Umumiy qarz ma'lumoti"
          className="w-full rounded-xl bg-error-container/60 dark:bg-red-950/40 border border-error/20 px-4 py-3.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-error/10 text-error flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined">account_balance_wallet</span>
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-on-error-container/80 dark:text-red-200">
                Jami ta&apos;minotchilarga qarz ({currentStore.branchId}):
              </span>
              <span className="text-xl font-bold text-on-error-container dark:text-red-100 tabular-nums">
                {formatSum(totalDebt)} UZS
              </span>
            </div>
          </div>
        </section>

        {/* Search Bar */}
        <section aria-label="Qidiruv" className="w-full">
          <div className="relative flex items-center">
            <span className="material-symbols-outlined absolute left-3.5 text-on-surface-variant dark:text-slate-400 pointer-events-none">
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ism yoki telefon raqam bo'yicha qidirish..."
              className="w-full h-12 pl-11 pr-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/60 dark:border-slate-700 text-on-surface dark:text-white placeholder:text-on-surface-variant/70 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
            />
          </div>
        </section>

        {/* Distributors List */}
        <section aria-label="Ta'minotchilar ro'yxati" className="flex flex-col gap-3">
          {filteredSuppliers.length === 0 ? (
            <div className="bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/40 dark:border-slate-800 rounded-xl p-8 text-center">
              <span className="material-symbols-outlined text-[32px] text-outline">
                local_shipping
              </span>
              <p className="text-sm font-bold text-on-surface dark:text-white mt-2">
                Ta&apos;minotchi topilmadi
              </p>
              <p className="text-xs text-outline mt-1">
                Quyidagi forma orqali yangi ta&apos;minotchi qo&apos;shing.
              </p>
            </div>
          ) : (
            filteredSuppliers.map((sup) => (
              <article
                key={sup.id}
                className="bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/50 dark:border-slate-800 rounded-xl p-4 shadow-sm flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <h2 className="text-base font-bold text-on-surface dark:text-white truncate">
                      {sup.name}
                    </h2>
                    {sup.company && (
                      <p className="text-xs text-on-surface-variant dark:text-slate-400 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[16px]">business</span>
                        <span>Kompaniya: {sup.company}</span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Tahrirlash"
                    onClick={() => handleStartEdit(sup)}
                    className="w-10 h-10 -mt-1 -mr-1 flex items-center justify-center rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-low dark:hover:bg-slate-800 active:scale-95 transition-transform cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">edit</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-on-surface-variant dark:text-slate-400 text-xs">
                  <a
                    href={`tel:${(sup.phone || '').replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 hover:text-primary"
                  >
                    <span className="material-symbols-outlined text-[16px] text-primary">
                      call
                    </span>
                    <span>Tel: {sup.phone}</span>
                  </a>
                  {sup.lastDeliveryLabel && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]">
                        local_shipping
                      </span>
                      <span>Oxirgi yetkazish: {sup.lastDeliveryLabel}</span>
                    </span>
                  )}
                </div>

                <div className="pt-2.5 border-t border-outline-variant/40 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                    {sup.debtAmount > 0 ? 'Qarz (Farq):' : 'Qarz:'}
                  </span>
                  <div className="flex items-center gap-2">
                    {sup.debtAmount > 0 ? (
                      <>
                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-error-container text-on-error-container text-xs font-bold tabular-nums">
                          {formatSum(sup.debtAmount)} UZS
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPayModalSupplier(sup);
                            setPayAmount(String(sup.debtAmount));
                          }}
                          className="px-2.5 py-1 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container active:scale-95 transition-all cursor-pointer"
                        >
                          To&apos;lash
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary-container text-on-secondary-container text-xs font-semibold">
                        <span className="material-symbols-outlined text-[15px]">check_circle</span>
                        <span>0 UZS (To&apos;langan)</span>
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </section>

        {/* Inline Quick Create / Edit Card */}
        <section
          ref={formSectionRef}
          aria-label="Yangi ta'minotchi qo'shish"
          className="mt-2 bg-surface-container-lowest dark:bg-slate-900 border border-outline-variant/70 dark:border-slate-800 rounded-xl p-4 shadow-md flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-secondary-container text-on-secondary-container flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">
                  {editingSupplier ? 'edit' : 'person_add'}
                </span>
              </div>
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                {editingSupplier
                  ? "Ta'minotchini tahrirlash"
                  : "Yangi ta'minotchi qo'shish"}
              </h2>
            </div>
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

          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="supplier-name"
                className="text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                Ismi / Laqabi (masalan: Colachi Sardor)
              </label>
              <input
                ref={nameInputRef}
                id="supplier-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ismi / Laqabi (masalan: Colachi Sardor)"
                className="w-full h-12 px-4 rounded-lg bg-surface-container-lowest dark:bg-slate-800 border border-outline-variant dark:border-slate-700 text-on-surface dark:text-white placeholder:text-on-surface-variant/60 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="supplier-phone"
                className="text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                Telefon raqami (+998...)
              </label>
              <input
                id="supplier-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Telefon raqami (+998...)"
                className="w-full h-12 px-4 rounded-lg bg-surface-container-lowest dark:bg-slate-800 border border-outline-variant dark:border-slate-700 text-on-surface dark:text-white placeholder:text-on-surface-variant/60 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="supplier-company"
                className="text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                Kompaniya nomi
              </label>
              <input
                id="supplier-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Kompaniya nomi"
                className="w-full h-12 px-4 rounded-lg bg-surface-container-lowest dark:bg-slate-800 border border-outline-variant dark:border-slate-700 text-on-surface dark:text-white placeholder:text-on-surface-variant/60 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
              />
            </div>

            <button
              type="submit"
              className="mt-1 w-full h-12 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">check</span>
              <span>
                {editingSupplier ? "O'zgarishlarni saqlash" : "Ta'minotchini saqlash"}
              </span>
            </button>
          </form>
        </section>
      </div>

      {/* Debt Payment Modal */}
      {payModalSupplier && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handlePaySubmit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Ta&apos;minotchiga qarz to&apos;lash
              </h3>
              <button
                type="button"
                onClick={() => setPayModalSupplier(null)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs">
              <div className="font-bold text-on-surface dark:text-white">
                {payModalSupplier.name}
              </div>
              <div className="text-error font-semibold mt-0.5 tabular-nums">
                Joriy qarz: {formatSum(payModalSupplier.debtAmount)} UZS
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                To&apos;lanayotgan summa (UZS) *
              </label>
              <input
                type="number"
                required
                min={1}
                max={payModalSupplier.debtAmount}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full h-12 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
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
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                To&apos;lovni tasdiqlash
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
