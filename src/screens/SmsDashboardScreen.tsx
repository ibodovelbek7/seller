import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { SmsCategory, SmsChannel, SmsRecipientRole } from '../types';

type SmsPeriod = 'today' | '7d' | 'feb' | 'jan';

const DAILY_SERIES = [
  18, 22, 19, 28, 34, 24, 15, 29, 36, 48, 31, 25, 20, 14,
  40, 56, 38, 27, 33, 29, 17, 26, 39, 44, 62, 51, 37, 45,
];

export const SmsDashboardScreen: React.FC = () => {
  const {
    smsMessages,
    smsBillingSettings,
    selectedStoreId,
    stores,
    navigate,
    sendSmsMessage,
    showToast,
  } = useApp();

  const [period, setPeriod] = useState<SmsPeriod>('feb');
  const [composeOpen, setComposeOpen] = useState(false);
  const [channel, setChannel] = useState<SmsChannel>('sms');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('+998 90 ');
  const [recipientRole, setRecipientRole] = useState<SmsRecipientRole>('customer');
  const [category, setCategory] = useState<SmsCategory>('order');
  const [purposeTitle, setPurposeTitle] = useState('Maxsus xabarnoma');
  const [body, setBody] = useState('');

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const multiplier = period === 'today' ? 0.08 : period === '7d' ? 0.3 : period === 'feb' ? 1 : 0.88;

  const stats = useMemo(() => {
    const smsOnly = smsMessages.filter((m) => m.channel === 'sms');
    const baseTotal = smsMessages.length + 1233;
    const totalCount = Math.max(smsMessages.length, Math.round(baseTotal * multiplier));
    const deliveredPct = smsMessages.length
      ? Math.round((smsMessages.filter((m) => m.status === 'delivered').length / smsMessages.length) * 100)
      : 95;
    const failedCount = Math.max(
      smsMessages.filter((m) => m.status === 'failed').length,
      Math.round(35 * multiplier)
    );
    const pendingCount = Math.max(
      smsMessages.filter((m) => m.status === 'pending').length,
      Math.round(25 * multiplier)
    );
    const totalSegments = Math.max(
      smsOnly.reduce((a, b) => a + b.segments, 0),
      Math.round(1842 * multiplier)
    );
    const monthlySpend = Math.round(totalSegments * smsBillingSettings.ratePerSegment);
    return {
      totalCount,
      deliveredCount: Math.max(0, totalCount - failedCount - pendingCount),
      deliveredPct,
      failedCount,
      pendingCount,
      totalSegments,
      monthlySpend,
    };
  }, [smsMessages, multiplier, smsBillingSettings.ratePerSegment]);

  const limitPct = Math.min(
    100,
    Math.round((stats.monthlySpend / Math.max(1, smsBillingSettings.monthlyLimit)) * 100)
  );

  const roleGroups: {
    role: SmsRecipientRole;
    label: string;
    icon: string;
    tone: string;
    share: number;
    amount: number;
  }[] = [
    {
      role: 'debtor',
      label: 'Qarzdorlar',
      icon: 'credit_score',
      tone: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
      share: 42,
      amount: Math.round(stats.monthlySpend * 0.42),
    },
    {
      role: 'customer',
      label: 'Xaridorlar',
      icon: 'shopping_bag',
      tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      share: 35,
      amount: Math.round(stats.monthlySpend * 0.35),
    },
    {
      role: 'staff',
      label: 'Do‘kon xodimlari',
      icon: 'badge',
      tone: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400',
      share: 14,
      amount: Math.round(stats.monthlySpend * 0.14),
    },
    {
      role: 'owner',
      label: 'Do‘kon egasi',
      icon: 'shield_person',
      tone: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      share: 9,
      amount: Math.round(stats.monthlySpend * 0.09),
    },
  ];

  const handleExportCsv = () => {
    const rows = [
      ['ID', 'Kanal', 'Qabul qiluvchi', 'Telefon', 'Maqsad', 'Segment', 'Narx (som)', 'Holat', 'Sana'].join(','),
      ...smsMessages.map((m) =>
        [
          m.externalId,
          m.channel.toUpperCase(),
          `"${m.recipientName}"`,
          m.maskedPhone,
          `"${m.purposeTitle}"`,
          m.segments,
          m.cost,
          m.status,
          `"${m.dateLabel}"`,
        ].join(',')
      ),
    ].join('\n');
    const blob = new Blob([rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sms-xarajatlar-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('SMS tahlil hisoboti CSV formatda yuklandi', 'download');
  };

  const handleSendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientName.trim() || !body.trim()) return;
    sendSmsMessage({
      storeId: store.id,
      channel,
      recipientName: recipientName.trim(),
      recipientRole,
      recipientPhone: recipientPhone.trim() || '+998 90 000 00 00',
      purposeTitle: purposeTitle.trim() || 'Tezkor xabar',
      category,
      body: body.trim(),
      templateName: 'Qo‘lda yuborilgan xabar',
    });
    setComposeOpen(false);
    setRecipientName('');
    setBody('');
  };

  const maxBar = Math.max(...DAILY_SERIES);

  return (
    <AppShell
      mode="stack"
      title="SMS Xarajatlari & Tahlil"
      rightAction={
        <button
          type="button"
          onClick={handleExportCsv}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container text-xs font-bold text-primary dark:text-emerald-400 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]">download</span>
          <span className="hidden sm:inline">Eksport</span>
        </button>
      }
    >
      <div className="space-y-5 max-w-5xl mx-auto">
        {/* Period Filter Pills & Quick Sub-Nav */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(
              [
                { id: 'today', label: 'Bugun' },
                { id: '7d', label: 'Oxirgi 7 kun' },
                { id: 'feb', label: 'Shu oy (Fevral)' },
                { id: 'jan', label: 'O‘tgan oy' },
              ] as { id: SmsPeriod; label: string }[]
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  period === p.id
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setComposeOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">send</span>
            <span>Yangi SMS xabarnoma yuborish</span>
          </button>
        </div>

        {/* Hero Monthly Spend & Limit Progress */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-emerald-950 to-primary text-white p-5 sm:p-6 shadow-md">
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-white/15 text-emerald-200 text-[11px] font-bold uppercase tracking-wider">
                  Eskiz.uz Shlyuz · Faol
                </span>
                <span className="text-xs text-white/75">{store.name}</span>
              </div>
              <p className="text-xs text-white/75">Joriy davr SMS xarajatlari</p>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-extrabold tabular-nums">
                  {formatSum(stats.monthlySpend)}
                </span>
                <span className="text-sm font-semibold text-emerald-200">so‘m</span>
              </div>
              <p className="text-xs text-white/80">
                Joriy balans:{' '}
                <strong className="text-white tabular-nums">
                  {formatSum(smsBillingSettings.balance)} so‘m
                </strong>{' '}
                (≈{' '}
                {Math.floor(
                  smsBillingSettings.balance / Math.max(1, smsBillingSettings.ratePerSegment)
                )}{' '}
                ta SMS)
              </p>
            </div>

            <div className="w-full lg:w-80 bg-black/25 backdrop-blur-sm rounded-2xl p-4 border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-white/80 font-medium">Oylik limit sarfi</span>
                <span className="font-bold text-emerald-300 tabular-nums">{limitPct}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    limitPct >= 85 ? 'bg-amber-400' : 'bg-emerald-400'
                  }`}
                  style={{ width: `${limitPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-white/70 tabular-nums">
                <span>Sarflandi: {formatSum(stats.monthlySpend)}</span>
                <span>Limit: {formatSum(smsBillingSettings.monthlyLimit)} so‘m</span>
              </div>
              <button
                type="button"
                onClick={() => navigate('sms-billing')}
                className="w-full py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
                <span>Balansni to‘ldirish &amp; Tariflar</span>
              </button>
            </div>
          </div>
        </section>

        {/* 6 Core Metric Bento Grid */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {
              label: 'Jami yuborilgan',
              value: `${formatSum(stats.totalCount)} ta`,
              icon: 'forum',
              tone: 'text-primary bg-secondary-container/70',
            },
            {
              label: 'Yetkazilgan',
              value: `${stats.deliveredPct}%`,
              sub: `${formatSum(stats.deliveredCount)} ta`,
              icon: 'mark_chat_read',
              tone: 'text-emerald-700 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300',
            },
            {
              label: 'Yetkazilmagan',
              value: `${stats.failedCount} ta`,
              icon: 'sms_failed',
              tone: 'text-error bg-error-container',
            },
            {
              label: 'Navbatda',
              value: `${stats.pendingCount} ta`,
              icon: 'schedule_send',
              tone: 'text-amber-700 bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300',
            },
            {
              label: 'Jami segmentlar',
              value: `${formatSum(stats.totalSegments)}`,
              icon: 'segment',
              tone: 'text-tertiary bg-tertiary-fixed/70',
            },
            {
              label: 'O‘rtacha narx',
              value: `${smsBillingSettings.ratePerSegment} so‘m`,
              sub: '1 segment',
              icon: 'sell',
              tone: 'text-secondary bg-surface-container-high dark:bg-slate-800',
            },
          ].map((card) => (
            <div
              key={card.label}
              className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3.5 border border-surface-container dark:border-slate-800 shadow-xs flex flex-col justify-between gap-2"
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.tone}`}>
                <span className="material-symbols-outlined text-[19px]">{card.icon}</span>
              </div>
              <div>
                <div className="text-lg font-extrabold text-on-surface dark:text-white tabular-nums">
                  {card.value}
                </div>
                <div className="text-[11px] font-medium text-outline dark:text-slate-400">
                  {card.label} {card.sub ? `• ${card.sub}` : ''}
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* 28-Day SMS Volume Bar Chart + Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-8 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-on-surface dark:text-white">
                  28 kunlik SMS faollik dinamikasi
                </h2>
                <p className="text-xs text-outline dark:text-slate-400">
                  Oylik nasiya eslatmalari va aksiya kunlari eng yuqori pikda
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-secondary-container/70 text-on-secondary-container text-[11px] font-bold">
                Pik: 62 ta/kun
              </span>
            </div>

            <div className="h-36 flex items-end gap-1 sm:gap-1.5 pt-2">
              {DAILY_SERIES.map((val, idx) => {
                const heightPct = Math.max(12, Math.round((val / maxBar) * 100));
                const isSpike = val >= 45;
                return (
                  <div key={idx} className="flex-1 flex flex-col items-center gap-1 group">
                    <div className="w-full h-28 flex items-end">
                      <div
                        title={`${idx + 1}-kun: ${val} ta SMS`}
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-t-md transition-all ${
                          isSpike
                            ? 'bg-primary group-hover:bg-primary-container'
                            : 'bg-secondary-container dark:bg-emerald-900/60 group-hover:bg-primary/70'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[11px] text-outline dark:text-slate-400 pt-1 border-t border-surface-container dark:border-slate-800">
              <span>1-kun</span>
              <span>14-kun (oy o‘rtasi)</span>
              <span>28-kun</span>
            </div>
          </section>

          {/* Quick Module Links */}
          <section className="lg:col-span-4 grid grid-cols-2 gap-3">
            {[
              {
                target: 'sms-history' as const,
                title: 'Aloqa Tarixi',
                desc: `${smsMessages.length} ta jurnal`,
                icon: 'history',
                tone: 'bg-primary/10 text-primary',
              },
              {
                target: 'sms-recipients' as const,
                title: 'Qabul qiluvchilar',
                desc: 'Rollar tahlili',
                icon: 'groups',
                tone: 'bg-tertiary/10 text-tertiary',
              },
              {
                target: 'sms-templates' as const,
                title: 'Shablonlar',
                desc: 'Avto-matnlar',
                icon: 'article',
                tone: 'bg-amber-500/10 text-amber-600',
              },
              {
                target: 'sms-billing' as const,
                title: 'Balans & Tarif',
                desc: `${formatSum(smsBillingSettings.balance)} so‘m`,
                icon: 'payments',
                tone: 'bg-emerald-500/10 text-emerald-600',
              },
              {
                target: 'store-notifications' as const,
                title: 'Qoidalar',
                desc: 'Kanal sozlamalari',
                icon: 'tune',
                tone: 'bg-primary/10 text-primary',
              },
              {
                target: 'telegram-bot' as const,
                title: 'Telegram Bot',
                desc: '@OlibKelSellerBot',
                icon: 'smart_toy',
                tone: 'bg-sky-500/10 text-sky-600',
              },
            ].map((item) => (
              <button
                key={item.target}
                type="button"
                onClick={() => navigate(item.target)}
                className="text-left bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl border border-surface-container dark:border-slate-800 hover:shadow-md transition-all flex flex-col justify-between cursor-pointer"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.tone}`}>
                  <span className="material-symbols-outlined text-[21px]">{item.icon}</span>
                </div>
                <div className="mt-3">
                  <div className="text-sm font-bold text-on-surface dark:text-white flex items-center justify-between">
                    <span>{item.title}</span>
                    <span className="material-symbols-outlined text-[16px] text-outline">
                      chevron_right
                    </span>
                  </div>
                  <p className="text-[11px] text-outline dark:text-slate-400 mt-0.5">{item.desc}</p>
                </div>
              </button>
            ))}
          </section>
        </div>

        {/* Recipient Groups & Purpose Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-on-surface dark:text-white">
                Qabul qiluvchi guruhlari bo‘yicha sarf
              </h2>
              <button
                type="button"
                onClick={() => navigate('sms-recipients')}
                className="text-xs font-bold text-primary cursor-pointer hover:underline"
              >
                Batafsil →
              </button>
            </div>
            <div className="space-y-3">
              {roleGroups.map((g) => (
                <div key={g.role} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${g.tone}`}>
                        <span className="material-symbols-outlined text-[16px]">{g.icon}</span>
                      </span>
                      <span className="font-semibold text-on-surface dark:text-white">{g.label}</span>
                    </div>
                    <span className="font-bold text-on-surface dark:text-white tabular-nums">
                      {formatSum(g.amount)} so‘m{' '}
                      <span className="text-outline font-normal">({g.share}%)</span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${g.share}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-on-surface dark:text-white">
                Xabar maqsadi va hodisalar
              </h2>
              <button
                type="button"
                onClick={() => navigate('sms-history')}
                className="text-xs font-bold text-primary cursor-pointer hover:underline"
              >
                Jurnalni ochish →
              </button>
            </div>
            <div className="divide-y divide-surface-container dark:divide-slate-800">
              {[
                { title: 'Muddati o‘tgan nasiya eslatmasi', count: 520, pct: '42%' },
                { title: 'Onlayn buyurtma holati', count: 388, pct: '31%' },
                { title: 'Qarz to‘lovi chek tasdig‘i', count: 162, pct: '13%' },
                { title: 'Xodim taklifnomasi va PIN kod', count: 94, pct: '8%' },
                { title: 'Kassa Z-hisoboti (Egasi uchun)', count: 76, pct: '6%' },
              ].map((ev) => (
                <div key={ev.title} className="py-2.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-on-surface dark:text-slate-200">{ev.title}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-on-surface dark:text-white tabular-nums">
                      {ev.count} ta
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-slate-800 text-[11px] font-semibold text-outline">
                      {ev.pct}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Eskiz.uz Verification Notice */}
        <section className="rounded-2xl bg-secondary-container/40 dark:bg-emerald-950/30 border border-primary/20 p-4 flex items-start gap-3">
          <span className="material-symbols-outlined text-primary text-[22px] shrink-0">
            verified_user
          </span>
          <div className="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed">
            <strong className="text-on-surface dark:text-white">
              Eskiz.uz rasmiy alfa-ism (OlibKel) tasdiqlangan:
            </strong>{' '}
            Lotin alifbosidagi SMS xabarlar 160 belgigacha 1 segment (150 so‘m) sifatida hisoblanadi.
            Telegram bot va Push xabarnomalar esa bepul yetkaziladi.
          </div>
        </section>
      </div>

      {/* Compose SMS Modal */}
      {composeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setComposeOpen(false)}
        >
          <form
            onSubmit={handleSendSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Tezkor Xabarnoma Yuborish
              </h3>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'sms', label: 'SMS (150 so‘m)' },
                  { id: 'telegram', label: 'Telegram (Bepul)' },
                  { id: 'push', label: 'Push (Bepul)' },
                ] as { id: SmsChannel; label: string }[]
              ).map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannel(ch.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    channel === ch.id
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200 border-transparent'
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-outline block mb-1">
                  Qabul qiluvchi ismi
                </label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Masalan: Jasur Alimov"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-outline block mb-1">
                  Telefon yoki @username
                </label>
                <input
                  type="text"
                  required
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="+998 90 123 45 67"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-outline block mb-1">Rol</label>
                <select
                  value={recipientRole}
                  onChange={(e) => setRecipientRole(e.target.value as SmsRecipientRole)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white"
                >
                  <option value="customer">Xaridor</option>
                  <option value="debtor">Qarzdor</option>
                  <option value="staff">Xodim</option>
                  <option value="owner">Do‘kon egasi</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-outline block mb-1">Kategoriya</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SmsCategory)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white"
                >
                  <option value="order">Buyurtmalar</option>
                  <option value="debt">Qarzdorlik</option>
                  <option value="staff">Xodimlar</option>
                  <option value="cashier">Kassa</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">Maqsad sarlavhasi</label>
              <input
                type="text"
                value={purposeTitle}
                onChange={(e) => setPurposeTitle(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">Xabar matni</label>
              <textarea
                required
                rows={3}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Xabar matnini lotin alifbosida kiriting..."
                className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[19px]">send</span>
              <span>Yuborish</span>
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
};
