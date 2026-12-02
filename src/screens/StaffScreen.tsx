import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { StaffMember, StaffRole } from '../types';

const ROLE_META: Record<StaffRole, { label: string; cls: string }> = {
  manager: {
    label: 'Menejer',
    cls: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300',
  },
  cashier: {
    label: 'Kassir',
    cls: 'bg-secondary-container text-on-secondary-container',
  },
  chef: {
    label: 'Oshpaz',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  packer: {
    label: 'Qadoqlovchi',
    cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  },
};

export const StaffScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    staffMembers,
    addStaffMember,
    toggleStaffShift,
    removeStaffMember,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [roleFilter, setRoleFilter] = useState<'all' | StaffRole>('all');
  const [createOpen, setCreateOpen] = useState(false);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+998 90 ');
  const [role, setRole] = useState<StaffRole>('cashier');
  const [pinCode, setPinCode] = useState('1234');
  const [salary, setSalary] = useState('4500000');

  const storeStaff = useMemo(
    () => staffMembers.filter((m) => m.storeId === store.id),
    [staffMembers, store.id]
  );

  const filtered = useMemo(() => {
    if (roleFilter === 'all') return storeStaff;
    return storeStaff.filter((m) => m.role === roleFilter);
  }, [storeStaff, roleFilter]);

  const onShiftCount = storeStaff.filter((m) => m.onShift).length;

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const defaultPerms: Record<StaffRole, string[]> = {
      manager: ['To‘liq boshqaruv', 'Ombor', 'Xarajatlar'],
      cashier: ['POS Kassa', 'Buyurtma qabul qilish'],
      chef: ['Oshxona navbati', 'Taom holati'],
      packer: ['Qadoqlash', 'Kuryerga topshirish'],
    };
    addStaffMember({
      storeId: store.id,
      fullName: fullName.trim(),
      phone: phone.trim() || '+998 90 000 00 00',
      role,
      onShift: true,
      pinCode: pinCode.trim() || '0000',
      monthlySalary: Number(salary.replace(/\D/g, '')) || 4000000,
      permissions: defaultPerms[role],
    });
    setCreateOpen(false);
    setFullName('');
    setPhone('+998 90 ');
  };

  return (
    <AppShell
      mode="stack"
      title="Filial Xodimlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {storeStaff.length} nafar
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-3 h-9 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">person_add</span>
          <span className="hidden sm:inline">Xodim qo‘shish</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-12">
        {/* KPI Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">{store.name}</span>
            <div className="text-xl font-bold mt-1 tabular-nums">{storeStaff.length} nafar</div>
            <span className="text-[11px] text-outline">Biriktirilgan jamoa</span>
          </div>
          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">Hozir smenada</span>
            <div className="text-xl font-bold text-primary mt-1 tabular-nums">
              {onShiftCount} nafar
            </div>
            <span className="text-[11px] text-primary font-semibold">Faol ish vaqti</span>
          </div>
          <div className="col-span-2 sm:col-span-1 bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">Oylik ish haqi fondi</span>
            <div className="text-xl font-bold mt-1 tabular-nums">
              {formatSum(storeStaff.reduce((acc, s) => acc + s.monthlySalary, 0))}{' '}
              <span className="text-xs font-normal">so‘m</span>
            </div>
          </div>
        </div>

        {/* Role Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setRoleFilter('all')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
              roleFilter === 'all'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant border border-surface-container dark:border-slate-800'
            }`}
          >
            Barchasi ({storeStaff.length})
          </button>
          {(Object.keys(ROLE_META) as StaffRole[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRoleFilter(r)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                roleFilter === r
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant border border-surface-container dark:border-slate-800'
              }`}
            >
              {ROLE_META[r].label}
            </button>
          ))}
        </div>

        {/* Staff Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((member: StaffMember) => {
            const roleMeta = ROLE_META[member.role];
            const initials = member.fullName
              .split(' ')
              .map((w) => w[0])
              .join('')
              .slice(0, 2);
            return (
              <div
                key={member.id}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-secondary-container text-primary font-bold flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-bold text-on-surface dark:text-white truncate">
                          {member.fullName}
                        </h4>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${roleMeta.cls}`}>
                          {roleMeta.label}
                        </span>
                      </div>
                      <a
                        href={`tel:${member.phone.replace(/\s/g, '')}`}
                        className="text-xs text-outline hover:text-primary inline-flex items-center gap-1 mt-0.5 tabular-nums"
                      >
                        <span className="material-symbols-outlined text-[13px]">call</span>
                        {member.phone}
                      </a>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleStaffShift(member.id)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 cursor-pointer ${
                      member.onShift
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-surface-container dark:bg-slate-800 text-outline'
                    }`}
                  >
                    {member.onShift ? 'Smenada' : 'Dam olishda'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {member.permissions.map((perm) => (
                    <span
                      key={perm}
                      className="px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-slate-800 text-[11px] text-on-surface-variant dark:text-slate-300"
                    >
                      {perm}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-surface-container dark:border-slate-800 text-xs">
                  <div className="text-outline">
                    POS PIN: <span className="font-mono font-bold">{member.pinCode}</span> · Maosh:{' '}
                    <span className="font-semibold text-on-surface dark:text-white tabular-nums">
                      {formatSum(member.monthlySalary)}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Xodimni olib tashlash"
                    onClick={() => removeStaffMember(member.id)}
                    className="text-xs text-error font-semibold hover:underline cursor-pointer"
                  >
                    O‘chirish
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Add Button */}
      <div className="fixed bottom-4 inset-x-4 lg:hidden z-30">
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="w-full h-12 rounded-xl bg-primary text-on-primary font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">person_add</span>
          <span>Yangi xodim qo‘shish</span>
        </button>
      </div>

      {/* Add Staff Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleAddStaff}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Yangi xodim biriktirish</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">F.I.Sh *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Masalan: Jasurbek Alimov"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Lavozim</label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(ROLE_META) as StaffRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`h-10 rounded-xl text-xs font-semibold cursor-pointer ${
                        role === r
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container dark:bg-slate-800'
                      }`}
                    >
                      {ROLE_META[r].label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-semibold block mb-1">Telefon</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">POS PIN kodi</label>
                  <input
                    type="text"
                    maxLength={4}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Oylik maosh (so‘m)</label>
                <input
                  type="number"
                  value={salary}
                  onChange={(e) => setSalary(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Qo‘shish
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
