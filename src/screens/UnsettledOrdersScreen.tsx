import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { UnsettledOrder } from '../types';

type UnsettledFilter = 'all' | 'delivered' | 'accepted' | 'high';

export const UnsettledOrdersScreen: React.FC = () => {
  const { stores, selectedStoreId, unsettledOrders, goBack, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<UnsettledFilter>('all');

  const storeOrders = useMemo(
    () => unsettledOrders.filter((o) => o.storeId === store.id),
    [unsettledOrders, store.id]
  );

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = storeOrders.filter((o) => {
      if (filter === 'delivered' && o.status !== 'delivered') return false;
      if (filter === 'accepted' && o.status !== 'accepted' && o.status !== 'delivering') {
        return false;
      }
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q)
      );
    });
    if (filter === 'high') {
      list = [...list].sort((a, b) => b.netAmount - a.netAmount);
    }
    return list;
  }, [storeOrders, filter, query]);

  const grossTotal = storeOrders.reduce((acc, o) => acc + o.grossAmount, 0);
  const commissionTotal = storeOrders.reduce((acc, o) => acc + o.commissionAmount, 0);
  const logisticsTotal = storeOrders.reduce((acc, o) => acc + o.logisticsFee, 0);
  const netTotal = storeOrders.reduce((acc, o) => acc + o.netAmount, 0);

  const deliveredCount = storeOrders.filter((o) => o.status === 'delivered').length;
  const acceptedCount = storeOrders.filter(
    (o) => o.status === 'accepted' || o.status === 'delivering'
  ).length;

  const statusBadge = (status: UnsettledOrder['status']) => {
    if (status === 'delivered') {
      return {
        label: 'Yetkazildi',
        cls: 'bg-[#ECFDF5] text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300',
      };
    }
    if (status === 'delivering') {
      return {
        label: 'Yetkazilmoqda',
        cls: 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-300',
      };
    }
    return {
      label: 'Mijoz qabul qildi',
      cls: 'bg-secondary-container text-on-secondary-container',
    };
  };

  const handleDownloadCsv = () => {
    const header = 'Buyurtma,Sana,Mijoz,Holat,Brutto,Komissiya,Sof Tushum\n';
    const rows = filteredOrders
      .map(
        (o) =>
          `${o.orderNumber},"${o.dateLabel}","${o.customerName}",${o.status},${o.grossAmount},${o.commissionAmount},${o.netAmount}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kutilayotgan-buyurtmalar-${store.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Sverka hisoboti yuklab olindi', 'download');
  };

  return (
    <AppShell
      mode="stack"
      title="Kutilayotgan Buyurtmalar"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
          {storeOrders.length} ta
        </span>
      }
    >
      <div className="flex flex-col gap-4 pb-10 max-w-3xl mx-auto">
        {/* Payout Hero / Operational Summary */}
        <div className="bg-gradient-to-br from-[#FEF3C7] to-[#FDE68A] text-[#78350F] rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="absolute -right-4 -bottom-6 opacity-15 pointer-events-none select-none text-[#B45309]">
            <span className="material-symbols-outlined material-symbols-filled text-[120px]">
              account_balance_wallet
            </span>
          </div>

          <div className="relative z-10 flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#B45309] animate-pulse" />
                <span className="text-[11px] uppercase tracking-wider text-[#92400E] font-bold">
                  Mablag‘lar holati
                </span>
              </div>
              <span className="bg-[#FFFBEB] text-[#B45309] text-[11px] px-2.5 py-0.5 rounded-full font-bold shadow-xs">
                Yig‘ilmoqda
              </span>
            </div>

            <p className="text-xs font-semibold text-[#78350F] mt-1">
              {store.name} · Platformadan kutilayotgan tushum
            </p>
            <div className="text-3xl font-bold text-[#78350F] tracking-tight tabular-nums">
              {formatSum(netTotal || store.pendingSettlement)}{' '}
              <span className="text-base font-semibold text-[#92400E]">so‘m</span>
            </div>
            <p className="text-xs text-[#92400E]">
              {storeOrders.length} ta yakunlangan buyurtma • Hisob-kitob davri: Joriy hafta
            </p>

            <div className="mt-2 bg-white/90 backdrop-blur-sm rounded-xl p-3 flex items-center gap-3 shadow-xs">
              <div className="w-8 h-8 rounded-full bg-[#FEF3C7] flex items-center justify-center text-[#B45309] shrink-0">
                <span className="material-symbols-outlined text-[18px]">event_repeat</span>
              </div>
              <div className="min-w-0">
                <span className="text-[10px] text-[#92400E] block uppercase tracking-wider font-semibold">
                  Rejalashtirilgan o‘tkazma
                </span>
                <span className="text-xs text-[#78350F] font-bold truncate block">
                  Dushanba, soat 12:00 gacha
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Search & Horizontal Chip Filters */}
        <div className="flex flex-col gap-2.5">
          <div className="relative w-full">
            <span className="material-symbols-outlined text-[20px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buyurtma ID (#OK-...) yoki mijoz..."
              className="w-full h-12 pl-11 pr-4 bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white text-sm rounded-xl shadow-sm border border-surface-container/60 dark:border-slate-800 outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {(
              [
                { key: 'all', label: `Barchasi (${storeOrders.length})` },
                { key: 'delivered', label: `Yetkazildi (${deliveredCount})` },
                { key: 'accepted', label: `Qabul/Yo‘lda (${acceptedCount})` },
                { key: 'high', label: 'Yuqori summa', icon: 'arrow_downward' },
              ] as { key: UnsettledFilter; label: string; icon?: string }[]
            ).map((chip) => {
              const active = filter === chip.key;
              return (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => setFilter(chip.key)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1 cursor-pointer transition-all ${
                    active
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 shadow-xs'
                  }`}
                >
                  {chip.icon && (
                    <span className="material-symbols-outlined text-[15px]">{chip.icon}</span>
                  )}
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Financial Flow Breakdown Bento Grid */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-on-surface dark:text-white">
              Kirim va ushlanmalar balansi
            </span>
            <span className="text-xs text-primary font-semibold">Tafsiliy audit</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="bg-surface-container-low dark:bg-slate-800 rounded-xl p-2.5 flex flex-col">
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                Brutto summa
              </span>
              <span className="text-sm font-bold text-on-surface dark:text-white mt-1 tabular-nums">
                {formatSum(grossTotal)}
              </span>
              <span className="text-[10px] text-outline">so‘m</span>
            </div>
            <div className="bg-surface-container-low dark:bg-slate-800 rounded-xl p-2.5 flex flex-col">
              <span className="text-[11px] font-semibold text-[#B45309]">Komissiya (10%)</span>
              <span className="text-sm font-bold text-error mt-1 tabular-nums">
                -{formatSum(commissionTotal)}
              </span>
              <span className="text-[10px] text-outline">so‘m</span>
            </div>
            <div className="bg-surface-container-low dark:bg-slate-800 rounded-xl p-2.5 flex flex-col">
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                Logistika
              </span>
              <span className="text-sm font-bold text-error mt-1 tabular-nums">
                -{formatSum(logisticsTotal)}
              </span>
              <span className="text-[10px] text-outline">so‘m</span>
            </div>
          </div>

          <div className="bg-secondary-container/50 dark:bg-emerald-950/50 rounded-xl p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined material-symbols-filled text-secondary text-[20px]">
                payments
              </span>
              <span className="text-xs font-semibold text-on-secondary-container dark:text-emerald-300">
                Do‘konga o‘tuvchi netto:
              </span>
            </div>
            <span className="text-base font-bold text-primary dark:text-emerald-400 tabular-nums">
              {formatSum(netTotal)} so‘m
            </span>
          </div>
        </div>

        {/* Unsettled Orders List */}
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-on-surface dark:text-white">
              Buyurtmalar ro‘yxati ({filteredOrders.length})
            </h2>
            <span className="text-xs text-outline">Real vaqt rejimida</span>
          </div>

          {filteredOrders.map((order) => {
            const badge = statusBadge(order.status);
            return (
              <div
                key={order.id}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-on-surface dark:text-white">
                        {order.orderNumber}
                      </span>
                      <span className="text-outline">•</span>
                      <span className="text-xs text-outline">{order.dateLabel}</span>
                    </div>
                    <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                      Mijoz:{' '}
                      <span className="font-semibold text-on-surface dark:text-white">
                        {order.customerName}
                      </span>
                    </p>
                  </div>
                  <span className={`text-[11px] px-2.5 py-1 rounded-full font-semibold shrink-0 ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>

                <div className="bg-surface-container-low dark:bg-slate-800 rounded-xl p-3 flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-outline">Buyurtma</span>
                    <span className="text-xs font-semibold text-on-surface dark:text-white tabular-nums">
                      {formatSum(order.grossAmount)} so‘m
                    </span>
                  </div>
                  <div className="flex flex-col items-center">
                    <span className="text-[10px] text-outline">Komissiya</span>
                    <span className="text-xs font-medium text-error tabular-nums">
                      -{formatSum(order.commissionAmount)} so‘m
                    </span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-[10px] text-outline">Sof tushum</span>
                    <span className="text-sm font-bold text-primary dark:text-emerald-400 tabular-nums">
                      {formatSum(order.netAmount)} so‘m
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  <div
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                      order.auditStatus === 'audit'
                        ? 'text-[#4338CA] bg-[#EEF2FF] dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'text-[#B45309] bg-[#FEF3C7] dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">
                      {order.auditStatus === 'audit' ? 'verified_user' : 'schedule'}
                    </span>
                    <span>{order.scheduledPayoutLabel}</span>
                  </div>
                  <span className="text-[11px] text-outline font-medium">
                    Hisob-kitob navbatida
                  </span>
                </div>
              </div>
            );
          })}

          {filteredOrders.length === 0 && (
            <div className="p-8 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 text-center text-xs text-outline">
              Ushbu filtr bo‘yicha kutilayotgan buyurtmalar topilmadi.
            </div>
          )}
        </div>

        {/* Payout Protection & Guarantee Note */}
        <div className="bg-surface-container-low dark:bg-slate-800/80 rounded-2xl p-4 flex gap-3 items-start">
          <div className="w-9 h-9 rounded-full bg-secondary-container flex items-center justify-center text-secondary shrink-0 mt-0.5">
            <span className="material-symbols-outlined material-symbols-filled text-[20px]">
              security
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-bold text-on-surface dark:text-white">
              Kafolatlangan o‘tkazma qoidasi
            </span>
            <p className="text-xs text-on-surface-variant dark:text-slate-400 leading-relaxed">
              Mijoz to‘lovi OlibKel tomonidan xavfsiz qabul qilingan. Mahsulot mijozga
              yetkazilgan va da&apos;vo muddati (24 soat) o‘tgach, ushbu buyurtmalar avtomatik
              tarzda eng yaqin dushanba kungi to‘lov paketiga qo‘shiladi.
            </p>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="w-full h-12 bg-primary hover:bg-primary-container text-on-primary text-sm font-bold rounded-xl shadow-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">download</span>
            <span>Sverka hisobotini yuklab olish (.csv)</span>
          </button>
          <button
            type="button"
            onClick={goBack}
            className="w-full h-12 bg-surface-container-lowest dark:bg-slate-900 hover:bg-surface-container text-on-surface dark:text-white border border-surface-container/60 dark:border-slate-800 text-sm font-semibold rounded-xl shadow-xs flex items-center justify-center gap-2 active:scale-[0.98] transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            <span>Moliya bosh sahifasiga qaytish</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
