import React from 'react';
import { StaffMember } from '../types';

/** Xodim aniq tanlanmagan yoki topilmagan holat: birinchisi o‘zidan-o‘zi olinmaydi. */
export const StaffPicker: React.FC<{
  staff: StaffMember[];
  missing?: boolean;
  onPick: (staffId: string) => void;
}> = ({ staff, missing, onPick }) => (
  <div className="max-w-3xl mx-auto space-y-3">
    <p role="status" className="text-sm font-semibold text-on-surface dark:text-white">
      {missing ? 'Tanlangan xodim bu do‘konda topilmadi. Xodimni tanlang:' : 'Xodimni tanlang:'}
    </p>
    {staff.map((member) => (
      <button
        key={member.id}
        type="button"
        onClick={() => onPick(member.id)}
        className="w-full p-3.5 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/70 dark:border-slate-800 flex items-center justify-between gap-3 text-left cursor-pointer hover:border-primary/40"
      >
        <span className="min-w-0">
          <span className="block text-sm font-bold text-on-surface dark:text-white truncate">
            {member.fullName}
          </span>
          <span className="block text-xs text-outline dark:text-slate-400">
            {member.customTitle || 'Xodim'} · {member.employeeCode || `STF-${member.id}`}
          </span>
        </span>
        <span className="material-symbols-outlined text-[20px] text-outline">chevron_right</span>
      </button>
    ))}
  </div>
);
