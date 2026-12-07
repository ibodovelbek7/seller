import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { PosTransaction } from '../types';

type PeriodChip = 'today' | 'yesterday' | 'week' | 'all';
type ChannelFilter = 'all' | 'cash' | 'card' | 'nasiya' | 'refund';

export const PosHistoryScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    posTransactions,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [period, setPeriod] = useState<PeriodChip>('today');
  const [channel, setChannel] = useState<ChannelFilter>('all');
  const [search, setSearch] = useState('');
  const [listLoading, setListLoading] = useState(false);

  const switchFilter = (nextPeriod: PeriodChip, nextChannel: ChannelFilter) => {
    setPeriod(nextPeriod);
    setChannel(nextChannel);
    setListLoading(true);
    window.setTimeout(() => setListLoading(false), 160);
  };

  const storeTx = useMemo(
    () => posTransactions.filter((t) => t.storeId === store.id),
    [posTransactions, store.id]
  );

  const periodTx = useMemo(() => {
    if (period === 'all') return storeTx;
    if (period === 'week') return storeTx;
    return storeTx.filter((t) => (t.dateBucket ?? 'today') === period);
  }, [storeTx, period]);

  const summary = useMemo(() => {
    let cash = 0;
    let card = 0;
    let nasiya = 0;
    let refundCount = 0;
    let cashCount = 0;
    let cardCount = 0;
    let nasiyaCount = 0;

    periodTx.forEach((tx) => {
      const net = Math.max(0, tx.totalAmount - (tx.refundedAmount ?? 0));
      if (tx.status === 'refunded' || tx.status === 'partial_refund') refundCount += 1;
      if (tx.paymentMethod === 'Naqd') {
        cash += net;
        cashCount += 1;
      } else if (tx.paymentMethod === 'Nasiya') {
        nasiya += net;
        nasiyaCount += 1;
      } else {
        card += net;
        cardCount += 1;
      }
    });

    const total = cash + card + nasiya;
    const cashPct = total > 0 ? Math.round((cash / total) * 100) : 0;
    const cardPct = total > 0 ? Math.round((card / total) * 100) : 0;
    const nasiyaPct = Math.max(0, 100 - cashPct - cardPct);

    return {
      total,
      cash,
      card,
      nasiya,
      cashPct,
      cardPct,
      nasiyaPct,
      cashCount,
      cardCount,
      nasiyaCount,
      refundCount,
    };
  }, [periodTx]);

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodTx.filter((tx) => {
      if (channel === 'cash' && tx.paymentMethod !== 'Naqd') return false;
      if (
        channel === 'card' &&
        tx.paymentMethod !== 'Uzcard / Humo' &&
        tx.paymentMethod !== 'Click / Payme'
      ) {
        return false;
      }
      if (channel === 'nasiya' && tx.paymentMethod !== 'Nasiya') return false;
      if (
        channel === 'refund' &&
        tx.status !== 'refunded' &&
        tx.status !== 'partial_refund'
      ) {
        return false;
      }
      if (q) {
        const hit =
          tx.receiptNumber.toLowerCase().includes(q) ||
          tx.customerName.toLowerCase().includes(q) ||
          tx.cashierName.toLowerCase().includes(q) ||
          tx.items.some((i) => i.name.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [periodTx, channel, search]);

  const getStatusBadge = (tx: PosTransaction) => {
    if (tx.status === 'refunded' || tx.status === 'partial_refund') {
      return {
        label: 'Qaytarilgan',
        cls: 'bg-error-container text-error dark:bg-rose-950/60 dark:text-rose-300',
        icon: 'undo',
      };
    }
    if (tx.paymentMethod === 'Nasiya') {
      return {
        label: 'Nasiya',
        cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
        icon: 'pending_actions',
      };
    }
    return {
      label: 'Muvaffaqiyatli',
      cls: 'bg-secondary-container text-on-secondary-container dark:bg-emerald-950/50 dark:text-emerald-300',
      icon: 'check_circle',
    };
  };

  return (
    <AppShell
      mode="stack"
      title="Kassa Savdolar Tarixi"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigate('pos-analytics')}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-primary">analytics</span>
            <span className="hidden sm:inline">Tahlil</span>
          </button>
          <button
            type="button"
            onClick={() => showToast('Kassa savdolari CSV fayli yuklab olindi', 'file_download')}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-primary">file_download</span>
            <span className="hidden sm:inline">CSV</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-12">
        {/* Period Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'today', label: 'Bugun' },
              { id: 'yesterday', label: 'Kecha' },
              { id: 'week', label: 'Haftalik' },
              { id: 'all', label: 'Barcha davr' },
            ] as { id: PeriodChip; label: string }[]
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => switchFilter(p.id, channel)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                period === p.id
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Turnover Financial Summary Card */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
              Jami savdo aylanmasi
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold tabular-nums">
              {periodTx.length} ta chek
            </span>
          </div>

          <div className="flex items-baseline gap-1.5">
            <h2 className="text-3xl font-extrabold text-on-surface dark:text-white tabular-nums">
              {formatSum(summary.total)}
            </h2>
            <span className="text-sm font-bold text-primary">so‘m</span>
          </div>

          {/* Stacked Progress Bar */}
          <div className="w-full h-2.5 rounded-full bg-surface-container dark:bg-slate-800 flex overflow-hidden">
            <div className="bg-primary h-full" style={{ width: `${summary.cashPct}%` }} />
            <div className="bg-sky-500 h-full" style={{ width: `${summary.cardPct}%` }} />
            <div className="bg-amber-400 h-full" style={{ width: `${summary.nasiyaPct}%` }} />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="flex items-center gap-1 text-primary text-[11px] font-bold">
                <span className="material-symbols-outlined text-[15px]">payments</span>
                <span>Naqd</span>
              </div>
              <div className="text-sm font-extrabold mt-1 tabular-nums">{formatSum(summary.cash)}</div>
              <div className="text-[10px] text-outline">{summary.cashPct}%</div>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="flex items-center gap-1 text-sky-600 dark:text-sky-400 text-[11px] font-bold">
                <span className="material-symbols-outlined text-[15px]">credit_card</span>
                <span>Karta/QR</span>
              </div>
              <div className="text-sm font-extrabold mt-1 tabular-nums">{formatSum(summary.card)}</div>
              <div className="text-[10px] text-outline">{summary.cardPct}%</div>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400 text-[11px] font-bold">
                <span className="material-symbols-outlined text-[15px]">history_edu</span>
                <span>Nasiya</span>
              </div>
              <div className="text-sm font-extrabold mt-1 tabular-nums">{formatSum(summary.nasiya)}</div>
              <div className="text-[10px] text-outline">{summary.nasiyaPct}%</div>
            </div>
          </div>
        </section>

        {/* Search + Channel Tabs */}
        <section className="space-y-3">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Chek raqami (#POS-...), tovar yoki mijoz..."
              className="w-full h-11 pl-10 pr-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            <button
              type="button"
              onClick={() => showToast('Shtrix-kod skaneri faollashtirildi', 'barcode_scanner')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-primary cursor-pointer"
              title="Shtrix kod"
            >
              <span className="material-symbols-outlined text-[20px]">barcode_scanner</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: `Barchasi (${periodTx.length})` },
                { id: 'cash', label: `Naqd (${summary.cashCount})` },
                { id: 'card', label: `Karta (${summary.cardCount})` },
                { id: 'nasiya', label: `Nasiya (${summary.nasiyaCount})` },
                { id: 'refund', label: `Qaytarilgan (${summary.refundCount})` },
              ] as { id: ChannelFilter; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => switchFilter(period, t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  channel === t.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>

        {/* Transaction Feed */}
        {listLoading ? (
          <ListRowSkeleton rows={4} />
        ) : filteredTx.length === 0 ? (
          <div className="p-8 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-center space-y-2">
            <span className="material-symbols-outlined text-[36px] text-outline">receipt_long</span>
            <h3 className="text-sm font-bold">Cheklar topilmadi</h3>
            <p className="text-xs text-outline">Tanlangan filtr bo‘yicha savdo operatsiyalari yo‘q.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredTx.map((tx) => {
              const badge = getStatusBadge(tx);
              const isRefund = tx.status === 'refunded' || tx.status === 'partial_refund';

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() =>
                    navigate('pos-transaction-detail', { posTransactionId: tx.id })
                  }
                  className="text-left rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 hover:border-primary/40 p-4 space-y-2.5 shadow-xs transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-sm font-extrabold font-mono ${
                            isRefund ? 'text-error' : 'text-on-surface dark:text-white'
                          }`}
                        >
                          {tx.receiptNumber}
                        </span>
                        <span className="text-xs text-outline">{tx.timeLabel}</span>
                      </div>
                      <div className="text-[11px] text-outline mt-0.5">
                        Kassir: {tx.cashierName} · {tx.customerName}
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 shrink-0 ${badge.cls}`}
                    >
                      <span className="material-symbols-outlined text-[13px]">{badge.icon}</span>
                      {badge.label}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{tx.items.length} xil tovar</span>
                      <span className="text-outline truncate max-w-[200px]">
                        {tx.items.map((i) => i.name).join(', ')}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-outline">
                      <span>
                        To‘lov: <strong className="text-on-surface dark:text-white">{tx.paymentMethod}</strong>
                      </span>
                      {tx.changeGiven ? (
                        <span className="text-primary font-semibold tabular-nums">
                          Qaytim: {formatSum(tx.changeGiven)} so‘m
                        </span>
                      ) : tx.terminalRrn ? (
                        <span className="font-mono">RRN: {tx.terminalRrn}</span>
                      ) : isRefund && tx.refundedAmount ? (
                        <span className="text-error font-semibold tabular-nums">
                          Qaytarildi: -{formatSum(tx.refundedAmount)} so‘m
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-primary font-semibold inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]">visibility</span>
                      <span>Chek tafsilotlari</span>
                    </span>
                    <div className="text-base font-extrabold tabular-nums">
                      {formatSum(tx.totalAmount)}{' '}
                      <span className="text-xs font-semibold text-primary">so‘m</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Z-Report Shortcut Button */}
        <button
          type="button"
          onClick={() => navigate('pos-shift')}
          className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">assignment_turned_in</span>
          <span>Kunlik Z-Hisobotni shakllantirish</span>
        </button>
      </div>
    </AppShell>
  );
};
