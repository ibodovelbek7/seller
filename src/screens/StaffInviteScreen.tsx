import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum, ROLE_TEMPLATE_PRESETS } from '../data/seedData';
import { RoleTemplateKey, StaffRole } from '../types';

const KNOWN_CANDIDATES: Record<string, { fullName: string; userId: string }> = {
  '975554433': { fullName: 'Sardor Komilov', userId: '#USR-8491' },
  '978084433': { fullName: 'Sardor Komilov', userId: '#USR-8491' },
  '915552010': { fullName: 'Anvar Zokirov', userId: '#USR-7720' },
  '937123088': { fullName: 'Madina Saidova', userId: '#USR-9104' },
  '909911223': { fullName: 'Dilnoza Rustamova', userId: '#USR-6502' },
};

const ROLE_CARDS: {
  role: StaffRole;
  templateKey: RoleTemplateKey;
  title: string;
  subtitle: string;
  icon: string;
  defaultCustomTitle: string;
  granted: string[];
  restricted: string[];
}[] = [
  {
    role: 'manager',
    templateKey: 'manager',
    title: 'Menejer',
    subtitle: 'To‘liq boshqaruv',
    icon: 'manage_accounts',
    defaultCustomTitle: 'Filial Menejeri',
    granted: ['Buyurtmalar va mijozlarni boshqarish', 'Ombor va xarajatlarni nazorat qilish', 'Xodimlar smenasini boshqarish'],
    restricted: ['Platforma hisob-kitoblari va sof foyda', 'Do‘kon egasi bank rekvizitlari'],
  },
  {
    role: 'cashier',
    templateKey: 'cashier',
    title: 'Kassir',
    subtitle: 'Kassa savdolari',
    icon: 'point_of_sale',
    defaultCustomTitle: 'Katta Kassir',
    granted: ['POS terminalda naqd va karta savdo', 'Nasiya to‘lovlarini qabul qilish', 'Kundalik chek va qoldiq ko‘rish'],
    restricted: ['Xarajatlarni o‘chirish va tahrirlash', 'Moliyaviy tushumlar va sof foyda'],
  },
  {
    role: 'chef',
    templateKey: 'order_operator',
    title: 'Buyurtma operatori',
    subtitle: 'Yetkazish nazorati',
    icon: 'shopping_cart',
    defaultCustomTitle: 'Buyurtma Operatori',
    granted: ['Onlayn buyurtmalarni qabul qilish', 'Tayyorlash holatini yangilash', 'Kuryerlarga topshirish'],
    restricted: ['Kassa naqd pulini chiqarish', 'Moliyaviy hisobotlarni ko‘rish'],
  },
  {
    role: 'packer',
    templateKey: 'stockkeeper',
    title: 'Omborchi',
    subtitle: 'Kirim-chiqim',
    icon: 'inventory_2',
    defaultCustomTitle: 'Katta ombor hisobchisi',
    granted: ['Mahsulotlar qoldig‘ini ko‘rish va yangilash', 'Ombor kirim-chiqim hujjatlarini tuzish', 'Shtrix-kod skaneri bilan ishlash'],
    restricted: ['Kassa savdolarini boshqarish', 'Moliyaviy tushumlar va xarajatlarni ko‘rish'],
  },
];

export const StaffInviteScreen: React.FC = () => {
  const { stores, selectedStoreId, customRoles, inviteStaffMember, navigate } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [phoneDigits, setPhoneDigits] = useState('97 555 44 33');
  const [customCandidateName, setCustomCandidateName] = useState('');
  const [selectedRole, setSelectedRole] = useState<StaffRole>('packer');
  const [customTitle, setCustomTitle] = useState('Katta ombor hisobchisi');
  const [salaryAmount, setSalaryAmount] = useState(3800000);
  const [paymentDay, setPaymentDay] = useState(5);
  const [startDateLabel, setStartDateLabel] = useState('01 Mart 2025');
  const [note, setNote] = useState(
    'Assalomu alaykum! Filialimiz jamoasiga taklif qilamiz.'
  );

  const cleanDigits = phoneDigits.replace(/\D/g, '');
  const isPhoneValid = cleanDigits.length >= 9;
  const knownMatch = KNOWN_CANDIDATES[cleanDigits.slice(0, 9)];

  const resolvedFullName = knownMatch
    ? knownMatch.fullName
    : customCandidateName.trim() || 'OlibKel Foydalanuvchisi';

  const resolvedUserId = knownMatch
    ? knownMatch.userId
    : `#USR-${cleanDigits.slice(-4) || '4201'}`;

  const roleConfig = useMemo(
    () => ROLE_CARDS.find((r) => r.role === selectedRole) || ROLE_CARDS[3],
    [selectedRole]
  );

  const handleSelectRole = (role: StaffRole) => {
    setSelectedRole(role);
    const meta = ROLE_CARDS.find((r) => r.role === role);
    if (meta) {
      setCustomTitle(meta.defaultCustomTitle);
    }
  };

  const handleSalaryChange = (raw: string) => {
    const num = Number(raw.replace(/\D/g, ''));
    setSalaryAmount(Number.isFinite(num) ? num : 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPhoneValid || salaryAmount <= 0) return;

    const formattedPhone = `+998 ${cleanDigits.slice(0, 2)} ${cleanDigits.slice(2, 5)} ${cleanDigits.slice(5, 7)} ${cleanDigits.slice(7, 9)}`;
    const matchedRole =
      customRoles.find((r) => r.baseTemplate === roleConfig.templateKey) || customRoles[0];
    const roleId = Number(matchedRole?.id) || 1;

    const inv = await inviteStaffMember({
      storeId: store.id,
      fullName: resolvedFullName,
      phone: formattedPhone,
      roleId,
      note: note.trim() || `${customTitle.trim() || roleConfig.title} · ${formatSum(salaryAmount)} so‘m`,
    });
    if (inv) {
      navigate('staff-invitation', { invitationId: inv.id });
    }
  };

  return (
    <AppShell mode="stack" title="Yangi Xodimni Taklif Qilish">
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 pb-28 max-w-3xl mx-auto">
        {/* Top Context Card */}
        <div className="bg-surface-container-low dark:bg-slate-900 rounded-2xl p-4 border border-surface-container dark:border-slate-800 flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">storefront</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Biriktiriluvchi filial
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                Aktiv
              </span>
            </div>
            <h2 className="text-sm font-bold text-on-surface dark:text-white mt-0.5">
              {store.name}
            </h2>
            <p className="text-xs text-outline dark:text-slate-400 mt-0.5 leading-snug">
              Xodim faqat shu filial uchun taklif etiladi va boshqa do‘konlar ma’lumotlariga kirish huquqini olmaydi.
            </p>
          </div>
        </div>

        {/* STEP 1: Phone Search & Live Preview */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Foydalanuvchi qidiruvi
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-primary flex items-center gap-1">
              <span className="material-symbols-outlined text-[15px]">verified_user</span>
              Xavfsiz
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block">
              Telefon raqami (OlibKel akkaunti)
            </label>
            <div className="relative flex items-center bg-surface-container-low dark:bg-slate-800 rounded-xl h-12 px-3 border border-surface-container dark:border-slate-700 focus-within:ring-2 focus-within:ring-primary/40">
              <span className="text-xs font-bold text-on-surface dark:text-white pr-2.5 border-r border-surface-container dark:border-slate-700 shrink-0">
                UZ +998
              </span>
              <input
                type="tel"
                inputMode="numeric"
                value={phoneDigits}
                onChange={(e) => setPhoneDigits(e.target.value)}
                placeholder="97 555 44 33"
                className="w-full h-full bg-transparent pl-3 pr-8 text-sm font-semibold text-on-surface dark:text-white tracking-wide focus:outline-none tabular-nums"
              />
              {isPhoneValid && (
                <span className="material-symbols-outlined material-symbols-filled text-[20px] text-primary">
                  check_circle
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              <span className="text-[11px] text-outline">Tez tanlash:</span>
              {[
                { label: 'Sardor K.', num: '97 555 44 33' },
                { label: 'Dilnoza R.', num: '90 991 12 23' },
                { label: 'Madina S.', num: '93 712 30 88' },
              ].map((preset) => (
                <button
                  key={preset.num}
                  type="button"
                  onClick={() => setPhoneDigits(preset.num)}
                  className="px-2.5 py-1 rounded-full bg-surface-container-low dark:bg-slate-800 hover:bg-secondary-container/60 text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {!knownMatch && isPhoneValid && (
            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Nomzod F.I.Sh
              </label>
              <input
                type="text"
                value={customCandidateName}
                onChange={(e) => setCustomCandidateName(e.target.value)}
                placeholder="Ism familiyani kiriting..."
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white border border-surface-container dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
          )}

          {/* Live User Search Card */}
          {isPhoneValid ? (
            <div className="bg-secondary-container/30 dark:bg-emerald-950/25 rounded-xl p-3 space-y-2 border border-primary/15">
              <div className="flex items-center gap-1.5 text-primary text-xs font-bold">
                <span className="material-symbols-outlined material-symbols-filled text-[17px]">
                  check_circle
                </span>
                <span>OlibKel tizimida foydalanuvchi topildi</span>
              </div>
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-3 flex items-center justify-between gap-3 shadow-sm">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-primary text-on-primary font-bold flex items-center justify-center shrink-0">
                    {resolvedFullName
                      .split(' ')
                      .map((w) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-on-surface dark:text-white truncate">
                        {resolvedFullName}
                      </span>
                      <span className="material-symbols-outlined material-symbols-filled text-primary text-[16px]">
                        verified
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-outline dark:text-slate-400">
                      ID: {resolvedUserId} · +998 {cleanDigits.slice(0, 2)} ••• {cleanDigits.slice(5, 7)}{' '}
                      {cleanDigits.slice(7, 9)}
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-bold shrink-0">
                  Faol
                </span>
              </div>
              <p className="text-[11px] text-outline dark:text-slate-400 flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">shield</span>
                Xavfsizlik maqsadida faqat tasdiqlangan ochiq profil ma’lumotlari ko‘rsatiladi.
              </p>
            </div>
          ) : (
            <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3 text-xs text-outline">
              Qidirish uchun kamida 9 ta raqam kiriting (masalan: 97 555 44 33).
            </div>
          )}
        </div>

        {/* STEP 2: Role and Salary */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Lavozim va maosh shartlari
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-outline">Majburiy</span>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block">
              Tizimdagi asosiy rol
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ROLE_CARDS.map((card) => {
                const active = selectedRole === card.role;
                return (
                  <button
                    key={card.role}
                    type="button"
                    onClick={() => handleSelectRole(card.role)}
                    className={`flex items-center gap-2.5 p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                      active
                        ? 'bg-primary/10 border-primary/40 shadow-sm'
                        : 'bg-surface-container-low dark:bg-slate-800 border-transparent hover:border-surface-container-high'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[20px] ${
                        active ? 'text-primary material-symbols-filled' : 'text-outline'
                      }`}
                    >
                      {card.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                        {card.title}
                      </div>
                      <div className="text-[11px] text-outline dark:text-slate-400 truncate">
                        {card.subtitle}
                      </div>
                    </div>
                    {active && (
                      <span className="material-symbols-outlined text-[16px] text-primary">
                        check
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => navigate('custom-role-editor')}
                className="col-span-2 flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container dark:hover:bg-slate-700/70 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-primary">tune</span>
                  <span className="text-xs font-bold text-on-surface dark:text-white">
                    Maxsus rol yaratish yoki tanlash
                  </span>
                </div>
                <span className="material-symbols-outlined text-[18px] text-outline">
                  chevron_right
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300">
                Kasbiy unvon / Qo‘shimcha nom
              </label>
              <span className="text-[11px] text-outline">Ixtiyoriy</span>
            </div>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder="Masalan: Bosh kassir"
              className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white border border-surface-container dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block">
              Oylik maosh miqdori
            </label>
            <div className="flex items-center justify-between bg-surface-container-low dark:bg-slate-800 rounded-xl h-12 px-3 border border-surface-container dark:border-slate-700 focus-within:ring-2 focus-within:ring-primary/40">
              <input
                type="text"
                inputMode="numeric"
                value={formatSum(salaryAmount)}
                onChange={(e) => handleSalaryChange(e.target.value)}
                className="w-full bg-transparent text-base font-bold text-on-surface dark:text-white tabular-nums focus:outline-none"
              />
              <span className="text-xs font-bold text-primary pl-2 shrink-0">so‘m</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-outline">Tezkor qo‘shish:</span>
              {[
                { label: '+200k', inc: 200000 },
                { label: '+500k', inc: 500000 },
                { label: '+1 mln', inc: 1000000 },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setSalaryAmount((s) => s + chip.inc)}
                  className="px-2.5 py-1 rounded-full bg-surface-container dark:bg-slate-800 hover:bg-secondary-container hover:text-on-secondary-container text-xs font-bold transition-colors cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block">
                Maosh to‘lanadigan sana
              </label>
              <select
                value={paymentDay}
                onChange={(e) => setPaymentDay(Number(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white border border-surface-container dark:border-slate-700 focus:outline-none"
              >
                <option value={1}>Har oyning 1-sanasida</option>
                <option value={5}>Har oyning 5-sanasida</option>
                <option value={10}>Har oyning 10-sanasida</option>
                <option value={15}>Har oyning 15-sanasida</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block">
                Ish boshlash sanasi
              </label>
              <select
                value={startDateLabel}
                onChange={(e) => setStartDateLabel(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white border border-surface-container dark:border-slate-700 focus:outline-none"
              >
                <option value="01 Mart 2025">01 Mart 2025 (Ertaga)</option>
                <option value="03 Mart 2025">03 Mart 2025 (Dushanba)</option>
                <option value="05 Mart 2025">05 Mart 2025 (Chorshanba)</option>
                <option value="Bugun">Bugundan boshlash</option>
              </select>
            </div>
          </div>
        </div>

        {/* STEP 3: Permission Preview */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center">
                3
              </span>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Dastlabki huquqlar ko‘rinishi
              </h3>
            </div>
            <span className="text-xs font-semibold text-primary">
              {roleConfig.title} profili
            </span>
          </div>

          <div className="bg-surface-container-low dark:bg-slate-800/60 rounded-xl p-2.5 space-y-2">
            {roleConfig.granted.map((item) => (
              <div
                key={item}
                className="flex items-center justify-between bg-surface-container-lowest dark:bg-slate-900 p-2.5 rounded-lg"
              >
                <div className="flex items-center gap-2 min-w-0 pr-2">
                  <span className="material-symbols-outlined material-symbols-filled text-primary text-[18px] shrink-0">
                    check_circle
                  </span>
                  <span className="text-xs font-medium text-on-surface dark:text-white truncate">
                    {item}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-primary shrink-0">Ruxsat</span>
              </div>
            ))}

            {roleConfig.restricted.map((item) => (
              <div
                key={item}
                className="flex items-center justify-between bg-surface-container-lowest dark:bg-slate-900 p-2.5 rounded-lg opacity-85"
              >
                <div className="flex items-center gap-2 min-w-0 pr-2">
                  <span className="material-symbols-outlined material-symbols-filled text-error text-[18px] shrink-0">
                    cancel
                  </span>
                  <span className="text-xs font-medium text-on-surface-variant dark:text-slate-300 truncate">
                    {item}
                  </span>
                </div>
                <span className="text-[11px] font-bold text-error shrink-0">Taqiqlangan</span>
              </div>
            ))}

            <button
              type="button"
              onClick={() => navigate('staff-roles')}
              className="w-full py-2 text-xs font-bold text-primary hover:underline flex items-center justify-center gap-1 cursor-pointer"
            >
              <span>Huquqlarni moslashtirish</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </div>
        </div>

        {/* STEP 4: Invitation Note */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center">
                4
              </span>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Taklif xabari / Izoh
              </h3>
            </div>
            <span className="text-[11px] text-outline">Ixtiyoriy</span>
          </div>
          <textarea
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Xodim uchun samimiy taklif matni yozing..."
            className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white border border-surface-container dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
          />
        </div>

        {/* Sticky Submit Footer */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-30 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800 p-4">
          <div className="max-w-3xl mx-auto">
            <button
              type="submit"
              disabled={!isPhoneValid || salaryAmount <= 0}
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary font-bold text-sm shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">send</span>
              <span>Taklif yuborish</span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
