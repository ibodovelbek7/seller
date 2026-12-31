import React, { useCallback, useEffect, useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { getReadableErrorMessage } from '../services/apiClient';
import {
  profileNotificationsApi,
  type NotificationPreferencesDto,
} from '../services/profileNotificationsApi';

type Preferences = NotificationPreferencesDto['preferences'];
type Channel = 'push_enabled' | 'sound_enabled' | 'telegram_enabled';

const CHANNELS: { key: Channel; label: string }[] = [
  { key: 'push_enabled', label: 'Ilova' },
  { key: 'telegram_enabled', label: 'Telegram' },
  { key: 'sound_enabled', label: 'Ovoz' },
];

const CATEGORIES: { key: string; title: string; desc: string; icon: string }[] = [
  { key: 'NEW_ORDERS', title: 'Buyurtmalar', desc: 'Yangi buyurtma, bekor qilish, kuryer topilmasligi', icon: 'receipt_long' },
  { key: 'INVENTORY', title: 'Ombor', desc: 'Kam qolgan va tugagan mahsulotlar', icon: 'inventory_2' },
  { key: 'REVIEWS', title: 'Sharhlar', desc: 'Mijozlarning yangi baholari', icon: 'star' },
  { key: 'FINANCE', title: 'Moliya', desc: 'To‘lovlar, nasiya va xarajatlar', icon: 'payments' },
  { key: 'STAFF', title: 'Xodimlar', desc: 'Taklif, ish haqi va smena', icon: 'group' },
  { key: 'SYSTEM', title: 'Tizim', desc: 'Kirish, qurilma va yangiliklar', icon: 'settings' },
];

/** Server qoidasi: yozilmagan turkumda hamma kanal yoqilgan. */
const DEFAULT_CHANNELS = { push_enabled: true, sound_enabled: true, telegram_enabled: true };

export const StoreNotificationsScreen: React.FC = () => {
  const { stores, selectedStoreId, telegramBot, navigate, goBack, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeId = store ? Number(store.id) : undefined;
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let active = true;
    setPrefs(null);
    setError(null);
    profileNotificationsApi
      .getNotificationPreferences(storeId)
      .then((res) => {
        if (active) setPrefs(res.preferences);
      })
      .catch((err) => {
        if (active) setError(getReadableErrorMessage(err, 'Bildirishnoma qoidalarini yuklab bo‘lmadi'));
      });
    return () => {
      active = false;
    };
  }, [storeId, attempt]);

  const channelsOf = (key: string) => prefs?.category_channels[key] ?? DEFAULT_CHANNELS;

  const toggleGlobal = (channel: Channel) =>
    setPrefs((prev) => prev && { ...prev, [channel]: !prev[channel] });

  const toggleCategory = (key: string, channel: Channel) =>
    setPrefs((prev) => {
      if (!prev) return prev;
      const current = prev.category_channels[key] ?? DEFAULT_CHANNELS;
      return {
        ...prev,
        category_channels: { ...prev.category_channels, [key]: { ...current, [channel]: !current[channel] } },
      };
    });

  const handleSave = async () => {
    if (!prefs || saving) return;
    setSaving(true);
    try {
      await profileNotificationsApi.updateNotificationPreferences(prefs, storeId);
      showToast('Bildirishnoma qoidalari saqlandi', 'notifications_active');
      goBack();
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Qoidalarni saqlab bo‘lmadi'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const chip = (on: boolean, disabled: boolean, label: string, onClick: () => void) => (
    <button
      key={label}
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
        on
          ? 'bg-secondary-container text-on-secondary-container'
          : 'bg-surface-container-low dark:bg-slate-800 text-outline line-through'
      }`}
    >
      {label}
    </button>
  );

  return (
    <AppShell mode="stack" title="Bildirishnoma qoidalari" subtitle={store?.name}>
      <div className="flex flex-col gap-4 pb-24 max-w-4xl mx-auto">
        {error && <ErrorRetryBanner message={error} onRetry={retry} />}
        {!prefs && !error && <ListRowSkeleton rows={6} />}
        {prefs && (
          <>
            <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-3">
              <div>
                <h3 className="text-sm font-bold text-on-surface dark:text-white">Umumiy kanallar</h3>
                <p className="text-xs text-outline mt-0.5">Bu yerda o‘chirilgan kanal barcha turlar uchun o‘chadi.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {CHANNELS.map((c) => chip(prefs[c.key], false, c.label, () => toggleGlobal(c.key)))}
              </div>
              {!telegramBot.linked && (
                <button
                  type="button"
                  onClick={() => navigate('telegram-bot')}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  Telegram bot ulanmagan. Ulash
                </button>
              )}
            </section>

            {CATEGORIES.map((cat) => {
              const channels = channelsOf(cat.key);
              return (
                <section
                  key={cat.key}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="material-symbols-outlined text-[22px] text-primary shrink-0">{cat.icon}</span>
                    <div>
                      <h3 className="text-sm font-bold text-on-surface dark:text-white">{cat.title}</h3>
                      <p className="text-xs text-outline">{cat.desc}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {CHANNELS.map((c) =>
                      chip(channels[c.key] && prefs[c.key], !prefs[c.key], c.label, () => toggleCategory(cat.key, c.key))
                    )}
                  </div>
                </section>
              );
            })}

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="h-12 rounded-xl bg-primary text-on-primary text-sm font-bold disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </>
        )}
      </div>
    </AppShell>
  );
};
