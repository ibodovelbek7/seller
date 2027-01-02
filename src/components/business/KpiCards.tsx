import React from 'react';
import type { BusinessOverview, CardKey } from '../../services/businessApi';
import { CARD_LABELS, cardLabel, cardValue, changeText, trendIcon, trendTone } from '../../utils/business';
import { muted, panel, tone } from './ui';

const SIGNED = new Set<CardKey>(['product_profit', 'net_profit', 'product_margin_percent', 'net_margin_percent']);
const PARTIAL = new Set<CardKey>(['product_profit', 'net_profit']);

export const KpiCards: React.FC<{ data: BusinessOverview; onOpen: (key: CardKey) => void }> = ({ data, onOpen }) => (
  <section className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3" aria-label="Asosiy ko‘rsatkichlar">
    {data.cards.map((card) => (
      <button
        key={card.key}
        type="button"
        onClick={() => onOpen(card.key)}
        className={`${panel} p-3.5 text-left cursor-pointer hover:border-primary/50 transition-colors min-w-0`}
      >
        <span className={`block text-xs font-medium ${muted}`}>{cardLabel(card.key, data.totals.profit_complete)}</span>
        <span
          className={`mt-1.5 block text-lg font-extrabold tabular-nums break-words ${
            (SIGNED.has(card.key) && tone(card.value)) || 'text-on-surface dark:text-white'
          }`}
        >
          {cardValue(card)}
        </span>
        <span className={`mt-1 flex items-start gap-1 text-[11px] font-semibold tabular-nums ${trendTone(card.trend)}`}>
          {card.change !== null && (
            <span className="material-symbols-outlined text-[14px] leading-4" aria-hidden="true">
              {trendIcon(card)}
            </span>
          )}
          <span className="min-w-0 break-words">{changeText(card)}</span>
        </span>
        <span className={`mt-1 block text-[11px] ${muted}`}>
          {PARTIAL.has(card.key) && !data.totals.profit_complete
            ? 'Tannarxsiz savdo kirmagan'
            : CARD_LABELS[card.key].hint}
        </span>
      </button>
    ))}
  </section>
);
