import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { NotificationAudience, StoreNotificationConfig } from '../types';

const AUDIENCE_TABS: { id: NotificationAudience | 'all'; label: string; icon: string }[] = [
  { id: 'all', label: 'Barchasi', icon: 'apps' },
  { id: 'owner', label: 'Do‘kon egasi', icon: 'shield_person' },
  { id: 'staff', label: 'Xodimlar', icon: 'badge' },
  { id: 'debtors', label: 'Qarzdorlar', icon: 'credit_score' },
  { id: 'customers', label: 'Mijozlar', icon: 'shopping_bag' },
];

export const StoreNotificationsScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    storeNotifications,
    telegramBot,
    updateStoreNotifications,
    navigate,
    goBack,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [draft, setDraft] = useState<StoreNotificationConfig>(storeNotifications);
  const [audienceFilter, setAudienceFilter] = useState<NotificationAudience | 'all'>('all');
  const [expandedPreviewId, setExpandedPreviewId] = useState<string | null>(null);
  const [isFiltering, setIsFiltering] = useState(false);

  useEffect(() => {
    setDraft(storeNotifications);
  }, [storeNotifications]);

  const handleAudienceSelect = (next: NotificationAudience | 'all') => {
    if (next === audienceFilter) return;
    setAudienceFilter(next);
    setIsFiltering(true);
    window.setTimeout(() => setIsFiltering(false), 160);
  };

  const visibleEvents =
    audienceFilter === 'all'
      ? draft.events
      : draft.events.filter((e) => e.audience === audienceFilter);

  const toggleEventMaster = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      events: prev.events.map((ev) => (ev.id === id ? { ...ev, enabled: !ev.enabled } : ev)),
    }));
  };

  const toggleEventChannel = (id: string, channel: 'push' | 'telegram' | 'sms') => {
    setDraft((prev) => ({
      ...prev,
      events: prev.events.map((ev) =>
        ev.id === id
          ? {
              ...ev,
              channels: { ...ev.channels, [channel]: !ev.channels[channel] },
            }
          : ev
      ),
    }));
  };

  const handleSave = () => {
    updateStoreNotifications(draft);
    goBack();
  };

  return (
    <AppShell
      mode="stack"
      title="Bildirishnoma Qoidalari"
      headerBadge={
        <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
          {store.branchId}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => navigate('telegram-bot')}
          className="px-3 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">smart_toy</span>
          <span className="hidden sm:inline">Telegram Bot</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-24 max-w-4xl mx-auto">
        {/* Telegram Bot Quick Link Banner */}
        <button
          type="button"
          onClick={() => navigate('telegram-bot')}
          className="w-full text-left bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 flex items-center justify-between gap-3 hover:border-primary/40 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                telegramBot.linked
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-tertiary-fixed/70 text-tertiary dark:bg-indigo-950/60 dark:text-indigo-300'
              }`}
            >
              <span className="material-symbols-outlined text-[21px]">send</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-on-surface dark:text-white truncate">
                  {telegramBot.botUsername}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    telegramBot.linked
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {telegramBot.linked ? 'Ulangan' : 'Ulanmagan'}
                </span>
              </div>
              <p className="text-xs text-outline dark:text-slate-400 truncate mt-0.5">
                {telegramBot.linked
                  ? `${telegramBot.connectedUsername} ga bepul xabarnomalar yuborilmoqda`
                  : 'Telegram botni ulab bepul tezkor hisobotlar oling'}
              </p>
            </div>
          </div>
          <span className="material-symbols-outlined text-[19px] text-outline shrink-0">
            chevron_right
          </span>
        </button>

        {/* General Constraints Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-on-surface dark:text-white">
                Umumiy cheklovlar va tinch soatlar
              </h2>
              <p className="text-xs text-outline dark:text-slate-400">
                Mijozlar va qarzdorlarni bezovta qilmaslik qoidalari
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.quietHoursEnabled}
              onClick={() =>
                setDraft((prev) => ({ ...prev, quietHoursEnabled: !prev.quietHoursEnabled }))
              }
              className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer ${
                draft.quietHoursEnabled
                  ? 'bg-primary justify-end'
                  : 'bg-surface-container-highest dark:bg-slate-700 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-surface-container-low dark:bg-slate-800/70 rounded-xl p-3">
              <div className="text-[11px] text-outline dark:text-slate-400">Tinch soatlar</div>
              <input
                type="text"
                disabled={!draft.quietHoursEnabled}
                value={draft.quietHoursLabel}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, quietHoursLabel: e.target.value }))
                }
                className="w-full bg-transparent text-xs font-bold text-on-surface dark:text-white mt-1 focus:outline-none disabled:opacity-50"
              />
            </div>

            <div className="bg-surface-container-low dark:bg-slate-800/70 rounded-xl p-3">
              <div className="text-[11px] text-outline dark:text-slate-400">Eslatma chastotasi</div>
              <select
                value={draft.frequencyLabel}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, frequencyLabel: e.target.value }))
                }
                className="w-full bg-transparent text-xs font-bold text-on-surface dark:text-white mt-1 focus:outline-none"
              >
                <option value="Har 2 soatda">Har 2 soatda</option>
                <option value="Kuniga 1 marta">Kuniga 1 marta</option>
                <option value="Darhol (real vaqt)">Darhol (real vaqt)</option>
              </select>
            </div>

            <div className="bg-surface-container-low dark:bg-slate-800/70 rounded-xl p-3">
              <div className="text-[11px] text-outline dark:text-slate-400">Kunlik xabar limiti</div>
              <input
                type="number"
                value={draft.dailyLimit}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    dailyLimit: Math.max(50, Number(e.target.value) || 500),
                  }))
                }
                className="w-full bg-transparent text-xs font-bold text-on-surface dark:text-white tabular-nums mt-1 focus:outline-none"
              />
            </div>
          </div>

          {/* SMS Spend Alert Threshold Bar */}
          <div className="bg-surface-container-low/80 dark:bg-slate-800/50 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-on-surface-variant dark:text-slate-300 font-medium">
                SMS sarf ogohlantirish chegarasi ({formatSum(draft.smsBudgetAmount)} so‘m)
              </span>
              <span className="font-bold text-primary dark:text-emerald-400 tabular-nums">
                {draft.smsBudgetThresholdPct}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-surface-container-highest dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${Math.min(100, draft.smsBudgetThresholdPct)}%` }}
              />
            </div>
          </div>
        </section>

        {/* Audience Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {AUDIENCE_TABS.map((tab) => {
            const active = audienceFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleAudienceSelect(tab.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Event Rule Cards */}
        {isFiltering ? (
          <ListRowSkeleton rows={3} />
        ) : (
          <div className="space-y-3">
            {visibleEvents.map((ev) => {
              const previewOpen = expandedPreviewId === ev.id;
              const toneCls =
                ev.iconTone === 'danger'
                  ? 'bg-error-container text-error'
                  : ev.iconTone === 'tertiary'
                  ? 'bg-tertiary-fixed/70 text-tertiary dark:bg-indigo-950/60 dark:text-indigo-300'
                  : ev.iconTone === 'secondary'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'bg-secondary-container text-primary';

              return (
                <article
                  key={ev.id}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${toneCls}`}
                      >
                        <span className="material-symbols-outlined text-[20px]">{ev.icon}</span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-on-surface dark:text-white">
                          {ev.title}
                        </h3>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-slate-800 text-[10px] font-semibold text-outline dark:text-slate-400">
                          {ev.targetRoleBadge}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={ev.enabled}
                      onClick={() => toggleEventMaster(ev.id)}
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer ${
                        ev.enabled
                          ? 'bg-primary justify-end'
                          : 'bg-surface-container-highest dark:bg-slate-700 justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                    </button>
                  </div>

                  {/* Channel Toggle Chips */}
                  <div
                    className={`flex items-center justify-between gap-2 pt-1 flex-wrap ${
                      !ev.enabled ? 'opacity-45 pointer-events-none' : ''
                    }`}
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(
                        [
                          { key: 'push', label: 'Push (Bepul)', icon: 'notifications' },
                          { key: 'telegram', label: 'Telegram (Bepul)', icon: 'send' },
                          { key: 'sms', label: 'SMS (Pullik)', icon: 'sms' },
                        ] as const
                      ).map((ch) => {
                        const on = ev.channels[ch.key];
                        return (
                          <button
                            key={ch.key}
                            type="button"
                            onClick={() => toggleEventChannel(ev.id, ch.key)}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
                              on
                                ? 'bg-secondary-container text-on-secondary-container'
                                : 'bg-surface-container-low dark:bg-slate-800 text-outline'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[14px]">{ch.icon}</span>
                            <span>{ch.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedPreviewId(previewOpen ? null : ev.id)}
                      className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Namuna</span>
                      <span className="material-symbols-outlined text-[16px]">
                        {previewOpen ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>
                  </div>

                  {previewOpen && (
                    <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70 text-xs text-on-surface-variant dark:text-slate-300 border-l-2 border-primary">
                      “{ev.previewText}”
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Info Banner */}
        <section className="rounded-2xl bg-secondary-container/35 dark:bg-emerald-950/20 border border-primary/15 p-3.5 flex items-start gap-2.5 text-xs text-on-surface-variant dark:text-slate-300">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">
            info
          </span>
          <p className="leading-relaxed">
            Push va Telegram kanallari cheksiz va bepul. SMS kanali esa faqat muhim eslatmalar
            uchun Eskiz.uz balansi hisobidan yuboriladi.
          </p>
        </section>

        {/* Sticky Save Footer */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-surface-container dark:border-slate-800 px-4 py-3 pb-safe">
          <div className="max-w-4xl mx-auto flex items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              className="w-1/3 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Orqaga
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">save</span>
              <span>Umumiy sozlamalarni saqlash</span>
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
