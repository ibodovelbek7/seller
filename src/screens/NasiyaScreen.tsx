import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { NasiyaPayment, NasiyaRecord } from '../types';

type FilterTab = 'all' | 'overdue' | 'active' | 'closed';

export const NasiyaScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    nasiyaRecords,
    addNasiyaRecord,
    recordNasiyaPayment,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeRecords = useMemo(
    () => nasiyaRecords.filter((r) => r.storeId === store.id),
    [nasiyaRecords, store.id]
  );

  const [tab, setTab] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [payTarget, setPayTarget] = useState<NasiyaRecord | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<NasiyaPayment['method']>('Naqd');
  const [payNote, setPayNote] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('+998 90 ');
  const [newAmount, setNewAmount] = useState('');
  const [newDue, setNewDue] = useState('05-Noyabr');
  const [newItemsNote, setNewItemsNote] = useState('');

  const stats = useMemo(() => {
    let totalRemaining = 0;
    let overdueRemaining = 0;
    let collectedTotal = 0;
    storeRecords.forEach((r) => {
      const rem = Math.max(0, r.totalDebt - r.paidAmount);
      totalRemaining += rem;
      collectedTotal += r.paidAmount;
      if (r.status === 'overdue' && rem > 0) overdueRemaining += rem;
    });
    return { totalRemaining, overdueRemaining, collectedTotal };
  }, [storeRecords]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return storeRecords.filter((r) => {
      if (tab !== 'all' && r.status !== tab) return false;
      if (q) {
        const hit =
          r.customerName.toLowerCase().includes(q) ||
          r.customerPhone.toLowerCase().includes(q) ||
          r.itemsNote.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [storeRecords, tab, search]);

  const openPayModal = (rec: NasiyaRecord) => {
    const remaining = Math.max(0, rec.totalDebt - rec.paidAmount);
    setPayTarget(rec);
    setPayAmount(String(remaining));
    setPayMethod('Naqd');
    setPayNote('');
  };

  const handleConfirmPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const numeric = Number(payAmount.replace(/\D/g, ''));
    if (!numeric || numeric <= 0) return;
    recordNasiyaPayment(payTarget.id, numeric, payMethod, payNote.trim() || undefined);
    setPayTarget(null);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(newAmount.replace(/\D/g, ''));
    if (!newName.trim() || !numeric || numeric <= 0) return;
    addNasiyaRecord({
      storeId: store.id,
      customerName: newName.trim(),
      customerPhone: newPhone.trim() || '+998 90 000 00 00',
      totalDebt: numeric,
      dueDate: newDue.trim() || '7 kun ichida',
      itemsNote: newItemsNote.trim() || 'Do‘kon mahsulotlari bo‘yicha nasiya',
    });
    setCreateOpen(false);
    setNewName('');
    setNewPhone('+998 90 ');
    setNewAmount('');
    setNewItemsNote('');
  };

  return (
    <AppShell
      mode="stack"
      title="Nasiya va Qarzlar"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-3 h-9 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer shadow-xs"
        >
          <span className="material-symbols-outlined text-[17px]">add</span>
          <span className="hidden sm:inline">Yangi nasiya</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-12">
        {/* Hero Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-gradient-to-br from-primary to-primary-container text-on-primary p-4 rounded-2xl shadow-sm">
            <span className="text-[11px] uppercase tracking-wider font-semibold text-on-primary/80">
              Jami faol nasiya
            </span>
            <div className="text-2xl font-bold mt-1 tabular-nums">
              {formatSum(stats.totalRemaining)} <span className="text-xs font-normal">so‘m</span>
            </div>
            <span className="text-xs text-on-primary/85 mt-1 block">{store.name}</span>
          </div>

          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">Muddati o‘tgan qarzlar</span>
            <div className="text-2xl font-bold text-error mt-1 tabular-nums">
              {formatSum(stats.overdueRemaining)} <span className="text-xs font-normal">so‘m</span>
            </div>
            <span className="text-[11px] text-error font-semibold mt-1 block">
              {storeRecords.filter((r) => r.status === 'overdue').length} ta mijoz kechikmoqda
            </span>
          </div>

          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">Undirilgan summa</span>
            <div className="text-2xl font-bold text-primary dark:text-emerald-400 mt-1 tabular-nums">
              {formatSum(stats.collectedTotal)} <span className="text-xs font-normal">so‘m</span>
            </div>
            <span className="text-[11px] text-outline mt-1 block">
              {storeRecords.filter((r) => r.status === 'closed').length} ta to‘liq yopilgan
            </span>
          </div>
        </div>

        {/* Search & Filter Chips */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Mijoz ismi yoki telefon raqami..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'overdue', label: 'Muddati o‘tgan' },
                { id: 'active', label: 'Faol' },
                { id: 'closed', label: 'Yopilgan' },
              ] as { id: FilterTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Debtors List */}
        {filtered.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center space-y-2 border border-surface-container/60 dark:border-slate-800">
            <span className="material-symbols-outlined text-[36px] text-outline">credit_score</span>
            <h3 className="text-sm font-bold">Qarzdorlar topilmadi</h3>
            <p className="text-xs text-outline">
              Tanlangan filtr bo‘yicha nasiya yozuvlari mavjud emas.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filtered.map((rec) => {
              const remaining = Math.max(0, rec.totalDebt - rec.paidAmount);
              const pct = rec.totalDebt > 0 ? Math.round((rec.paidAmount / rec.totalDebt) * 100) : 100;
              const isExpanded = expandedId === rec.id;

              return (
                <div
                  key={rec.id}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-base font-bold text-on-surface dark:text-white">
                            {rec.customerName}
                          </h4>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              rec.status === 'overdue'
                                ? 'bg-error-container text-error'
                                : rec.status === 'closed'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : 'bg-secondary-container text-on-secondary-container'
                            }`}
                          >
                            {rec.status === 'overdue'
                              ? 'Muddati o‘tgan'
                              : rec.status === 'closed'
                              ? 'Yopilgan'
                              : 'Faol'}
                          </span>
                        </div>
                        <a
                          href={`tel:${rec.customerPhone.replace(/\s/g, '')}`}
                          className="text-xs text-primary font-semibold inline-flex items-center gap-1 mt-0.5"
                        >
                          <span className="material-symbols-outlined text-[14px]">call</span>
                          {rec.customerPhone}
                        </a>
                      </div>

                      <div className="text-right">
                        <div className="text-[11px] text-outline">Muddat: {rec.dueDate}</div>
                        <div className="text-base font-bold text-on-surface dark:text-white tabular-nums">
                          {formatSum(remaining)} so‘m
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-on-surface-variant dark:text-slate-300 bg-surface-container-low dark:bg-slate-800 p-2.5 rounded-xl">
                      {rec.itemsNote}
                    </p>

                    {/* Progress bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-outline">
                        <span>To‘langan: {formatSum(rec.paidAmount)} so‘m ({pct}%)</span>
                        <span>Jami: {formatSum(rec.totalDebt)} so‘m</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            rec.status === 'overdue' ? 'bg-error' : 'bg-primary'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2">
                      {remaining > 0 && (
                        <button
                          type="button"
                          onClick={() => openPayModal(rec)}
                          className="flex-1 h-10 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[17px]">payments</span>
                          <span>To‘lov qabul qilish</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : rec.id)}
                        className="h-10 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>Tarix ({rec.payments.length})</span>
                        <span className="material-symbols-outlined text-[16px]">
                          {isExpanded ? 'expand_less' : 'expand_more'}
                        </span>
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 space-y-1.5">
                        {rec.payments.length === 0 ? (
                          <div className="text-xs text-outline">Hali to‘lov kiritilmagan</div>
                        ) : (
                          rec.payments.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between text-xs border-b last:border-0 border-surface-container dark:border-slate-700 pb-1 last:pb-0"
                            >
                              <div>
                                <span className="font-semibold">{p.method}</span>
                                <span className="text-outline"> · {p.dateLabel}</span>
                              </div>
                              <span className="font-bold text-primary tabular-nums">
                                +{formatSum(p.amount)} so‘m
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mobile Bottom Create Button */}
      <div className="fixed bottom-4 inset-x-4 lg:hidden z-30">
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="w-full h-12 rounded-xl bg-primary text-on-primary font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">add_card</span>
          <span>Yangi nasiya yozish</span>
        </button>
      </div>

      {/* Payment Modal */}
      {payTarget && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleConfirmPayment}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase text-primary">
                  Nasiya to‘lovini qabul qilish
                </span>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  {payTarget.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between text-xs">
              <span className="text-outline">Qolgan qarz:</span>
              <span className="font-bold text-error tabular-nums">
                {formatSum(Math.max(0, payTarget.totalDebt - payTarget.paidAmount))} so‘m
              </span>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">To‘lov summasi (so‘m)</label>
                <input
                  type="number"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">To‘lov usuli</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Naqd', 'Karta', 'Click/Payme'] as NasiyaPayment['method'][]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`h-10 rounded-xl text-xs font-semibold cursor-pointer ${
                        payMethod === m
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container dark:bg-slate-800'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">Izoh (ixtiyoriy)</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Masalan: Qisman to‘lov"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Tasdiqlash
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Nasiya Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Yangi nasiya yozish ({store.name})
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Mijoz F.I.Sh *</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Masalan: Rustamjon Alimov"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-semibold block mb-1">Telefon</label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Qaytarish muddati</label>
                  <input
                    type="text"
                    value={newDue}
                    onChange={(e) => setNewDue(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Qarz summasi (so‘m) *</label>
                <input
                  type="number"
                  required
                  value={newAmount}
                  onChange={(e) => setNewAmount(e.target.value)}
                  placeholder="500000"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Tovarlar / Izoh</label>
                <textarea
                  rows={2}
                  value={newItemsNote}
                  onChange={(e) => setNewItemsNote(e.target.value)}
                  placeholder="Nasiyaga berilgan mahsulotlar ro‘yxati..."
                  className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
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
