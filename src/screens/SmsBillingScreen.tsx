import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

const QUICK_PACKAGES = [
  { id: 'pkg-1', count: 1000, price: 140000, unitRate: 140, badge: 'Boshlang‘ich' },
  { id: 'pkg-2', count: 3000, price: 390000, unitRate: 130, badge: 'Ommabop' },
  { id: 'pkg-3', count: 5000, price: 600000, unitRate: 120, badge: 'Eng tejamkor' },
];

export const SmsBillingScreen: React.FC = () => {
  const {
    smsBillingSettings,
    smsTransactions,
    topUpSmsBalance,
    updateSmsBillingSettings,
  } = useApp();

  const [topUpOpen, setTopUpOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [customAmount, setCustomAmount] = useState('300000');
  const [payMethod, setPayMethod] = useState<'Payme' | 'Click' | 'Hisob raqam'>('Payme');

  const [autoEnabled, setAutoEnabled] = useState(smsBillingSettings.autoTopUpEnabled);
  const [autoThreshold, setAutoThreshold] = useState(
    String(smsBillingSettings.autoTopUpThreshold)
  );
  const [autoAmount, setAutoAmount] = useState(String(smsBillingSettings.autoTopUpAmount));
  const [monthlyLimit, setMonthlyLimit] = useState(String(smsBillingSettings.monthlyLimit));

  const approxRemainingSms = Math.floor(
    smsBillingSettings.balance / Math.max(1, smsBillingSettings.ratePerSegment)
  );
  const monthlyUsed = 276300;
  const monthlyPct = Math.min(
    100,
    Math.round((monthlyUsed / Math.max(1, smsBillingSettings.monthlyLimit)) * 100)
  );

  const handleCustomTopUp = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(customAmount.replace(/\D/g, ''));
    if (num < 10000) return;
    topUpSmsBalance(num, payMethod);
    setTopUpOpen(false);
  };

  const handleSaveAuto = (e: React.FormEvent) => {
    e.preventDefault();
    updateSmsBillingSettings({
      autoTopUpEnabled: autoEnabled,
      autoTopUpThreshold: Math.max(10000, Number(autoThreshold.replace(/\D/g, '')) || 50000),
      autoTopUpAmount: Math.max(50000, Number(autoAmount.replace(/\D/g, '')) || 300000),
      monthlyLimit: Math.max(100000, Number(monthlyLimit.replace(/\D/g, '')) || 500000),
    });
    setAutoOpen(false);
  };

  return (
    <AppShell mode="stack" title="SMS Balansi va Tariflar">
      <div className="space-y-5 max-w-4xl mx-auto">
        {/* Prepaid Balance Wallet Card */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary-container to-emerald-800 text-on-primary p-5 sm:p-6 shadow-md space-y-4">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-300" />
                <span>Eskiz.uz Shlyuz · Onlayn</span>
              </div>
              <p className="text-xs text-white/80 mt-3">Joriy oldindan to‘langan balans</p>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span className="text-3xl sm:text-4xl font-extrabold tabular-nums">
                  {formatSum(smsBillingSettings.balance)}
                </span>
                <span className="text-sm font-semibold text-white/85">so‘m</span>
              </div>
              <p className="text-xs text-emerald-100 mt-1">
                Taxminiy qoldiq: ≈ <strong>{formatSum(approxRemainingSms)} ta SMS</strong> segmenti
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTopUpOpen(true)}
                className="px-4 py-2.5 rounded-xl bg-white text-primary font-bold text-xs shadow-sm hover:bg-emerald-50 flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">add_card</span>
                <span>Balansni to‘ldirish</span>
              </button>
              <button
                type="button"
                onClick={() => setAutoOpen(true)}
                className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">autorenew</span>
                <span>Avto-to‘ldirish</span>
              </button>
            </div>
          </div>
        </section>

        {/* Tariff & Monthly Spend */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-on-surface dark:text-white">
                Tarif va Shlyuz rejasi
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
                OlibKel Business Pro
              </span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-surface-container dark:border-slate-800">
                <span className="text-outline">Lotin (GSM 7-bit, 160 belgi)</span>
                <span className="font-bold text-on-surface dark:text-white">
                  {smsBillingSettings.ratePerSegment} so‘m / segment
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-surface-container dark:border-slate-800">
                <span className="text-outline">Kirill (Unicode, 70 belgi)</span>
                <span className="font-bold text-on-surface dark:text-white">
                  {smsBillingSettings.ratePerSegment} so‘m / segment
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-outline">Avto-to‘ldirish holati</span>
                <span
                  className={`font-bold ${
                    smsBillingSettings.autoTopUpEnabled ? 'text-primary' : 'text-outline'
                  }`}
                >
                  {smsBillingSettings.autoTopUpEnabled
                    ? `Yoqilgan (< ${formatSum(smsBillingSettings.autoTopUpThreshold)} so‘m)`
                    : 'O‘chirilgan'}
                </span>
              </div>
            </div>
          </section>

          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-on-surface dark:text-white">
                Joriy oy byudjeti
              </h2>
              <span className="text-xs font-bold text-primary tabular-nums">{monthlyPct}%</span>
            </div>
            <div className="h-3 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
              <div className="h-full rounded-full bg-primary" style={{ width: `${monthlyPct}%` }} />
            </div>
            <div className="flex items-center justify-between text-xs text-outline tabular-nums">
              <span>Sarf: {formatSum(monthlyUsed)} so‘m</span>
              <span>Oylik limit: {formatSum(smsBillingSettings.monthlyLimit)} so‘m</span>
            </div>
            <p className="text-xs text-on-surface-variant dark:text-slate-400">
              Balans {formatSum(smsBillingSettings.lowBalanceAlertThreshold)} so‘mdan tushganda
              egaga avtomatik Telegram ogohlantirishi yuboriladi.
            </p>
          </section>
        </div>

        {/* Quick Purchase Packages */}
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-on-surface dark:text-white">
            Tezkor SMS paketlari (Chegirmali)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {QUICK_PACKAGES.map((pkg) => (
              <div
                key={pkg.id}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-base font-extrabold text-on-surface dark:text-white tabular-nums">
                      {formatSum(pkg.count)} ta SMS
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">
                      {pkg.badge}
                    </span>
                  </div>
                  <div className="text-xl font-extrabold text-primary mt-2 tabular-nums">
                    {formatSum(pkg.price)} so‘m
                  </div>
                  <div className="text-[11px] text-outline mt-0.5">
                    1 SMS ≈ {pkg.unitRate} so‘m
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    topUpSmsBalance(
                      pkg.price,
                      'Payme',
                      `${formatSum(pkg.count)} ta SMS paketi xaridi`
                    )
                  }
                  className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold cursor-pointer"
                >
                  Paketni faollashtirish
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Transaction History */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-on-surface dark:text-white">
            Balans va to‘lov operatsiyalari
          </h2>
          <div className="divide-y divide-surface-container dark:divide-slate-800">
            {smsTransactions.map((tx) => (
              <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      tx.type === 'topup'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-surface-container-low dark:bg-slate-800 text-outline'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {tx.type === 'topup' ? 'arrow_downward' : 'sms'}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                      {tx.title}
                    </div>
                    <div className="text-xs text-outline truncate">{tx.subtitle}</div>
                  </div>
                </div>
                <div
                  className={`text-sm font-extrabold tabular-nums shrink-0 ${
                    tx.amount >= 0 ? 'text-primary' : 'text-on-surface dark:text-slate-200'
                  }`}
                >
                  {tx.amount >= 0 ? '+' : ''}
                  {formatSum(tx.amount)} so‘m
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Accounting Anti-Duplicate Notice */}
        <div className="rounded-xl bg-secondary-container/40 dark:bg-emerald-950/30 border border-primary/20 p-4 text-xs text-on-surface-variant dark:text-slate-300 flex items-start gap-2.5">
          <span className="material-symbols-outlined text-primary text-[19px] shrink-0">
            receipt_long
          </span>
          <span>
            Buxgalteriya qoidasi: SMS balansini har bir to‘ldirish avtomatik ravishda{' '}
            <strong>Do‘kon Xarajatlari</strong> bo‘limiga “SMS va aloqa” xarajati sifatida qayd
            etiladi va hisobotlarda ikki marta sanalmaydi.
          </span>
        </div>
      </div>

      {/* Top Up Modal */}
      {topUpOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setTopUpOpen(false)}
        >
          <form
            onSubmit={handleCustomTopUp}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                SMS Balansini To‘ldirish
              </h3>
              <button
                type="button"
                onClick={() => setTopUpOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">
                To‘lov summasi (so‘m)
              </label>
              <input
                type="number"
                min={10000}
                step={10000}
                required
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold text-on-surface dark:text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1.5">To‘lov usuli</label>
              <div className="grid grid-cols-3 gap-2">
                {(['Payme', 'Click', 'Hisob raqam'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayMethod(m)}
                    className={`py-2.5 rounded-xl text-xs font-bold cursor-pointer ${
                      payMethod === m
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-bold text-sm cursor-pointer"
            >
              Hisobni to‘ldirish
            </button>
          </form>
        </div>
      )}

      {/* Auto Top Up Modal */}
      {autoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setAutoOpen(false)}
        >
          <form
            onSubmit={handleSaveAuto}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Avto-to‘ldirish va Limitlar
              </h3>
              <button
                type="button"
                onClick={() => setAutoOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 cursor-pointer">
              <span className="text-sm font-semibold text-on-surface dark:text-white">
                Avtomatik balans to‘ldirish
              </span>
              <input
                type="checkbox"
                checked={autoEnabled}
                onChange={(e) => setAutoEnabled(e.target.checked)}
                className="w-5 h-5 accent-primary"
              />
            </label>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">
                Qoldiq chegarasi (so‘m)
              </label>
              <input
                type="number"
                value={autoThreshold}
                onChange={(e) => setAutoThreshold(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">
                Avto-to‘ldirish summasi (so‘m)
              </label>
              <input
                type="number"
                value={autoAmount}
                onChange={(e) => setAutoAmount(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-outline block mb-1">
                Oylik SMS xarajat limiti (so‘m)
              </label>
              <input
                type="number"
                value={monthlyLimit}
                onChange={(e) => setMonthlyLimit(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-bold text-sm cursor-pointer"
            >
              Sozlamalarni saqlash
            </button>
          </form>
        </div>
      )}
    </AppShell>
  );
};
