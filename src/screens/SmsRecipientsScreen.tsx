import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { SmsRecipientRole } from '../types';

export const SmsRecipientsScreen: React.FC = () => {
  const { smsMessages, nasiyaRecords, navigate } = useApp();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | SmsRecipientRole>('all');

  const recipients = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        role: SmsRecipientRole;
        maskedPhone: string;
        totalCount: number;
        deliveredCount: number;
        segments: number;
        totalCost: number;
        categories: Record<string, number>;
        lastDate: string;
      }
    >();

    for (const msg of smsMessages) {
      const key = `${msg.recipientName}-${msg.recipientRole}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          name: msg.recipientName,
          role: msg.recipientRole,
          maskedPhone: msg.maskedPhone,
          totalCount: 1,
          deliveredCount: msg.status === 'delivered' ? 1 : 0,
          segments: msg.segments,
          totalCost: msg.cost,
          categories: { [msg.purposeTitle]: 1 },
          lastDate: msg.dateLabel,
        });
      } else {
        existing.totalCount += 1;
        if (msg.status === 'delivered') existing.deliveredCount += 1;
        existing.segments += msg.segments;
        existing.totalCost += msg.cost;
        existing.categories[msg.purposeTitle] = (existing.categories[msg.purposeTitle] || 0) + 1;
      }
    }

    return Array.from(map.values()).sort((a, b) => b.totalCost - a.totalCost || b.totalCount - a.totalCount);
  }, [smsMessages]);

  const filtered = recipients.filter((r) => {
    const matchesRole = roleFilter === 'all' || r.role === roleFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q || r.name.toLowerCase().includes(q) || r.maskedPhone.toLowerCase().includes(q);
    return matchesRole && matchesQuery;
  });

  const totalSpend = recipients.reduce((a, r) => a + r.totalCost, 0);

  const roleLabels: Record<SmsRecipientRole, { label: string; badge: string }> = {
    debtor: { label: 'Qarzdor', badge: 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300' },
    customer: { label: 'Xaridor', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300' },
    staff: { label: 'Xodim', badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300' },
    owner: { label: 'Do‘kon egasi', badge: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  };

  return (
    <AppShell mode="stack" title="SMS Tahlili: Qabul qiluvchilar">
      <div className="space-y-4 max-w-4xl mx-auto">
        {/* Search & Role Tabs */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 shadow-xs space-y-3">
          <div className="relative">
            <span className="material-symbols-outlined text-[20px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ism yoki telefon raqami bo‘yicha qidirish..."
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
            Maxfiylik siyosati: telefon raqamlar maskalangan ko‘rinishda (+998 90 ••• 12 34) aks ettiriladi.
          </span>
        </div>

        {/* Spend Share Bento Summary */}
        <div className="rounded-2xl bg-gradient-to-r from-primary to-primary-container text-on-primary p-4 shadow-sm flex items-center justify-between gap-4">
          <div>
            <div className="text-xs text-white/80">Tanlangan guruh bo‘yicha jami aloqa</div>
            <div className="text-xl font-extrabold mt-0.5 tabular-nums">
              {filtered.length} ta kontakt · {formatSum(totalSpend)} so‘m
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
          {filtered.map((rec) => {
            const deliveryPct = Math.round((rec.deliveredCount / Math.max(1, rec.totalCount)) * 100);
            const matchedDebt =
              rec.role === 'debtor'
                ? nasiyaRecords.find((n) =>
                    n.customerName.toLowerCase().includes(rec.name.split(' ')[0].toLowerCase())
                  )
                : undefined;
            const remainingDebt = matchedDebt
              ? Math.max(0, matchedDebt.totalDebt - matchedDebt.paidAmount)
              : 0;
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
                        {remainingDebt > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-bold tabular-nums">
                            Qarz: {formatSum(remainingDebt)} so‘m
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-outline dark:text-slate-400 font-mono mt-0.5">
                        {rec.maskedPhone} · Oxirgi: {rec.lastDate}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-on-surface dark:text-white tabular-nums">
                      {formatSum(rec.totalCost)} so‘m
                    </div>
                    <div className="text-[11px] text-outline">
                      {rec.totalCount} ta xabar ({rec.segments} seg.)
                    </div>
                  </div>
                </div>

                {/* Delivery rate bar */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-outline dark:text-slate-400">Yetkazilish ko‘rsatkichi</span>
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
                      navigate('sms-history', { smsRecipientFilter: rec.name })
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

          {filtered.length === 0 && (
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center text-sm text-outline">
              So‘rov bo‘yicha qabul qiluvchilar topilmadi.
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
