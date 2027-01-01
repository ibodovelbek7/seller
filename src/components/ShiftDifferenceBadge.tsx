import React from 'react';
import { formatSum } from '../data/seedData';
import { PosShiftDto } from '../services/posApi';
import { shiftDifference } from '../utils/shiftReport';

const DIFFERENCE_CLASS = {
  open: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  exact: 'bg-surface-container text-on-surface-variant dark:bg-slate-800 dark:text-slate-300',
  short: 'bg-error-container text-error dark:bg-rose-950/60 dark:text-rose-300',
  over: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
};

export const ShiftDifferenceBadge: React.FC<{ shift: PosShiftDto }> = ({ shift }) => {
  const difference = shiftDifference(shift);
  return (
    <span
      className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap tabular-nums ${DIFFERENCE_CLASS[difference.tone]}`}
    >
      {difference.label}
      {difference.amount > 0 && `: ${formatSum(difference.amount)} so‘m`}
    </span>
  );
};
