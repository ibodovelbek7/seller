import React from 'react';
import { useApp } from '../context/AppContext';
import type { PosCheckoutDraft } from '../types';

const CHANNELS: { id: PosCheckoutDraft['cardChannel']; label: string }[] = [
  { id: 'terminal', label: 'Terminal' },
  { id: 'click', label: 'Click' },
  { id: 'payme', label: 'Payme' },
  { id: 'uzum', label: 'Uzum' },
  { id: 'other', label: 'Boshqa QR' },
];

/** Where the card part of a mixed or credit sale really came from; it is reported separately. */
export const PosCardChannelPicker: React.FC = () => {
  const { posCheckoutDraft, updatePosCheckoutDraft } = useApp();
  return (
    <div className="space-y-1.5" role="group" aria-label="Karta to‘lovi kanali">
      <div className="text-[11px] font-semibold text-outline">Karta summasi qayerga tushdi?</div>
      <div className="flex flex-wrap gap-2">
        {CHANNELS.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={posCheckoutDraft.cardChannel === c.id}
            onClick={() => updatePosCheckoutDraft({ cardChannel: c.id })}
            className={`h-9 px-3 rounded-xl text-xs font-bold cursor-pointer ${
              posCheckoutDraft.cardChannel === c.id
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
};
