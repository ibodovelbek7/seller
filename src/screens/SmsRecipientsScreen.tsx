import React, { useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { Pager } from '../components/Pager';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useServerData } from '../hooks/useServerData';
import { profileNotificationsApi } from '../services/profileNotificationsApi';
import { SmsRecipientRole } from '../types';
import { formatReceiptTime } from '../utils/dateFormat';
import { maskPhone, SMS_ROLE_LABELS, smsTypeLabel } from '../utils/smsLabels';

const PAGE_LIMIT = 30;

export const SmsRecipientsScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate } = useApp();
  const [searchInput, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | SmsRecipientRole>('all');
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const search = useDebouncedValue(searchInput.trim());
  const scope = [store?.id ?? '', roleFilter, search].join('|');
  const [pageState, setPageState] = useState({ scope, page: 1 });
  const page = pageState.scope === scope ? pageState.page : 1;
  const { data, error, isLoading, reload } = useServerData(
    store ? `${scope}|${page}` : null,
    (signal) =>
      profileNotificationsApi.getSmsRecipients(
        {
          store_id: Number(store.id),
          role: roleFilter === 'all' ? undefined : roleFilter,
          search: search || undefined,
          page,
          limit: PAGE_LIMIT,
        },
        signal
      ),
    { scope, errorText: 'Qabul qiluvchilarni yuklab bo‘lmadi' }
  );

  const recipients = (data?.items ?? []).map((item) => {
    // Bir xil nomli turlar bitta yorliqda jamlanadi
    const categories: Record<string, number> = {};
    for (const kind of item.kinds) {
      const label = smsTypeLabel(kind.sms_type, kind.sms_category);
      categories[label] = (categories[label] ?? 0) + kind.count;
    }
    return {
      key: `${item.phone_number}-${item.role}`,
      phone: item.phone_number,
      name: SMS_ROLE_LABELS[item.role],
      role: item.role,
      maskedPhone: maskPhone(item.phone_number),
      totalCount: item.total,
      deliveredCount: item.sent,
      categories,
      lastDate: formatReceiptTime(item.last_at),
    };
  });

  const roleLabels: Record<SmsRecipientRole, { label: string; badge: string }> = {
    debtor: { label: 'Qarzdor', badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' },
    customer: { label: 'Xaridor', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
    staff: { label: 'Xodim', badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' },
    owner: { label: 'Do‘kon egasi', badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  };

  return (
    <AppShell mode="stack" title="SMS qabul qiluvchilar">
      <div className="space-y-4 max-w-4xl mx-auto">
        {/* Search & Role Tabs */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <div className="relative">
            <span className="material-symbols-outlined text-[20px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Telefon raqami bo‘yicha qidirish..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'Barchasi' },
                { id: 'debtor', label: 'Qarzdorlar' },
                { id: 'staff', label: 'Xodimlar' },
                { id: 'customer', label: 'Mijozlar' },
                { id: 'owner', label: 'Do‘kon egasi' },
              ] as { id: 'all' | SmsRecipientRole; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleFilter(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  roleFilter === tab.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Privacy Notice */}
        <div className="rounded-xl bg-surface-container-low dark:bg-slate-900/70 border border-surface-container dark:border-slate-800 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-on-surface-variant dark:text-slate-300">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0">lock</span>
          <span>
            Maxfiylik siyosati: telefon raqamlar yashirilgan holda ko‘rsatiladi (+998 90 ••• 12 34).
          </span>
        </div>

        {/* Spend Share Bento Summary */}
        <div className="rounded-2xl bg-gradient-to-r from-primary to-primary-container text-on-primary p-4 shadow-sm flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-white/80">Tanlangan guruh bo‘yicha oxirgi 30 kun</div>
            <div className="text-xl font-extrabold mt-0.5 tabular-nums">
              {data
                ? `${data.summary.recipients} ta raqam · ${data.summary.messages} ta SMS`
                : '—'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('sms-history')}
            className="px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold cursor-pointer shrink-0"
          >
            Barcha tarix
          </button>
        </div>

        {/* Recipient Cards */}
        <div className="space-y-3">
          {error && <ErrorRetryBanner message={error} onRetry={() => reload()} />}
          {isLoading && !data && <ListRowSkeleton rows={4} />}
          {recipients.map((rec) => {
            const deliveryPct = Math.floor((rec.deliveredCount / Math.max(1, rec.totalCount)) * 100);
            const initials = rec.name
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0])
              .join('')
              .toUpperCase();

            return (
              <div
                key={rec.key}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-primary/10 text-primary font-extrabold text-sm flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-on-surface dark:text-white truncate">
                          {rec.name}
                        </h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            roleLabels[rec.role].badge
                          }`}
                        >
                          {roleLabels[rec.role].label}
                        </span>
                      </div>
                      <p className="text-xs text-outline dark:text-slate-400 font-mono mt-0.5">
                        {rec.maskedPhone} · Oxirgi: {rec.lastDate}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-on-surface dark:text-white tabular-nums">
                      {rec.totalCount} ta SMS
                    </div>
                  </div>
                </div>

                {/* Delivery rate bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-outline dark:text-slate-400">Yuborilgan SMS ulushi</span>
                    <span
                      className={`font-bold ${
                        deliveryPct === 100 ? 'text-primary' : 'text-amber-600'
                      }`}
                    >
                      {deliveryPct}% ({rec.deliveredCount}/{rec.totalCount})
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        deliveryPct === 100 ? 'bg-primary' : 'bg-amber-500'
                      }`}
                      style={{ width: `${deliveryPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {Object.entries(rec.categories).map(([cat, count]) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-[11px] text-on-surface-variant dark:text-slate-300 font-medium"
                      >
                        {cat}: {count}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navigate('sms-history', { smsRecipientFilter: rec.phone })
                    }
                    className="px-3 py-1.5 rounded-xl bg-secondary-container/70 hover:bg-secondary-container text-on-secondary-container text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <span>SMS tarixini ochish</span>
                    <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                  </button>
                </div>
              </div>
            );
          })}

          {data && recipients.length === 0 && (
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center text-sm text-outline">
              So‘rov bo‘yicha qabul qiluvchilar topilmadi.
            </div>
          )}
        </div>

        <Pager
          info={data?.pagination}
          onPage={(next) => setPageState({ scope, page: next })}
          disabled={isLoading}
        />
      </div>
    </AppShell>
  );
};
