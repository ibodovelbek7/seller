import React, { useCallback, useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { profileNotificationsApi, type SellerSmsLogsResponseDto } from '../services/profileNotificationsApi';
import type { ScreenId } from '../types';


const LINKS: { target: ScreenId; title: string; desc: string; icon: string }[] = [
  { target: 'sms-history', title: 'Aloqa tarixi', desc: 'Har bir xabar matni', icon: 'history' },
  { target: 'sms-recipients', title: 'Qabul qiluvchilar', desc: 'Kimga nechta yuborilgan', icon: 'groups' },
  { target: 'store-notifications', title: 'Qoidalar', desc: 'Qaysi xabarlar kelishi', icon: 'tune' },
  { target: 'telegram-bot', title: 'Telegram bot', desc: 'Xabarlarni botda olish', icon: 'smart_toy' },
];

/** Oxirgi 30 kunlik SMS hisobi. Hamma raqam serverdagi SMS jurnalidan olinadi. */
export const SmsDashboardScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeId = store ? Number(store.id) : NaN;
  const [data, setData] = useState<SellerSmsLogsResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!Number.isFinite(storeId)) return;
    setLoading(true);
    setError(null);
    try {
      setData(await profileNotificationsApi.getSmsLogs({ store_id: storeId, skip: 0, limit: 1 }));
    } catch (err) {
      setData(null);
      setError(getReadableErrorMessage(err, 'SMS jurnalini yuklab bo‘lmadi'));
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const summary = data?.summary;
  const queued = summary ? Math.max(0, summary.total - summary.sent - summary.failed) : 0;
  const purposes = summary
    ? [
        { title: 'Nasiya xabarlari', count: summary.debt },
        { title: 'Yangi buyurtma, do‘kon egasiga', count: summary.seller_new_order },
        { title: 'Yangi buyurtma, xodimlarga', count: summary.worker_new_order },
        { title: 'Boshqa xabarlar', count: summary.other },
      ]
    : [];

  return (
    <AppShell mode="stack" title="SMS xabarnomalar" subtitle={store?.name}>
      <div className="space-y-5 max-w-5xl mx-auto">
        {error && <ErrorRetryBanner message={error} onRetry={() => void load()} />}

        {loading && !data && (
          <>
            <KpiRowSkeleton />
            <ListRowSkeleton />
          </>
        )}

        {summary && (
          <div className={`space-y-5 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
            <p className="text-xs text-on-surface-variant dark:text-slate-400">
              Oxirgi 30 kun: {formatDateShort(data.period_start)} dan {formatDateShort(data.period_end)} gacha
            </p>
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Jami', value: summary.total },
                { label: 'Yuborilgan', value: summary.sent },
                { label: 'Yuborilmagan', value: summary.failed, bad: true },
                { label: 'Navbatda', value: queued },
              ].map((card) => (
                <div
                  key={card.label}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs"
                >
                  <div className="text-xs text-outline dark:text-slate-400">{card.label}</div>
                  <div
                    className={`mt-1 text-xl font-extrabold tabular-nums ${
                      card.bad && card.value ? 'text-error' : 'text-on-surface dark:text-white'
                    }`}
                  >
                    {formatSum(card.value)} ta
                  </div>
                </div>
              ))}
            </section>

            {summary.total === 0 ? (
              <EmptyStateCard
                icon="sms"
                title="SMS yuborilmagan"
                description="Oxirgi 30 kunda bu do‘kon nomidan SMS ketmagan."
              />
            ) : (
              <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs">
                <h2 className="text-sm font-bold text-on-surface dark:text-white">Yuborilgan SMS nima haqida</h2>
                <div className="mt-2 divide-y divide-surface-container dark:divide-slate-800">
                  {purposes.map((row) => (
                    <div key={row.title} className="py-2.5 flex items-center justify-between text-xs">
                      <span className="font-medium text-on-surface dark:text-slate-200">{row.title}</span>
                      <span className="font-bold text-on-surface dark:text-white tabular-nums">
                        {formatSum(row.count)} ta
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {LINKS.map((item) => (
            <button
              key={item.target}
              type="button"
              onClick={() => navigate(item.target)}
              className="text-left bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl border border-surface-container dark:border-slate-800 hover:shadow-md transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px] text-primary">{item.icon}</span>
              <div className="mt-2 text-sm font-bold text-on-surface dark:text-white">{item.title}</div>
              <p className="text-[11px] text-outline dark:text-slate-400 mt-0.5">{item.desc}</p>
            </button>
          ))}
        </section>
      </div>
    </AppShell>
  );
};
