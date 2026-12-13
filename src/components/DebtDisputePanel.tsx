import React, { useState } from 'react';
import { formatDateTime } from '../data/seedData';
import { DebtDisputeAction, DebtDocumentDto } from '../services/debtsApi';
import { mapDisputeStatusLabelUz } from '../utils/posDebtsHelpers';

const resolutionLabels: Record<string, string> = {
  seller_confirmed: 'Qarz tasdiqlandi',
  customer_removed: 'Qarz mijozdan olib tashlandi',
  phone_corrected: 'Qarzdorning telefon raqami tuzatildi',
};

interface DebtDisputePanelProps {
  debt: DebtDocumentDto;
  busy: boolean;
  onResolve: (action: DebtDisputeAction, note?: string) => Promise<void>;
}

export function DebtDisputePanel({ debt, busy, onResolve }: DebtDisputePanelProps) {
  const [action, setAction] = useState<DebtDisputeAction | null>(null);
  const [note, setNote] = useState('');
  const pending = debt.dispute_status === 'pending';

  return (
    <section className="space-y-4 rounded-2xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/25 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold">Mijoz e’tirozi</h2>
        <span className="rounded-full bg-amber-100 dark:bg-amber-900/50 px-2.5 py-1 text-xs font-bold text-amber-900 dark:text-amber-200">
          {mapDisputeStatusLabelUz(debt.dispute_status)}
        </span>
      </div>
      <div>
        <p className="text-xs font-semibold text-outline">E’tiroz sababi</p>
        <p className="mt-1 whitespace-pre-wrap wrap-break-word text-sm">
          {debt.dispute_reason || 'Sabab ma’lumoti mavjud emas'}
        </p>
        {debt.disputed_at && <p className="mt-1 text-xs text-outline">{formatDateTime(debt.disputed_at)}</p>}
      </div>

      {!pending && debt.dispute_resolution && resolutionLabels[debt.dispute_resolution] && (
        <p className="text-xs font-semibold">
          {resolutionLabels[debt.dispute_resolution]}
          {debt.dispute_resolved_at && ` · ${formatDateTime(debt.dispute_resolved_at)}`}
        </p>
      )}
      {pending && <p className="text-xs text-outline">E’tiroz hal qilingach, ushbu qarz uchun to‘lov qabul qilish mumkin.</p>}

      {pending && (action ? (
        <form
          className="space-y-3 border-t border-amber-200 dark:border-amber-900 pt-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) void onResolve(action, action === 'confirm_debt' ? note.trim() || undefined : undefined);
          }}
        >
          {action === 'confirm_debt' ? (
            <div>
              <label htmlFor="debt-dispute-reply" className="mb-1 block text-xs font-semibold">
                Mijozga javob (ixtiyoriy)
              </label>
              <textarea
                id="debt-dispute-reply"
                rows={3}
                maxLength={500}
                disabled={busy}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Masalan, qarz qaysi chek asosida yozilganini tushuntiring."
                className="w-full rounded-xl border border-surface-container dark:border-slate-700 bg-surface-container-lowest dark:bg-slate-900 p-3 text-sm"
              />
              <p className="text-xs text-outline">Javob bo‘sh qolsa, mijozga standart xabar yuboriladi.</p>
            </div>
          ) : (
            <p className="text-sm">
              Qarz mijozning hisobidan ajratiladi va do‘kon daftarida saqlanadi.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => setAction(null)}
              className="rounded-xl bg-surface-container dark:bg-slate-800 px-4 py-2.5 text-xs font-bold disabled:opacity-50 cursor-pointer">
              Bekor qilish
            </button>
            <button type="submit" disabled={busy}
              className="rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary disabled:opacity-50 cursor-pointer">
              {busy ? 'Yuborilmoqda…' : action === 'confirm_debt' ? 'Tasdiqlash va xabar yuborish' : 'Mijozdan olib tashlashni tasdiqlash'}
            </button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setAction('confirm_debt')}
            className="rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-on-primary cursor-pointer">
            Qarzni tasdiqlash
          </button>
          <button type="button" onClick={() => setAction('remove_customer')}
            className="rounded-xl bg-surface-container dark:bg-slate-800 px-4 py-2.5 text-xs font-bold cursor-pointer">
            Qarzni mijozdan olib tashlash
          </button>
        </div>
      ))}
    </section>
  );
}
