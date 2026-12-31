import React from 'react';
import { useSelectedDebtor } from '../hooks/useSelectedDebtor';

/** Shown while the chosen debtor is being read or could not be read; nothing can be saved then. */
export const PosDebtorProblem: React.FC<Pick<ReturnType<typeof useSelectedDebtor>, 'loading' | 'error' | 'reload'>> = ({
  loading,
  error,
  reload,
}) => {
  if (loading) return <div className="h-20 rounded-xl skeleton-shimmer" aria-label="Mijoz yuklanmoqda" />;
  if (!error) return null;
  return (
    <div role="alert" className="p-3 rounded-xl bg-error-container/60 text-error text-xs font-bold flex items-center justify-between gap-2">
      <span>{error}. Nasiya yozilmaydi.</span>
      <button type="button" onClick={() => void reload()} className="underline cursor-pointer shrink-0">
        Qayta urinish
      </button>
    </div>
  );
};
