import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';

export const TelegramBotScreen: React.FC = () => {
  const {
    telegramBot,
    verifyTelegramBot,
    disconnectTelegramBot,
    regenerateTelegramCode,
    navigate,
    showToast,
  } = useApp();

  const [secondsLeft, setSecondsLeft] = useState<number>(telegramBot.expiresInSeconds || 300);
  const [checking, setChecking] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    setSecondsLeft(telegramBot.expiresInSeconds);
  }, [telegramBot.verificationCode, telegramBot.expiresInSeconds]);

  useEffect(() => {
    if (telegramBot.linked) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [telegramBot.linked]);

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const botHref =
    telegramBot.deepLink ||
    `https://t.me/${(telegramBot.botUsername || 'OlibKelBot').replace(/^@/, '')}`;

  const handleCopyCode = () => {
    if (!telegramBot.verificationCode) return;
    navigator.clipboard?.writeText(telegramBot.verificationCode).catch(() => {});
    showToast(`Tasdiqlash kodi nusxalandi: ${telegramBot.verificationCode}`, 'content_copy');
  };

  const handleVerify = async () => {
    if (checking) return;
    setChecking(true);
    try {
      await verifyTelegramBot();
    } finally {
      setChecking(false);
    }
  };

  const handleRegenerate = async () => {
    if (regenerating) return;
    setRegenerating(true);
    try {
      await regenerateTelegramCode();
    } finally {
      setRegenerating(false);
    }
  };

  const handleDisconnect = async () => {
    if (disconnecting) return;
    setDisconnecting(true);
    try {
      await disconnectTelegramBot();
    } finally {
      setDisconnecting(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Telegram Bot Ulanishi"
      headerBadge={
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
            telegramBot.linked
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
          }`}
        >
          {telegramBot.linked ? 'Ulangan' : 'Ulanmagan'}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => navigate('store-notifications')}
          className="px-3 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">tune</span>
          <span className="hidden sm:inline">Qoidalar</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-12 max-w-3xl mx-auto">
        {/* Bot Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-sky-950 to-sky-700 text-white p-5 sm:p-6 shadow-md space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[30px] text-sky-200">
                  smart_toy
                </span>
              </div>
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold">{telegramBot.botTitle}</h2>
                <p className="text-xs sm:text-sm font-mono text-sky-200">
                  {telegramBot.botUsername}
                </p>
              </div>
            </div>

            <span
              className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                telegramBot.linked
                  ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30'
                  : 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
              }`}
            >
              {telegramBot.linked ? 'Faol ulangan' : 'Ulanish kutilmoqda'}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
            Yangi buyurtmalar, Z-hisobotlar, kam qoldiq va qarz eslatmalarini to‘g‘ridan-to‘g‘ri
            Telegram orqali bepul va tezkor qabul qiling.
          </p>
        </section>

        {/* Connected State vs Onboarding Flow */}
        {telegramBot.linked ? (
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">verified_user</span>
                </div>
                <div>
                  <div className="text-sm font-bold text-on-surface dark:text-white">
                    {telegramBot.connectedUsername || 'Ulangan Telegram hisob'}
                  </div>
                  <div className="text-xs text-outline dark:text-slate-400">
                    {telegramBot.connectedAtLabel || 'Tasdiqlangan Telegram hisob'}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
                Faol ulanish
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={checking}
                onClick={handleVerify}
                className="h-11 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-60 text-on-primary text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className={`material-symbols-outlined text-[18px] ${checking ? 'animate-spin' : ''}`}>
                  {checking ? 'progress_activity' : 'refresh'}
                </span>
                <span>{checking ? 'Yangilanmoqda...' : 'Holatni yangilash'}</span>
              </button>
              <button
                type="button"
                disabled={disconnecting}
                onClick={handleDisconnect}
                className="h-11 rounded-xl bg-error-container/75 hover:bg-error-container disabled:opacity-60 text-error text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">link_off</span>
                <span>{disconnecting ? 'Uzilmoqda...' : 'Ulanishni uzish'}</span>
              </button>
            </div>
          </section>
        ) : (
          <div className="space-y-4">
            {/* Step 1 */}
            <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  Telegram botni oching va /start bosing
                </h3>
              </div>
              <p className="text-xs text-outline dark:text-slate-400 leading-relaxed pl-9">
                Quyidagi tugma orqali rasmiy {telegramBot.botUsername} botiga o‘ting va muloqotni
                boshlang.
              </p>
              <div className="pl-9">
                <a
                  href={botHref}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => showToast('Telegram bot havolasi ochildi', 'open_in_new')}
                  className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs"
                >
                  <span className="material-symbols-outlined text-[17px]">open_in_new</span>
                  <span>Botni ochish ({telegramBot.botUsername})</span>
                </a>
              </div>
            </section>

            {/* Step 2 */}
            <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <h3 className="text-sm font-bold text-on-surface dark:text-white">
                    Tasdiqlash kodini botga yuboring
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-surface-container-low dark:bg-slate-800 text-[11px] font-mono font-bold text-outline tabular-nums">
                  {mm}:{ss}
                </span>
              </div>

              <div className="bg-surface-container-low dark:bg-slate-800/70 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="font-mono text-2xl font-extrabold tracking-widest text-on-surface dark:text-white select-all">
                  {telegramBot.verificationCode || 'Kod yaratilmagan'}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!telegramBot.verificationCode}
                    onClick={handleCopyCode}
                    className="px-3.5 h-9 rounded-lg bg-primary disabled:opacity-50 text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">content_copy</span>
                    <span>Nusxalash</span>
                  </button>
                  <button
                    type="button"
                    disabled={regenerating}
                    aria-label="Yangi kod yaratish"
                    onClick={handleRegenerate}
                    className="w-9 h-9 rounded-lg bg-surface-container dark:bg-slate-700 disabled:opacity-50 flex items-center justify-center text-on-surface dark:text-slate-200 cursor-pointer"
                  >
                    <span className={`material-symbols-outlined text-[18px] ${regenerating ? 'animate-spin' : ''}`}>
                      refresh
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {/* Step 3 Verify Button */}
            <button
              type="button"
              disabled={checking}
              onClick={handleVerify}
              className="w-full h-12 rounded-2xl bg-primary hover:bg-primary-container disabled:opacity-75 text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <span
                className={`material-symbols-outlined text-[20px] ${checking ? 'animate-spin' : ''}`}
              >
                {checking ? 'progress_activity' : 'verified'}
              </span>
              <span>{checking ? 'Tekshirilmoqda...' : 'Ulanishni tekshirish'}</span>
            </button>
          </div>
        )}

        {/* Benefits Overview */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
            Bot orqali keladigan xabarlar
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              { icon: 'shopping_bag', title: 'Yangi onlayn buyurtmalar', desc: 'Tushishi bilan ovozli signal' },
              { icon: 'point_of_sale', title: 'Kunlik Z-hisobot', desc: 'Kassa yopilganda naqd va karta tushumi' },
              { icon: 'inventory_2', title: 'Ombor kam qoldig‘i', desc: 'Minimum chegara oshganda ogohlantirish' },
              { icon: 'security', title: 'Xodimlar audit signali', desc: 'Vozvrat va maosh o‘zgarishlari nazorati' },
            ].map((b) => (
              <div
                key={b.title}
                className="p-3 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/60 flex items-start gap-2.5"
              >
                <span className="material-symbols-outlined text-[19px] text-primary shrink-0 mt-0.5">
                  {b.icon}
                </span>
                <div>
                  <div className="text-xs font-bold text-on-surface dark:text-white">{b.title}</div>
                  <div className="text-[11px] text-outline dark:text-slate-400 mt-0.5">
                    {b.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
