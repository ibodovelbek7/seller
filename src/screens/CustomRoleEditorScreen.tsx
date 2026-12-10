import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import {
  ALL_PERMISSION_KEYS,
  PERMISSION_GROUPS,
  ROLE_TEMPLATE_PRESETS,
} from '../data/seedData';
import { CustomRole, RoleTemplateKey } from '../types';

const BADGE_COLORS: { id: CustomRole['color']; label: string; bg: string }[] = [
  { id: 'emerald', label: 'Yashil', bg: 'bg-primary text-on-primary' },
  { id: 'blue', label: 'Ko‘k', bg: 'bg-tertiary text-on-tertiary' },
  { id: 'purple', label: 'Binafsha', bg: 'bg-tertiary-container text-on-tertiary-container' },
  { id: 'amber', label: 'To‘q yashil', bg: 'bg-secondary text-on-secondary' },
];

const BADGE_ICONS = ['point_of_sale', 'inventory_2', 'local_shipping', 'receipt_long'];

export const CustomRoleEditorScreen: React.FC = () => {
  const {
    customRoles,
    selectedCustomRoleId,
    saveCustomRole,
    deleteCustomRole,
    goBack,
    showToast,
  } = useApp();

  const [editingId, setEditingId] = useState<string | null>(selectedCustomRoleId);
  const existing = customRoles.find((r) => r.id === editingId) || null;

  const [name, setName] = useState(
    existing?.name || 'Katta Kassir va Omborchi yordamchisi'
  );
  const [description, setDescription] = useState(
    existing?.description ||
      'Kassada barcha savdo amallarini olib boradi hamda yangi tovar partiyalarini omborga qabul qilib kirim qiladi.'
  );
  const [color, setColor] = useState<CustomRole['color']>(existing?.color || 'emerald');
  const [icon, setIcon] = useState<string>(existing?.icon || 'point_of_sale');
  const [templateToCopy, setTemplateToCopy] = useState<RoleTemplateKey>(
    existing?.baseTemplate || 'cashier'
  );
  const [checkedKeys, setCheckedKeys] = useState<string[]>(
    existing?.permissionKeys || [
      ...ROLE_TEMPLATE_PRESETS.cashier.keys,
      'inv.add_product',
      'pos.refund',
    ]
  );
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    pos: true,
    inventory: false,
    orders: false,
    debtors: false,
    finance: false,
  });

  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setDescription(existing.description);
    setColor(existing.color);
    setIcon(existing.icon);
    setTemplateToCopy(existing.baseTemplate);
    setCheckedKeys(existing.permissionKeys);
  }, [existing?.id]);

  const handleNewBlank = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setColor('emerald');
    setIcon('point_of_sale');
    setCheckedKeys(ROLE_TEMPLATE_PRESETS.cashier.keys);
  };

  const applyTemplate = () => {
    setCheckedKeys(ROLE_TEMPLATE_PRESETS[templateToCopy].keys);
    showToast(
      `"${ROLE_TEMPLATE_PRESETS[templateToCopy].label}" shablonidan ruxsatlar nusxalandi`,
      'content_copy'
    );
  };

  const applyRecommendedPack = () => {
    setCheckedKeys([
      ...ROLE_TEMPLATE_PRESETS.cashier.keys,
      'inv.add_product',
      'orders.view_contact',
      'debt.create_debtor',
    ]);
    showToast('Tavsiya etilgan balansli paket qo‘llandi', 'auto_fix_high');
  };

  const toggleGroupBulk = (groupId: string, enable: boolean) => {
    const group = PERMISSION_GROUPS.find((g) => g.id === groupId);
    if (!group) return;
    const unlockedKeys = group.items.filter((i) => !i.ownerLocked).map((i) => i.key);
    setCheckedKeys((prev) => {
      if (enable) {
        return Array.from(new Set([...prev, ...unlockedKeys]));
      }
      return prev.filter((k) => !unlockedKeys.includes(k));
    });
  };

  const toggleItem = (key: string, locked?: boolean) => {
    if (locked) return;
    setCheckedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Iltimos, rol nomini kiriting', 'warning');
      return;
    }
    const saved = await saveCustomRole({
      id: editingId || undefined,
      name: name.trim(),
      description: description.trim(),
      color,
      icon,
      baseTemplate: templateToCopy,
      permissionKeys: checkedKeys,
    });
    if (saved) {
      setEditingId(saved.id);
      goBack();
    }
  };

  const colorPreviewCls =
    BADGE_COLORS.find((c) => c.id === color)?.bg || 'bg-primary text-on-primary';

  return (
    <AppShell
      mode="stack"
      title="Maxsus Rol Konstruktori"
      rightAction={
        <button
          type="button"
          onClick={handleNewBlank}
          className="px-3 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">add</span>
          <span>Yangi</span>
        </button>
      }
    >
      <form onSubmit={handleSave} className="flex flex-col gap-4 pb-28 max-w-4xl mx-auto">
        {/* Saved Custom Roles Selector */}
        {customRoles.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={handleNewBlank}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                editingId === null
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-900 text-outline border border-surface-container dark:border-slate-800'
              }`}
            >
              + Yangi rol
            </button>
            {customRoles.map((cr) => (
              <button
                key={cr.id}
                type="button"
                onClick={() => setEditingId(cr.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  editingId === cr.id
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                <span className="material-symbols-outlined text-[15px]">{cr.icon}</span>
                <span>{cr.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* Top Ambient Banner */}
        <section className="rounded-2xl bg-surface-container-low dark:bg-slate-900 border border-surface-container/70 dark:border-slate-800 p-4 sm:p-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold mb-1.5">
              <span className="material-symbols-outlined text-[14px]">admin_panel_settings</span>
              <span>Xodimlar Vakolatlari</span>
            </div>
            <h2 className="text-lg font-bold text-on-surface dark:text-white">
              {editingId ? 'Maxsus rolni tahrirlash' : 'Yangi rol tuzilmasi'}
            </h2>
            <p className="text-xs text-outline dark:text-slate-400 mt-0.5">
              Xodimlar uchun moslashtirilgan xavfsiz va aniq huquqlarni belgilang.
            </p>
          </div>
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-xs ${colorPreviewCls}`}
          >
            <span className="material-symbols-outlined text-[26px]">{icon}</span>
          </div>
        </section>

        {/* Section 1: Role Information */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-4 rounded-full bg-primary" />
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                1. Rol parametrlari
              </h3>
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
              Majburiy
            </span>
          </div>

          <div>
            <label
              htmlFor="custom-role-name"
              className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1.5"
            >
              Rol nomi <span className="text-error">*</span>
            </label>
            <div className="relative flex items-center">
              <span className="material-symbols-outlined absolute left-3.5 text-outline text-[19px] pointer-events-none">
                badge
              </span>
              <input
                id="custom-role-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Masalan: Kassa va yetkazish menejeri"
                className="w-full h-11 pl-10 pr-4 bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="custom-role-desc"
                className="text-xs font-semibold text-on-surface-variant dark:text-slate-300"
              >
                Rol vazifasi va izohi
              </label>
              <span className="text-[11px] text-outline tabular-nums">
                {description.length}/200
              </span>
            </div>
            <textarea
              id="custom-role-desc"
              rows={2}
              maxLength={200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ushbu rolga tegishli majburiyatlarni qisqacha bayon eting..."
              className="w-full p-3 bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm rounded-xl focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block">
              Belgi va rang tanlovi
            </span>
            <div className="flex items-center justify-between gap-3 p-2.5 bg-surface-container-low dark:bg-slate-800 rounded-xl">
              <div className="flex items-center gap-2">
                {BADGE_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={c.label}
                    onClick={() => setColor(c.id)}
                    className={`w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-transform active:scale-95 ${c.bg}`}
                  >
                    {color === c.id && (
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    )}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                {BADGE_ICONS.map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setIcon(ic)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                      icon === ic
                        ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs ring-1 ring-primary/30'
                        : 'bg-surface-container dark:bg-slate-700 text-outline'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">{ic}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Duplicate Template */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[19px] text-primary">content_copy</span>
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Mavjud roldan nusxa olish
            </h3>
          </div>
          <p className="text-xs text-outline dark:text-slate-400">
            Tayyor shablonni asos sifatida tanlang va uning ruxsatlarini tahrirlang.
          </p>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <select
                value={templateToCopy}
                onChange={(e) => setTemplateToCopy(e.target.value as RoleTemplateKey)}
                className="w-full h-11 pl-3 pr-8 bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-semibold rounded-xl appearance-none focus:outline-none"
              >
                <option value="cashier">
                  Kassir ({ROLE_TEMPLATE_PRESETS.cashier.keys.length} ta ruxsat)
                </option>
                <option value="manager">
                  Menejer ({ROLE_TEMPLATE_PRESETS.manager.keys.length} ta ruxsat)
                </option>
                <option value="order_operator">
                  Buyurtma operatori ({ROLE_TEMPLATE_PRESETS.order_operator.keys.length} ta ruxsat)
                </option>
                <option value="stockkeeper">
                  Omborchi ({ROLE_TEMPLATE_PRESETS.stockkeeper.keys.length} ta ruxsat)
                </option>
              </select>
              <span className="material-symbols-outlined absolute right-2.5 top-1/2 -translate-y-1/2 text-outline text-[19px] pointer-events-none">
                expand_more
              </span>
            </div>
            <button
              type="button"
              onClick={applyTemplate}
              className="h-11 px-4 rounded-xl bg-secondary-container text-on-secondary-container text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">file_copy</span>
              <span>Nusxa olish</span>
            </button>
          </div>
        </section>

        {/* Section 3: Counter & Presets */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-4 rounded-full bg-primary" />
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Ruxsatlar Matritsasi
              </h3>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-on-primary text-xs font-bold tabular-nums">
              <span className="material-symbols-outlined text-[15px]">verified_user</span>
              <span>
                {checkedKeys.length} / {ALL_PERMISSION_KEYS.length} ta faol
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={applyRecommendedPack}
              className="flex-1 h-10 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">
                auto_fix_high
              </span>
              <span>Tavsiya etilgan paket</span>
            </button>
            <button
              type="button"
              onClick={() => setCheckedKeys([])}
              className="h-10 px-3.5 rounded-xl bg-error-container/70 text-on-error-container text-xs font-semibold flex items-center justify-center gap-1 shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">clear_all</span>
              <span>Tozalash</span>
            </button>
          </div>
        </section>

        {/* Section 4: Permission Accordions */}
        <div className="space-y-3">
          {PERMISSION_GROUPS.map((group) => {
            const isOpen = openGroups[group.id] ?? false;
            const unlockedItems = group.items.filter((i) => !i.ownerLocked);
            const selectedInGroup = group.items.filter((i) => checkedKeys.includes(i.key)).length;
            const allGroupSelected =
              unlockedItems.length > 0 &&
              unlockedItems.every((i) => checkedKeys.includes(i.key));

            return (
              <section
                key={group.id}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl border border-surface-container/70 dark:border-slate-800 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))
                  }
                  className="w-full p-4 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        group.tone === 'danger'
                          ? 'bg-error-container text-error'
                          : 'bg-secondary-container/70 text-on-secondary-container'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px]">{group.icon}</span>
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-on-surface dark:text-white truncate">
                        {group.title}
                      </h4>
                      <span className="text-xs text-primary font-medium tabular-nums">
                        Tanlangan: {selectedInGroup} / {group.items.length}
                      </span>
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-outline text-[20px]">
                    {isOpen ? 'expand_less' : 'expand_more'}
                  </span>
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 space-y-2.5 border-t border-surface-container/60 dark:border-slate-800 pt-3">
                    {unlockedItems.length > 0 && (
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
                        <div className="flex items-center gap-2">
                          <span className="material-symbols-outlined text-primary text-[18px]">
                            select_all
                          </span>
                          <span className="text-xs font-semibold text-on-surface dark:text-white">
                            Bo‘lim huquqlarini to‘liq yoqish
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={allGroupSelected}
                          onClick={() => toggleGroupBulk(group.id, !allGroupSelected)}
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer ${
                            allGroupSelected
                              ? 'bg-primary justify-end'
                              : 'bg-surface-container-highest dark:bg-slate-700 justify-start'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                        </button>
                      </div>
                    )}

                    {group.items.map((item) => {
                      const active = checkedKeys.includes(item.key);
                      return (
                        <div
                          key={item.key}
                          className="flex items-center justify-between gap-3 py-1.5"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-xs font-semibold text-on-surface dark:text-white">
                                {item.title}
                              </span>
                              {item.ownerLocked && (
                                <span className="px-1.5 py-0.5 rounded bg-error-container text-on-error-container text-[10px] font-semibold">
                                  Faqat egasi
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-outline dark:text-slate-400">
                              {item.description}
                            </p>
                          </div>

                          <button
                            type="button"
                            role="switch"
                            aria-checked={active}
                            disabled={item.ownerLocked}
                            onClick={() => toggleItem(item.key, item.ownerLocked)}
                            className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                              item.ownerLocked
                                ? 'bg-surface-container-highest dark:bg-slate-700 opacity-50 cursor-not-allowed justify-start'
                                : active
                                ? 'bg-primary justify-end cursor-pointer'
                                : 'bg-surface-container-highest dark:bg-slate-700 justify-start cursor-pointer'
                            }`}
                          >
                            <span className="w-4.5 h-4.5 rounded-full bg-white shadow-xs" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {/* Sensitive Permission Warning */}
        <section className="rounded-2xl bg-error-container/35 dark:bg-red-950/30 border border-error/15 p-4 flex items-start gap-3">
          <span className="material-symbols-outlined text-error text-[20px] shrink-0 mt-0.5">
            gavel
          </span>
          <div className="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed">
            <strong className="text-on-surface dark:text-white">
              Xavfsizlik eslatmasi:
            </strong>{' '}
            Maxsus rollar do‘kon egasi tomonidan tasdiqlanadi va moliyaviy maxfiy hisobotlar
            faqat egasiga ko‘rinadigan holatda qoladi.
          </div>
        </section>

        {editingId && customRoles.length > 1 && (
          <button
            type="button"
            onClick={() => {
              deleteCustomRole(editingId);
              handleNewBlank();
            }}
            className="text-xs font-semibold text-error hover:underline self-center cursor-pointer"
          >
            Ushbu maxsus rolni o‘chirish
          </button>
        )}

        {/* Sticky Bottom CTA */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-surface-container dark:border-slate-800 px-4 py-3 pb-safe">
          <div className="max-w-4xl mx-auto flex items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              className="w-1/3 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              <span>Maxsus rolni saqlash</span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
