import React from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

export const SmsDetailScreen: React.FC = () => {
  const { smsMessages, selectedSmsId, retrySmsMessage, navigate, showToast } = useApp();

  const msg = smsMessages.find((m) => m.id === selectedSmsId) || smsMessages[0];

  if (!msg) {
    return (
      <AppShell mode="stack" title="Xabar tafsilotlari">
        <div className="p-6 text-center text-sm text-outline">Xabar topilmadi.</div>
      </AppShell>
    );
  }

  const maxChars = msg.encoding.includes('Unicode') ? 70 : 160;
  const fillPct = Math.min(100, Math.round((msg.charCount / (maxChars * msg.segments)) * 100));

  const copyTechnicalLog = () => {
    const payload = {
      id: msg.id,
      externalId: msg.externalId,
      channel: msg.channel,
      provider: msg.provider,
      dlrCode: msg.dlrCode,
      status: msg.status,
      encoding: msg.encoding,
      charCount: msg.charCount,
      segments: msg.segments,
      costUzs: msg.cost,
      deliveredAt: msg.deliveredAtLabel,
      referenceCode: msg.referenceCode,
    };
    navigator.clipboard?.writeText(JSON.stringify(payload, null, 2));
    showToast('Texnik JSON log buferga nusxalandi', 'data_object');
  };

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
                  ? 'Muvaffaqiyatli yetkazildi'
                  : msg.status === 'failed'
                  ? 'Yetkazib berishda xatolik yuz berdi'
                  : 'Operator navbatida kutilmoqda'}
              </div>
              <p className="text-xs text-on-surface-variant dark:text-slate-300 mt-0.5">
                DLR Kodi: <strong className="font-mono">{msg.dlrCode}</strong> · {msg.deliveredAtLabel}
              </p>
              {msg.errorReason && (
                <p className="text-xs text-error font-semibold mt-1">{msg.errorReason}</p>
              )}
            </div>
          </div>

          {msg.status === 'failed' && (
            <button
              type="button"
              onClick={() => retrySmsMessage(msg.id)}
              className="px-4 py-2.5 rounded-xl bg-error text-on-error text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              <span>Qayta yuborish</span>
            </button>
          )}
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
            Shablon: <strong className="text-on-surface dark:text-white">{msg.templateName}</strong>
          </div>
        </section>

        {/* Segment & Billing Breakdown */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-on-surface dark:text-white">
              SMS segmentlari tahlili
            </h2>
            <span className="text-xs font-bold text-primary">{msg.encoding}</span>
          </div>
          <div className="h-2.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full bg-primary" style={{ width: `${fillPct}%` }} />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 text-center">
            <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="text-[11px] text-outline">Belgilar soni</div>
              <div className="text-sm font-extrabold text-on-surface dark:text-white tabular-nums">
                {msg.charCount} ta
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="text-[11px] text-outline">Segmentlar</div>
              <div className="text-sm font-extrabold text-on-surface dark:text-white tabular-nums">
                {msg.segments} ta
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="text-[11px] text-outline">Yechilgan summa</div>
              <div className="text-sm font-extrabold text-primary tabular-nums">
                {msg.cost > 0 ? `${formatSum(msg.cost)} so‘m` : 'Bepul'}
              </div>
            </div>
          </div>
        </section>

        {/* Recipient & Branch Metadata */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-on-surface dark:text-white">
            Mijoz va filial ma’lumotlari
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
              <div className="text-outline">Mas’ul / Operator</div>
              <div className="font-bold text-sm text-on-surface dark:text-white mt-0.5">
                {msg.cashierName}
              </div>
            </div>
          </div>
        </section>

        {/* 4-Step Delivery Chronology */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-on-surface dark:text-white">
            Yetkazib berish xronologiyasi
          </h2>
          <div className="space-y-3">
            {[
              { step: '1. Triggerga asosan xabar yaratildi', time: msg.dateLabel, done: true },
              { step: `2. ${msg.provider} shlyuziga uzatildi`, time: '0.4 sek', done: true },
              { step: '3. Operator tarmog‘i qabul qildi', time: '1.1 sek', done: msg.status !== 'pending' },
              {
                step:
                  msg.status === 'delivered'
                    ? '4. Abonent qurilmasiga yetkazildi (DLR OK)'
                    : msg.status === 'failed'
                    ? '4. Abonentga yetkazilmadi (DLR Xato)'
                    : '4. Yetkazilish tasdig‘i kutilmoqda',
                time: msg.deliveredAtLabel,
                done: msg.status === 'delivered',
              },
            ].map((item) => (
              <div key={item.step} className="flex items-center justify-between text-xs gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      item.done ? 'bg-primary' : 'bg-outline-variant'
                    }`}
                  />
                  <span className="font-medium text-on-surface dark:text-slate-200">{item.step}</span>
                </div>
                <span className="text-outline font-mono shrink-0">{item.time}</span>
              </div>
            ))}
          </div>
        </section>

        {/* Duplicate Guard & Footer Actions */}
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] shrink-0">shield</span>
          <span>
            Anti-dublikat himoyasi: bir mijozga bir xil shablon 15 daqiqa ichida qayta yuborilmaydi.
          </span>
        </div>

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
          <button
            type="button"
            onClick={copyTechnicalLog}
            className="h-12 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface dark:text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">data_object</span>
            <span>Texnik logni nusxalash</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
