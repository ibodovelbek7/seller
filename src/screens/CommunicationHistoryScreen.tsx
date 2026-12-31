import React, { useEffect, useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { Pager } from '../components/Pager';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useServerData } from '../hooks/useServerData';
import { profileNotificationsApi } from '../services/profileNotificationsApi';
import { SmsChannel, SmsDeliveryStatus, SmsRecipientRole } from '../types';
import { percentShares } from '../utils/percentShares';
import { mapSmsLogToSmsMessage } from '../utils/smsMessage';

const PAGE_LIMIT = 30;
const SERVER_STATUS = { delivered: 'sent', failed: 'failed', pending: 'pending' } as const;

export const CommunicationHistoryScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    smsRecipientFilter,
    setSmsRecipientFilter,
    navigate,
    showToast,
  } = useApp();

  const [query, setQuery] = useState(smsRecipientFilter || '');
  const [statusFilter, setStatusFilter] = useState<'all' | SmsDeliveryStatus>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | SmsRecipientRole>('all');

  useEffect(() => {
    if (smsRecipientFilter) {
      setQuery(smsRecipientFilter);
    }
  }, [smsRecipientFilter]);

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const search = useDebouncedValue(query.trim());
  const scope = [store?.id ?? '', statusFilter, roleFilter, search].join('|');
  const [pageState, setPageState] = useState({ scope, page: 1 });
  const page = pageState.scope === scope ? pageState.page : 1;
  const { data, error, isLoading, reload } = useServerData(
    store ? `${scope}|${page}` : null,
    (signal) =>
      profileNotificationsApi.getSmsLogs(
        {
          store_id: Number(store.id),
          skip: (page - 1) * PAGE_LIMIT,
          limit: PAGE_LIMIT,
          send_status: statusFilter === 'all' ? undefined : SERVER_STATUS[statusFilter],
          role: roleFilter === 'all' ? undefined : roleFilter,
          search: search || undefined,
        },
        signal
      ),
    { scope, errorText: 'SMS tarixini yuklab bo‘lmadi' }
  );
  const messages = (data?.items ?? []).map(mapSmsLogToSmsMessage);

  // Ulush butun davr bo‘yicha: filtr va sahifaga bog‘liq emas.
  const summary = data?.summary;
  const deliveredCount = summary?.sent ?? 0;
  const failedCount = summary?.failed ?? 0;
  const pendingCount = summary ? Math.max(0, summary.total - summary.sent - summary.failed) : 0;
  const [deliveredPct, pendingPct, failedPct] = percentShares([
    deliveredCount,
    pendingCount,
    failedCount,
  ]);

  const channelMeta: Record<SmsChannel, { label: string; icon: string; badge: string }> = {
    sms: {
      label: 'SMS',
      icon: 'sms',
      badge: 'bg-primary/10 text-primary',
    },
    telegram: {
      label: 'Telegram',
      icon: 'send',
      badge: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    },
    push: {
      label: 'Push',
      icon: 'notifications_active',
      badge: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
    },
  };

  const statusMeta: Record<SmsDeliveryStatus, { label: string; badge: string }> = {
    delivered: {
      label: 'Yuborildi',
      badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    },
    failed: {
      label: 'Yuborilmadi',
      badge: 'bg-error-container text-on-error-container',
    },
    pending: {
      label: 'Kutilmoqda',
      badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    },
  };

  return (
    <AppShell mode="stack" title="Aloqa tarixi (SMS)">
      <div className="space-y-4 max-w-4xl mx-auto">
        {/* Live Delivery KPI Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-sm font-bold text-on-surface dark:text-white">
                Yuborilgan SMS ulushi
              </span>
            </div>
            <span className="text-sm font-extrabold text-primary tabular-nums">
              {summary ? `${deliveredPct}%` : '—'}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden flex">
            <div
              className="bg-primary h-full"
              style={{
                width: `${deliveredPct}%`,
              }}
            />
            <div
              className="bg-amber-400 h-full"
              style={{
                width: `${pendingPct}%`,
              }}
            />
            <div
              className="bg-error h-full"
              style={{
                width: `${failedPct}%`,
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-outline dark:text-slate-400">
            <span>Yuborildi: {deliveredCount}</span>
            <span>Navbatda: {pendingCount}</span>
            <span className="text-error font-semibold">Xatolik: {failedCount}</span>
          </div>
        </section>

        {/* Search & Filters */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="material-symbols-outlined text-[20px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSmsRecipientFilter(e.target.value);
                }}
                placeholder="Xabar matni, telefon raqami yoki #hujjat..."
                className="w-full h-11 pl-10 pr-9 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSmsRecipientFilter('');
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">close</span>
                </button>
              )}
            </div>

            <select
              aria-label="Rol bo'yicha filtr"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'all' | SmsRecipientRole)}
              className="h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white"
            >
              <option value="all">Barcha rollar</option>
              <option value="debtor">Qarzdorlar</option>
              <option value="customer">Xaridorlar</option>
              <option value="staff">Xodimlar</option>
              <option value="owner">Egasi</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Hammasi' },
                  { id: 'delivered', label: 'Yuborildi' },
                  { id: 'failed', label: 'Xatolik' },
                  { id: 'pending', label: 'Kutilmoqda' },
                ] as { id: 'all' | SmsDeliveryStatus; label: string }[]
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    statusFilter === st.id
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'text-outline hover:bg-surface-container-low dark:hover:bg-slate-800'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Timeline Cards */}
        <section className="space-y-3">
          {error && <ErrorRetryBanner message={error} onRetry={() => reload()} />}
          {isLoading && !data && <ListRowSkeleton rows={4} />}
          {messages.map((msg) => {
            const ch = channelMeta[msg.channel];
            const st = statusMeta[msg.status];
            return (
              <div
                key={msg.id}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${ch.badge}`}>
                      <span className="material-symbols-outlined text-[20px]">{ch.icon}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-on-surface dark:text-white truncate">
                          {msg.recipientName}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${st.badge}`}>
                          {st.label}
                        </span>
                      </div>
                      <p className="text-xs text-outline dark:text-slate-400 mt-0.5">
                        {msg.purposeTitle} · {msg.maskedPhone} · {msg.dateLabel}
                      </p>
                    </div>
                  </div>

                </div>

                <p className="text-xs sm:text-sm text-on-surface-variant dark:text-slate-300 bg-surface-container-low/70 dark:bg-slate-800/70 rounded-xl p-3 leading-relaxed">
                  {msg.body}
                </p>

                {msg.errorReason && (
                  <div className="flex items-center gap-2 text-xs text-error font-medium px-1">
                    <span className="material-symbols-outlined text-[16px]">error</span>
                    <span>{msg.errorReason}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  <div className="flex items-center gap-2 text-[11px] text-outline font-mono">
                    <span>{msg.externalId}</span>
                    {msg.referenceCode && (
                      <span className="px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-slate-800 font-semibold text-on-surface-variant dark:text-slate-300">
                        {msg.referenceCode}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(msg.body);
                        showToast('Xabar matni nusxalandi', 'content_copy');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface-variant dark:text-slate-300 cursor-pointer"
                    >
                      Nusxalash
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate('sms-detail', { smsId: msg.id })}
                      className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold cursor-pointer"
                    >
                      Tafsilotlar
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {data && messages.length === 0 && (
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center text-sm text-outline">
              {summary?.total
                ? 'Filtr shartlariga mos xabarlar topilmadi.'
                : 'Oxirgi 30 kunda SMS yuborilmagan.'}
            </div>
          )}
        </section>

        <Pager
          info={
            data && {
              current_page: page,
              total_pages: Math.ceil(data.total / PAGE_LIMIT),
              total_items: data.total,
              has_next: page * PAGE_LIMIT < data.total,
            }
          }
          onPage={(next) => setPageState({ scope, page: next })}
          disabled={isLoading}
        />

        <div className="rounded-xl bg-surface-container-low dark:bg-slate-900/60 border border-surface-container dark:border-slate-800 p-3.5 text-xs text-outline dark:text-slate-400">
          Oxirgi 30 kundagi SMSlar ko‘rsatiladi. “Yuborildi” xabar operatorga topshirilganini
          bildiradi.
        </div>
      </div>
    </AppShell>
  );
};
