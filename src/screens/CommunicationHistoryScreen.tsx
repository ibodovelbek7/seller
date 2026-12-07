import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { SmsChannel, SmsDeliveryStatus, SmsRecipientRole } from '../types';

export const CommunicationHistoryScreen: React.FC = () => {
  const {
    smsMessages,
    smsRecipientFilter,
    setSmsRecipientFilter,
    retrySmsMessage,
    navigate,
    showToast,
  } = useApp();

  const [query, setQuery] = useState(smsRecipientFilter || '');
  const [channel, setChannel] = useState<'all' | SmsChannel>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | SmsDeliveryStatus>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | SmsRecipientRole>('all');

  useEffect(() => {
    if (smsRecipientFilter) {
      setQuery(smsRecipientFilter);
    }
  }, [smsRecipientFilter]);

  const deliveredCount = smsMessages.filter((m) => m.status === 'delivered').length;
  const failedCount = smsMessages.filter((m) => m.status === 'failed').length;
  const pendingCount = smsMessages.filter((m) => m.status === 'pending').length;
  const successRate = smsMessages.length
    ? Math.round((deliveredCount / smsMessages.length) * 100)
    : 100;

  const filtered = smsMessages.filter((m) => {
    if (channel !== 'all' && m.channel !== channel) return false;
    if (statusFilter !== 'all' && m.status !== statusFilter) return false;
    if (roleFilter !== 'all' && m.recipientRole !== roleFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      m.recipientName.toLowerCase().includes(q) ||
      m.body.toLowerCase().includes(q) ||
      m.maskedPhone.toLowerCase().includes(q) ||
      (m.referenceCode || '').toLowerCase().includes(q) ||
      m.purposeTitle.toLowerCase().includes(q)
    );
  });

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
      label: 'Yetkazildi',
      badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    },
    failed: {
      label: 'Yetkazilmadi',
      badge: 'bg-error-container text-on-error-container',
    },
    pending: {
      label: 'Kutilmoqda',
      badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    },
  };

  return (
    <AppShell mode="stack" title="Aloqa Tarixi (SMS & Bildirishnomalar)">
      <div className="space-y-4 max-w-4xl mx-auto">
        {/* Live Delivery KPI Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-sm font-bold text-on-surface dark:text-white">
                Jonli yetkazib berish ko‘rsatkichi
              </span>
            </div>
            <span className="text-sm font-extrabold text-primary tabular-nums">{successRate}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden flex">
            <div
              className="bg-primary h-full"
              style={{
                width: `${smsMessages.length ? (deliveredCount / smsMessages.length) * 100 : 100}%`,
              }}
            />
            <div
              className="bg-amber-400 h-full"
              style={{
                width: `${smsMessages.length ? (pendingCount / smsMessages.length) * 100 : 0}%`,
              }}
            />
            <div
              className="bg-error h-full"
              style={{
                width: `${smsMessages.length ? (failedCount / smsMessages.length) * 100 : 0}%`,
              }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-outline dark:text-slate-400">
            <span>Yetkazildi: {deliveredCount}</span>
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
                placeholder="Ism, xabar matni, raqam yoki #hujjat..."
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
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'Barchasi' },
                  { id: 'sms', label: '💬 SMS' },
                  { id: 'telegram', label: '✈️ Telegram' },
                  { id: 'push', label: '🔔 Push' },
                ] as { id: 'all' | SmsChannel; label: string }[]
              ).map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannel(ch.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                    channel === ch.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Hammasi' },
                  { id: 'delivered', label: 'Yetkazildi' },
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
          {filtered.map((msg) => {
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

                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-on-surface dark:text-white tabular-nums">
                      {msg.cost > 0 ? `${formatSum(msg.cost)} so‘m` : 'Bepul'}
                    </div>
                    <div className="text-[11px] text-outline">
                      {msg.segments} seg. · {msg.provider}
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

                    {msg.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => retrySmsMessage(msg.id)}
                        className="px-3 py-1.5 rounded-lg bg-error text-on-error text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[15px]">refresh</span>
                        <span>Qayta yuborish</span>
                      </button>
                    )}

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

          {filtered.length === 0 && (
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center text-sm text-outline">
              Filtr shartlariga mos xabarlar topilmadi.
            </div>
          )}
        </section>

        <div className="rounded-xl bg-surface-container-low dark:bg-slate-900/60 border border-surface-container dark:border-slate-800 p-3.5 text-xs text-outline dark:text-slate-400">
          DLR (Delivery Report) ma’lumotlari Eskiz.uz va Telegram Bot API provayderlaridan real vaqt
          rejimida qabul qilinadi.
        </div>
      </div>
    </AppShell>
  );
};
