import React from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { useServerData } from '../hooks/useServerData';
import { profileNotificationsApi } from '../services/profileNotificationsApi';
import { mapSmsLogToSmsMessage } from '../utils/smsMessage';

export const SmsDetailScreen: React.FC = () => {
  const { stores, selectedStoreId, selectedSmsId, navigate, showToast } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const { data, error, isLoading, reload } = useServerData(
    store && selectedSmsId ? `${store.id}|${selectedSmsId}` : null,
    (signal) =>
      profileNotificationsApi.getSmsLogs(
        { store_id: Number(store.id), sms_id: Number(selectedSmsId), limit: 1 },
        signal
      ),
    { errorText: 'Xabarni yuklab bo‘lmadi' }
  );
  // Topilmasa boshqa xabar ko‘rsatilmaydi.
  const row = data?.items.find((item) => String(item.id) === selectedSmsId);
  const msg = row && mapSmsLogToSmsMessage(row);

  if (!msg) {
    return (
      <AppShell mode="stack" title="Xabar tafsilotlari">
        {error ? (
          <ErrorRetryBanner message={error} onRetry={() => reload()} />
        ) : isLoading ? (
          <ListRowSkeleton rows={3} />
        ) : (
          <div className="p-6 text-center text-sm text-outline">Xabar topilmadi.</div>
        )}
      </AppShell>
    );
  }

  return (
    <AppShell mode="stack" title="Xabar Tafsilotlari">
      <div className="space-y-4 max-w-3xl mx-auto">
        {/* Top Meta Tags */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-1 rounded-lg bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-mono font-bold text-on-surface dark:text-white">
              {msg.externalId}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-xs font-bold">
              {msg.provider}
            </span>
          </div>
          <span className="text-xs text-outline">{msg.dateLabel}</span>
        </div>

        {/* Status Banner */}
        <section
          className={`rounded-2xl p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            msg.status === 'delivered'
              ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900'
              : msg.status === 'failed'
              ? 'bg-error-container/70 border-error/30'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900'
          }`}
        >
          <div className="flex items-start gap-3">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                msg.status === 'delivered'
                  ? 'bg-emerald-600 text-white'
                  : msg.status === 'failed'
                  ? 'bg-error text-on-error'
                  : 'bg-amber-500 text-white'
              }`}
            >
              <span className="material-symbols-outlined text-[24px]">
                {msg.status === 'delivered'
                  ? 'mark_chat_read'
                  : msg.status === 'failed'
                  ? 'sms_failed'
                  : 'schedule_send'}
              </span>
            </div>
            <div>
              <div className="text-sm font-extrabold text-on-surface dark:text-white">
                {msg.status === 'delivered'
                  ? 'SMS yuborildi'
                  : msg.status === 'failed'
                  ? 'SMS yuborilmadi'
                  : 'Operator navbatida kutilmoqda'}
              </div>
              <p className="text-xs text-on-surface-variant dark:text-slate-300 mt-0.5">
                {msg.deliveredAtLabel}
              </p>
              {msg.errorReason && (
                <p className="text-xs text-error font-semibold mt-1">{msg.errorReason}</p>
              )}
            </div>
          </div>

        </section>

        {/* Original Message Body */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-on-surface dark:text-white">Asl xabar matni</h2>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(msg.body);
                showToast('Xabar matni nusxalandi', 'content_copy');
              }}
              className="text-xs font-bold text-primary flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">content_copy</span>
              <span>Nusxalash</span>
            </button>
          </div>
          <p className="p-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-slate-100 leading-relaxed">
            {msg.body}
          </p>
          <div className="text-xs text-outline">
            Turi: <strong className="text-on-surface dark:text-white">{msg.templateName}</strong>
          </div>
        </section>

        {/* Recipient & Branch Metadata */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-on-surface dark:text-white">
            Qabul qiluvchi va do‘kon
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="text-outline">Qabul qiluvchi</div>
              <div className="font-bold text-sm text-on-surface dark:text-white mt-0.5">
                {msg.recipientName}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between">
              <div>
                <div className="text-outline">Aloqa manzili</div>
                <div className="font-bold text-sm text-on-surface dark:text-white font-mono mt-0.5">
                  {msg.recipientPhone}
                </div>
              </div>
              {msg.channel === 'sms' && (
                <a
                  href={`tel:${(msg.recipientPhone || '').replace(/\s+/g, '')}`}
                  className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center"
                >
                  <span className="material-symbols-outlined text-[18px]">call</span>
                </a>
              )}
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="text-outline">Bog‘liq hujjat</div>
              <div className="font-bold text-sm text-on-surface dark:text-white mt-0.5">
                {msg.referenceCode || 'Mavjud emas'} {msg.referenceLabel ? `(${msg.referenceLabel})` : ''}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="text-outline">Do‘kon</div>
              <div className="font-bold text-sm text-on-surface dark:text-white mt-0.5">
                {msg.cashierName}
              </div>
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {msg.referenceCode && (
            <button
              type="button"
              onClick={() => navigate(msg.category === 'debt' ? 'nasiya' : 'orders')}
              className="h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">open_in_new</span>
              <span>Bog‘liq hujjatni ko‘rish ({msg.referenceCode})</span>
            </button>
          )}
        </div>
      </div>
    </AppShell>
  );
};
