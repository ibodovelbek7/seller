import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { apiConfig } from '../services/apiClient';
import { profileNotificationsApi } from '../services/profileNotificationsApi';
import { isTelegramLinked } from '../utils/apiMappers';
import {
  isTelegramReminderSnoozed,
  safeTelegramUrl,
  snoozeTelegramReminder,
} from '../utils/telegramReminder';

/**
 * Optional reminder on the dashboard while the account has no Telegram link.
 * It stays hidden when the status is unknown, so a failed request never nags.
 */
export const TelegramReminder: React.FC = () => {
  const { navigate, showToast } = useApp();
  const userId = apiConfig.getUserId();
  const [visible, setVisible] = useState(false);
  const [opening, setOpening] = useState(false);

  const isLinked = useCallback(
    async () => isTelegramLinked(await profileNotificationsApi.getTelegramStatus()),
    []
  );

  useEffect(() => {
    if (!apiConfig.getAccessToken() || isTelegramReminderSnoozed(window.localStorage, userId)) return;
    let active = true;
    isLinked()
      .then((linked) => active && setVisible(!linked))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isLinked, userId]);

  // The seller comes back from Telegram: hide the reminder once it is linked.
  useEffect(() => {
    if (!visible) return;
    let active = true;
    const recheck = () => {
      if (document.visibilityState !== 'visible') return;
      isLinked()
        .then((linked) => {
          if (!active || !linked) return;
          active = false;
          setVisible(false);
          showToast('Telegram bot muvaffaqiyatli ulandi', 'verified');
        })
        .catch(() => {});
    };
    window.addEventListener('focus', recheck);
    document.addEventListener('visibilitychange', recheck);
    return () => {
      active = false;
      window.removeEventListener('focus', recheck);
      document.removeEventListener('visibilitychange', recheck);
    };
  }, [visible, isLinked, showToast]);

  if (!visible) return null;

  const openBot = async () => {
    if (opening) return;
    // Opened inside the click, otherwise the browser blocks it as a popup.
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      navigate('telegram-bot');
      return;
    }
    tab.opener = null;
    setOpening(true);
    try {
      const code = await profileNotificationsApi.createTelegramLinkCode();
      const url = safeTelegramUrl(code?.deep_link);
      if (!url) throw new Error('telegram link missing');
      tab.location.replace(url);
    } catch {
      tab.close();
      navigate('telegram-bot');
    } finally {
      setOpening(false);
    }
  };

  const later = () => {
    snoozeTelegramReminder(window.localStorage, userId);
    setVisible(false);
  };

  return (
    <section
      aria-label="Telegram botga ulanish"
      className="rounded-2xl p-4 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-900 flex flex-col sm:flex-row sm:items-center gap-3"
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <span className="w-10 h-10 rounded-full bg-sky-600 text-white flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[20px]">send</span>
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-on-surface dark:text-white">
            Telegram botimizga ham ulaning
          </h2>
          <p className="text-xs text-on-surface-variant dark:text-slate-300 mt-0.5 leading-relaxed">
            Yangi buyurtmalar haqida Telegramda ham xabar oling va yanada qulayroq ishlashni
            boshlang.
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={openBot}
          disabled={opening}
          className="flex-1 sm:flex-none h-10 px-4 rounded-full bg-sky-700 hover:bg-sky-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          {opening ? 'Ochilmoqda...' : 'Botga ulanish'}
        </button>
        <button
          type="button"
          onClick={later}
          className="h-10 px-3 rounded-full text-xs font-semibold text-on-surface-variant dark:text-slate-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 cursor-pointer"
        >
          Keyinroq
        </button>
      </div>
    </section>
  );
};
