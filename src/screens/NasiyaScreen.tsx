import { getTashkentTodayIso } from '../utils/expenseMeta';
import { useLatestRequest } from '../hooks/useLatestRequest';
import { useServerData } from '../hooks/useServerData';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatDateTime, formatSum } from '../data/seedData';
import {
  DebtReportResponseDto,
  DebtorDto,
  debtsApi,
} from '../services/debtsApi';
import { mapDebtorStatusLabelUz } from '../utils/posDebtsHelpers';

type StatusTab = 'all' | 'overdue' | 'active' | 'paid';
type SortMode = 'highest_debt' | 'newest' | 'nearest_due_date' | 'name_asc';

export const NasiyaScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, sendDebtReminder, showToast } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [statusTab, setStatusTab] = useState<StatusTab>('all');
  const [sortMode, setSortMode] = useState<SortMode>('highest_debt');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search.trim(), 300);
  // Do‘kon, qidiruv yoki filtr almashsa sahifa o‘zi 1 ga qaytadi.
  const scope = JSON.stringify([store?.id, debouncedSearch, statusTab, sortMode]);
  const [position, setPosition] = useState({ scope: '', page: 1 });
  const page = position.scope === scope ? position.page : 1;
  const setPage = (next: number) => setPosition({ scope, page: next });
  const {
    data,
    error,
    isLoading: loading,
    reload: fetchDebtors,
  } = useServerData(
    store ? `${scope}:${page}` : null,
    (signal) =>
      debtsApi.getDebtors(
        store!.id,
        { search: debouncedSearch || undefined, status: statusTab, sort: sortMode, page, limit: 20 },
        signal
      ),
    { errorText: 'Qarzdorlar ro‘yxatini yuklab bo‘lmadi', scope }
  );

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [initialReportDate] = useState(getTashkentTodayIso);
  const [reportFrom, setReportFrom] = useState(() => initialReportDate.slice(0, 7) + '-01');
  const [reportTo, setReportTo] = useState(initialReportDate);
  const [reportLoading, setReportLoading] = useState(false);
  const [loadedReport, setLoadedReport] = useState<{ key: string; data: DebtReportResponseDto } | null>(null);
  const [exportingFormat, setExportingFormat] = useState<'pdf' | 'xlsx' | null>(null);

  const reportRequests = useLatestRequest();
  const reportRangeValid = Boolean(reportFrom && reportTo && reportFrom <= reportTo);
  const reportKey = `${store?.id}:${reportFrom}:${reportTo}`;
  // Sana o‘zgarsa eski hisobot va uning eksporti ko‘rinmaydi, toki yangisi kelguncha.
  const reportData = !reportLoading && loadedReport?.key === reportKey ? loadedReport.data : null;
  const loadReport = useCallback(async () => {
    if (!store?.id || !reportRangeValid) return;
    const { isLatest } = reportRequests.start();
    setReportLoading(true);
    try {
      const res = await debtsApi.getReport(store.id, {
        from: reportFrom,
        to: reportTo,
        format: 'json',
      });
      if (!isLatest()) return;
      setLoadedReport({ key: reportKey, data: res });
    } catch (err) {
      if (!isLatest()) return;
      showToast(err instanceof Error ? err.message : 'Hisobotni yuklab bo‘lmadi', 'error');
    } finally {
      if (isLatest()) setReportLoading(false);
    }
  }, [store?.id, reportFrom, reportTo, reportKey, reportRangeValid, showToast]);

  useEffect(() => {
    if (reportModalOpen) void loadReport();
  }, [reportModalOpen, loadReport]);

  const handleOpenReport = () => setReportModalOpen(true);

  const handleExportReport = async (format: 'pdf' | 'xlsx') => {
    if (!store?.id || exportingFormat || !reportData) return;
    setExportingFormat(format);
    try {
      await debtsApi.exportReportFile(store.id, {
        from: reportFrom,
        to: reportTo,
        format,
      });
      showToast(`Qarz hisoboti (${format.toUpperCase()}) yuklab olindi`, 'download');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Eksportda xatolik', 'error');
    } finally {
      setExportingFormat(null);
    }
  };

  const summary = data?.summary;
  const items: DebtorDto[] = data?.items || [];
  const pagination = data?.pagination;

  const cycleSortMode = () => {
    const order: SortMode[] = ['highest_debt', 'nearest_due_date', 'newest', 'name_asc'];
    const next = order[(order.indexOf(sortMode) + 1) % order.length];
    setSortMode(next);
    const labelMap: Record<SortMode, string> = {
      highest_debt: 'Eng katta qarz bo‘yicha',
      nearest_due_date: 'Eng yaqin muddat bo‘yicha',
      newest: 'Eng yangi bo‘yicha',
      name_asc: 'Alifbo bo‘yicha (A–Z)',
    };
    showToast(`Saralash: ${labelMap[next]}`, 'sort');
  };

  const getDebtorTone = (d: DebtorDto) => {
    if (d.status === 'paid' || d.total_debt <= 0) {
      return {
        label: mapDebtorStatusLabelUz(d.status),
        badgeCls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
        amountCls: 'text-emerald-600 dark:text-emerald-400',
      };
    }
    if (d.status === 'overdue' || d.overdue_amount > 0) {
      return {
        label: mapDebtorStatusLabelUz(d.status),
        badgeCls: 'bg-error-container text-error dark:bg-rose-950/60 dark:text-rose-300',
        amountCls: 'text-error dark:text-rose-400',
      };
    }
    return {
      label: mapDebtorStatusLabelUz(d.status),
      badgeCls: 'bg-secondary-container text-on-secondary-container dark:bg-emerald-950/50 dark:text-emerald-300',
      amountCls: 'text-on-surface dark:text-white',
    };
  };

  return (
    <AppShell
      mode="stack"
      title="Qarzdorlar"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleOpenReport}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-primary">summarize</span>
            <span className="hidden sm:inline">Hisobot</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('debt-calendar')}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-primary">calendar_month</span>
            <span className="hidden sm:inline">Taqvim</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('add-debt', { debtorId: null })}
            className="h-9 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <span className="material-symbols-outlined text-[17px]">add</span>
            <span className="hidden sm:inline">Yangi nasiya</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-12">
        <button
          type="button"
          onClick={() => navigate('debt-disputes', { storeId: store.id })}
          className="flex items-center gap-3 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-4 text-left text-amber-900 dark:text-amber-200 hover:border-amber-400 cursor-pointer"
        >
          <span className="material-symbols-outlined" aria-hidden="true">report</span>
          <span className="flex-1 text-sm font-bold">Qarz bo‘yicha e’tirozlar</span>
          <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>
        {/* Hero Portfolio Overview Card */}
        <section className="rounded-3xl bg-gradient-to-br from-[#004127] via-[#005232] to-[#006B42] text-white p-5 sm:p-6 shadow-md">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-emerald-200 text-xs font-bold uppercase tracking-wider">
                <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
                <span>Jami Nasiya Balansi ({store.name})</span>
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold mt-2 tabular-nums tracking-tight">
                {formatSum(summary?.total_debt_amount ?? 0)}{' '}
                <span className="text-base font-semibold text-emerald-100">
                  {summary?.currency || 'so‘m'}
                </span>
              </div>
              <div className="text-xs text-emerald-100/90 mt-1.5">
                {summary?.total_debtors_count ?? 0} ta qarzdor · Bugun undirilgan:{' '}
                <strong className="tabular-nums">{formatSum(summary?.collected_today ?? 0)} so‘m</strong>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('debt-calendar')}
              className="h-10 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">event_note</span>
              <span>To‘lov taqvimi</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/15">
            <div className="rounded-2xl bg-black/20 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-200">
                <span className="material-symbols-outlined text-[15px]">warning</span>
                <span>Muddati o‘tgan qarzlar</span>
              </div>
              <div className="text-lg font-extrabold text-white mt-1 tabular-nums">
                {formatSum(summary?.overdue_amount ?? 0)} so‘m
              </div>
              <div className="text-[11px] text-rose-200/90 mt-0.5 tabular-nums">
                {summary?.overdue_debtors_count ?? 0} ta kechikkan mijoz
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-100">
                <span className="material-symbols-outlined text-[15px]">payments</span>
                <span>Bugun undirilgan tushum</span>
              </div>
              <div className="text-lg font-extrabold text-white mt-1 tabular-nums">
                {formatSum(summary?.collected_today ?? 0)} so‘m
              </div>
              <div className="text-[11px] text-emerald-100/90 mt-0.5">Qarz to‘lovlari</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-100">
                <span className="material-symbols-outlined text-[15px]">group</span>
                <span>Jami qarzdorlar soni</span>
              </div>
              <div className="text-lg font-extrabold text-white mt-1 tabular-nums">
                {summary?.total_debtors_count ?? 0} ta
              </div>
              <div className="text-[11px] text-emerald-100/90 mt-0.5">Filial bo‘yicha</div>
            </div>
          </div>
        </section>

        {/* Search + Sort + Filter Tabs */}
        <section className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
                search
              </span>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Mijoz ismi yoki telefon raqami..."
                className="w-full h-11 pl-10 pr-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Qidiruvni tozalash"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={cycleSortMode}
                className="h-11 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">sort</span>
                <span>
                  {sortMode === 'highest_debt'
                    ? 'Qarz: Yuqoridan'
                    : sortMode === 'nearest_due_date'
                    ? 'Muddat: Yaqin'
                    : sortMode === 'newest'
                    ? 'Eng yangi'
                    : 'Ism: A–Z'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleOpenReport}
                className="h-11 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">table_view</span>
                <span className="hidden sm:inline">Hisobot / Excel</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'overdue', label: `Muddati o‘tgan (${summary?.overdue_debtors_count ?? 0})` },
                { id: 'active', label: 'Faol' },
                { id: 'paid', label: 'Yopilganlar' },
              ] as { id: StatusTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setStatusTab(item.id);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  statusTab === item.id
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

        {/* Debtors List */}
        {loading ? (
          <ListRowSkeleton rows={4} />
        ) : error ? (
          <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-center space-y-3">
            <p className="text-xs font-semibold text-error">{error}</p>
            <button
              type="button"
              onClick={() => fetchDebtors()}
              className="h-9 px-4 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
            >
              Qayta yuklash
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center space-y-3 border border-surface-container dark:border-slate-800">
            <span className="material-symbols-outlined text-[40px] text-outline">credit_score</span>
            <h3 className="text-sm font-bold">Qarzdorlar topilmadi</h3>
            <p className="text-xs text-outline max-w-sm mx-auto">
              Tanlangan filtr yoki qidiruv so‘rovi bo‘yicha nasiya yozuvlari mavjud emas.
            </p>
            <button
              type="button"
              onClick={() => navigate('add-debt', { debtorId: null })}
              className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">add</span>
              <span>Yangi nasiya qo‘shish</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {items.map((d) => {
              const remaining = Math.max(0, Number(d.total_debt || 0));
              const totalPaid = Math.max(0, Number(d.total_paid || 0));
              const denom = remaining + totalPaid;
              const pct = denom > 0 ? Math.floor((totalPaid / denom) * 100) : 0;
              const tone = getDebtorTone(d);
              const limitExceeded =
                d.credit_limit !== null && d.credit_limit !== undefined && remaining > d.credit_limit;

              return (
                <div
                  key={d.id}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-xs border border-surface-container dark:border-slate-800 flex flex-col justify-between gap-3.5"
                >
                  <div
                    onClick={() => navigate('debtor-profile', { debtorId: String(d.id) })}
                    className="space-y-3 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary dark:bg-emerald-950/60 dark:text-emerald-300 font-extrabold text-sm flex items-center justify-center shrink-0">
                          {d.full_name
                            .split(' ')
                            .slice(0, 2)
                            .map((w) => w[0])
                            .join('')
                            .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-base font-bold text-on-surface dark:text-white truncate">
                              {d.full_name}
                            </h4>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tone.badgeCls}`}>
                              {tone.label}
                            </span>
                            {(d.pending_dispute_count ?? 0) > 0 && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                                {d.pending_dispute_count} ta ochiq e’tiroz
                              </span>
                            )}
                            {limitExceeded && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-100 text-error text-[10px] font-bold">
                                Limit oshgan
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-outline mt-0.5 flex flex-wrap items-center gap-x-2">
                            <span>{d.phone || 'Telefon yo‘q'}</span>
                            {d.last_transaction_at && (
                              <span>· Oxirgi: {formatDateShort(d.last_transaction_at)}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-[11px] text-outline">
                          {d.nearest_due_date ? (
                            <>Muddat: {formatDateShort(d.nearest_due_date)}</>
                          ) : remaining > 0 ? (
                            <span className="font-bold text-amber-700 dark:text-amber-300">Muddat belgilanmagan</span>
                          ) : (
                            'Muddat: —'
                          )}
                        </div>
                        <div className={`text-base font-extrabold tabular-nums ${tone.amountCls}`}>
                          {formatSum(remaining)} so‘m
                        </div>
                        {d.overdue_amount > 0 && (
                          <div className="text-[10px] text-error font-bold tabular-nums">
                            Kechikkan: {formatSum(d.overdue_amount)}
                          </div>
                        )}
                      </div>
                    </div>

                    {(d.note || d.credit_limit) && (
                      <div className="text-xs text-on-surface-variant dark:text-slate-300 bg-surface-container-low dark:bg-slate-800/80 px-3 py-2 rounded-xl flex items-center justify-between gap-2">
                        <span className="truncate">{d.note || 'Izoh kiritilmagan'}</span>
                        {d.credit_limit ? (
                          <span className="text-[11px] font-semibold text-outline shrink-0 tabular-nums">
                            Limit: {formatSum(d.credit_limit)}
                          </span>
                        ) : null}
                      </div>
                    )}

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-outline tabular-nums">
                        <span>To‘langan: {formatSum(totalPaid)} so‘m ({pct}%)</span>
                        <span>Qolgan: {formatSum(remaining)} so‘m</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            remaining === 0
                              ? 'bg-emerald-500'
                              : d.status === 'overdue'
                              ? 'bg-error'
                              : 'bg-primary'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Quick Actions */}
                  <div className="flex items-center gap-2 pt-2 border-t border-surface-container dark:border-slate-800">
                    <a
                      href={`tel:${(d.phone || '').replace(/\s/g, '')}`}
                      onClick={() => showToast(`${d.full_name}ga qo‘ng‘iroq qilinmoqda`, 'call')}
                      className="w-10 h-10 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 flex items-center justify-center shrink-0 hover:bg-surface-container-high transition-colors"
                      title="Qo‘ng‘iroq qilish"
                    >
                      <span className="material-symbols-outlined text-[18px]">call</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        void sendDebtReminder({
                          storeId: store.id,
                          debtorId: String(d.id),
                          channel: 'sms',
                        })
                      }
                      className="w-10 h-10 rounded-xl bg-surface-container dark:bg-slate-800 text-primary flex items-center justify-center shrink-0 hover:bg-surface-container-high transition-colors cursor-pointer"
                      title="SMS eslatma yozish"
                    >
                      <span className="material-symbols-outlined text-[18px]">sms</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('debtor-profile', { debtorId: String(d.id) })}
                      className="flex-1 h-10 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">person</span>
                      <span>Profil</span>
                    </button>

                    {remaining > 0 && (
                      <button
                        type="button"
                        onClick={() => navigate('repay-debt', { debtorId: String(d.id), debtDocId: null })}
                        className="flex-1 h-10 px-3 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[17px]">payments</span>
                        <span>To‘lov olish</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pagination && pagination.total_pages > 1 && (
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-outline tabular-nums">
              Sahifa {pagination.current_page} / {pagination.total_pages} ({pagination.total_items} ta)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.current_page <= 1}
                onClick={() => setPage(Math.max(1, page - 1))}
                className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Oldingi
              </button>
              <button
                type="button"
                disabled={!pagination.has_next}
                onClick={() => setPage(page + 1)}
                className="h-9 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Keyingi
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Sticky CTA */}
      <div className="fixed bottom-4 inset-x-4 lg:hidden z-30 flex items-center gap-2">
        <button
          type="button"
          onClick={() => navigate('debt-calendar')}
          className="h-12 px-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-bold shadow-lg flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[19px] text-primary">calendar_month</span>
          <span>Taqvim</span>
        </button>
        <button
          type="button"
          onClick={() => navigate('add-debt', { debtorId: null })}
          className="flex-1 h-12 rounded-xl bg-primary text-on-primary font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">add_card</span>
          <span>Yangi Nasiya Qo‘shish</span>
        </button>
      </div>

      {/* Debt Report & Export Modal */}
      {reportModalOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold">Nasiya hisoboti va eksport</h3>
                <p className="text-xs text-outline">{store.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 items-end">
              <div>
                <label className="text-[11px] font-semibold text-outline block mb-1">Dan</label>
                <input
                  type="date"
                  value={reportFrom}
                  onChange={(e) => setReportFrom(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-outline block mb-1">Gacha</label>
                <input
                  type="date"
                  value={reportTo}
                  onChange={(e) => setReportTo(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => void loadReport()}
              disabled={reportLoading || !reportRangeValid}
              className="w-full h-10 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
            >
              {reportLoading ? 'Hisoblanmoqda...' : 'Hisobotni yangilash'}
            </button>

            {!reportRangeValid && (
              <p className="text-xs text-error">Ikkala sanani tanlang, boshlanishi tugashidan keyin bo‘lmasin.</p>
            )}
            {reportLoading && <ListRowSkeleton rows={2} />}

            {reportData && (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
                  <span className="text-outline block">Davr boshidagi qoldiq</span>
                  <strong className="text-sm tabular-nums mt-0.5 block">
                    {formatSum(reportData.opening_balance)} {reportData.currency}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
                  <span className="text-outline block">Berilgan nasiyalar</span>
                  <strong className="text-sm text-amber-600 tabular-nums mt-0.5 block">
                    +{formatSum(reportData.issued_amount ?? reportData.total_issued)} {reportData.currency}
                  </strong>
                </div>
                {reportData.returned_amount !== undefined && (
                  <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
                    <span className="text-outline block">Qaytarilgan mahsulot hisobiga kamaygan</span>
                    <strong className="text-sm tabular-nums mt-0.5 block">
                      −{formatSum(reportData.returned_amount)} {reportData.currency}
                    </strong>
                  </div>
                )}
                <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30">
                  <span className="text-emerald-700 dark:text-emerald-300 block">
                    Haqiqatda undirilgan
                  </span>
                  <strong className="text-sm text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5 block">
                    -{formatSum(reportData.total_collected)} {reportData.currency}
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30">
                  <span className="text-error block">Davr oxiridagi qoldiq</span>
                  <strong className="text-sm text-error tabular-nums mt-0.5 block">
                    {formatSum(reportData.outstanding_balance)} {reportData.currency}
                  </strong>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={Boolean(exportingFormat) || !reportData}
                onClick={() => void handleExportReport('pdf')}
                className="h-11 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-error text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[18px]">picture_as_pdf</span>
                <span>{exportingFormat === 'pdf' ? 'Yuklanmoqda...' : 'PDF yuklash'}</span>
              </button>
              <button
                type="button"
                disabled={Boolean(exportingFormat) || !reportData}
                onClick={() => void handleExportReport('xlsx')}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span className="material-symbols-outlined text-[18px]">table_view</span>
                <span>{exportingFormat === 'xlsx' ? 'Yuklanmoqda...' : 'Excel (.xlsx)'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
