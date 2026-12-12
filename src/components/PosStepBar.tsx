import React from 'react';
import { useApp } from '../context/AppContext';

export type PosWorkflowStep = 1 | 2 | 3 | 4;

interface PosStepBarProps {
  currentStep: PosWorkflowStep;
  shiftOpen?: boolean;
  cartCount?: number;
}

export const PosStepBar: React.FC<PosStepBarProps> = ({
  currentStep,
  shiftOpen,
  cartCount = 0,
}) => {
  const { posCurrentShift, posCart, navigate } = useApp();
  const isOpen = shiftOpen ?? Boolean(posCurrentShift?.is_open);
  const count = cartCount || posCart.reduce((acc, i) => acc + i.qty, 0);

  const steps: Array<{
    step: PosWorkflowStep;
    label: string;
    icon: string;
    done: boolean;
    onClick?: () => void;
  }> = [
    {
      step: 1,
      label: 'Smena',
      icon: 'lock_open',
      done: isOpen,
      onClick: () => navigate('pos-shift'),
    },
    {
      step: 2,
      label: count > 0 ? `Savat (${count})` : 'Savat',
      icon: 'shopping_bag',
      done: currentStep > 2 || (isOpen && count > 0),
      onClick: () => navigate(count > 0 ? 'pos-cart' : 'pos'),
    },
    {
      step: 3,
      label: 'To‘lov',
      icon: 'payments',
      done: currentStep > 3,
      onClick: count > 0 && isOpen ? () => navigate('pos-checkout') : undefined,
    },
    {
      step: 4,
      label: 'Chek',
      icon: 'receipt_long',
      done: currentStep === 4,
    },
  ];

  return (
    <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl px-3 py-2.5 border border-surface-container/70 dark:border-slate-800 flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar">
      {steps.map((s, idx) => {
        const active = currentStep === s.step;
        return (
          <React.Fragment key={s.step}>
            <button
              type="button"
              disabled={!s.onClick}
              onClick={s.onClick}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-colors ${
                s.onClick ? 'cursor-pointer hover:bg-surface-container-low dark:hover:bg-slate-800' : 'cursor-default'
              } ${
                active
                  ? 'bg-primary text-on-primary shadow-2xs'
                  : s.done
                  ? 'bg-secondary-container/70 text-on-secondary-container'
                  : 'text-outline'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">
                {s.done && !active ? 'check_circle' : s.icon}
              </span>
              <span>
                {s.step}. {s.label}
              </span>
            </button>
            {idx < steps.length - 1 && (
              <span className="material-symbols-outlined text-[15px] text-outline/50 shrink-0">
                chevron_right
              </span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
