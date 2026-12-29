import { PermissionGroupDef, RoleTemplateKey } from '../types';

export const BRAND_LOGO_URL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64' fill='none'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='64' y2='64' gradientUnits='userSpaceOnUse'%3E%3Cstop stop-color='%23006948'/%3E%3Cstop offset='1' stop-color='%2300855d'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23g)'/%3E%3Cpath d='M16 25C16 20.5817 19.5817 17 24 17H40C44.4183 17 48 20.5817 48 25V27.5C48 30.8137 45.3137 33.5 42 33.5C39.786 33.5 37.8522 32.3007 36.8139 30.5159C35.7756 32.3007 33.8418 33.5 31.6278 33.5C29.3823 33.5 27.4272 32.2677 26.3997 30.4434C25.3537 32.2627 23.3901 33.5 21.1278 33.5C17.745 33.5 16 30.7549 16 27.3722V25Z' stroke='%23ffffff' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M19.5 33.5V43C19.5 45.4853 21.5147 47.5 24 47.5H40C42.4853 47.5 44.5 45.4853 44.5 43V33.5' stroke='%23ffffff' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M27.5 47.5V39.5C27.5 38.3954 28.3954 37.5 29.5 37.5H34.5C35.6046 37.5 36.5 38.3954 36.5 39.5V47.5' stroke='%2385f8c4' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";

export function formatSum(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '0';
  }
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '0';
  }
  return value.toLocaleString('uz-UZ').replace(/,/g, ' ');
}

export function formatDateShort(isoOrStr: string | null | undefined): string {
  if (!isoOrStr) return '—';
  const parsed = new Date(isoOrStr);
  if (Number.isNaN(parsed.getTime())) return isoOrStr;
  return parsed.toLocaleDateString('uz-UZ', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(isoOrStr: string | null | undefined): string {
  if (!isoOrStr) return '—';
  const parsed = new Date(isoOrStr);
  if (Number.isNaN(parsed.getTime())) return isoOrStr;
  return parsed.toLocaleString('uz-UZ', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Canonical 29 backend RBAC permission keys matching /api/v1/stores/{storeId}/roles
 */
export const PERMISSION_GROUPS: PermissionGroupDef[] = [
  {
    id: 'pos',
    title: 'Kassa va Savdo (POS)',
    subtitle: 'POS terminali, sotish, qaytarish va smena yopish',
    icon: 'point_of_sale',
    tone: 'primary',
    primaryBadge: 'Asosiy',
    items: [
      {
        key: 'pos.view',
        title: 'Kassa va tarixni ko‘rish',
        description: 'POS terminal, savdolar tarixi va smena ma’lumotlariga kirish',
      },
      {
        key: 'pos.sell',
        title: 'Sotuv amalga oshirish',
        description: 'Naqd, karta, nasiya yoki aralash to‘lov bilan chek urish',
      },
      {
        key: 'pos.refund',
        title: 'Vozvrat (Qaytarish) qilish',
        description: 'Sotilgan tovarni kassadan qaytarib olish',
        badge: 'Muhim',
        badgeTone: 'warning',
      },
      {
        key: 'pos.z_report',
        title: 'Smena va Z-hisobot',
        description: 'Kassa smenasini ochish, kassa harakatlari va Z-hisobot bilan yopish',
      },
    ],
  },
  {
    id: 'warehouse',
    title: 'Ombor va Nakladnoylar',
    subtitle: 'Tovar qoldiqlari, ta’minotchilar va kirim fakturalari',
    icon: 'warehouse',
    tone: 'default',
    items: [
      {
        key: 'warehouse.view',
        title: 'Omborni ko‘rish',
        description: 'Ombor mahsulotlari, nakladnoylar va ta’minotchilar ro‘yxati',
      },
      {
        key: 'warehouse.edit',
        title: 'Ombor va kirimni boshqarish',
        description: 'Mahsulot qo‘shish/tahrirlash, nakladnoy va ta’minotchi kiritish',
      },
      {
        key: 'warehouse.pay',
        title: 'Nakladnoy to‘lovlarini kiritish',
        description: 'Ta’minotchilar oldidagi nakladnoy qarzlarini to‘lash',
        badge: 'Moliya',
        badgeTone: 'warning',
      },
    ],
  },
  {
    id: 'orders',
    title: 'Onlayn Buyurtmalar',
    subtitle: 'Mijoz buyurtmalari va yetkazib berish holatlari',
    icon: 'shopping_bag',
    tone: 'default',
    items: [
      {
        key: 'orders.view',
        title: 'Buyurtmalarni ko‘rish',
        description: 'Yangi, jarayondagi va yakunlangan buyurtmalar ro‘yxati',
      },
      {
        key: 'orders.update',
        title: 'Buyurtma holatini yangilash',
        description: 'Qabul qilish, tayyor va kuryerga topshirish bosqichlari',
      },
      {
        key: 'orders.cancel',
        title: 'Buyurtmani bekor qilish',
        description: 'Faol buyurtmani sabab ko‘rsatib rad etish',
        badge: 'Menejer',
        badgeTone: 'danger',
      },
    ],
  },
  {
    id: 'debts',
    title: 'Nasiya va Qarzdorlar',
    subtitle: 'Qarzdorlar profili, qarz hujjatlari va to‘lov undirish',
    icon: 'assignment_ind',
    tone: 'default',
    items: [
      {
        key: 'debts.view',
        title: 'Nasiyalarni ko‘rish',
        description: 'Qarzdorlar ro‘yxati, taqvim va hujjatlar holati',
      },
      {
        key: 'debts.create',
        title: 'Yangi qarz va qarzdor yaratish',
        description: 'Qo‘lda nasiya hujjati va yangi mijoz profili ochish',
      },
      {
        key: 'debts.edit',
        title: 'Nasiya hujjatini tahrirlash',
        description: 'Qarzdor ma’lumotlari, kredit limiti va muddatini o‘zgartirish',
      },
      {
        key: 'debts.pay',
        title: 'Qarz to‘lovini qabul qilish',
        description: 'FIFO yoki tanlangan hujjat bo‘yicha to‘lov qayd etish',
      },
      {
        key: 'debts.report',
        title: 'Nasiya hisobotini eksport qilish',
        description: 'PDF / XLSX hisobotlarni shakllantirish va yuklab olish',
      },
    ],
  },
  {
    id: 'expenses',
    title: 'Xarajatlar',
    subtitle: 'Do‘kon chiqimlari, toifalar va doimiy to‘lovlar',
    icon: 'receipt_long',
    tone: 'default',
    items: [
      {
        key: 'expenses.view',
        title: 'Xarajatlarni ko‘rish',
        description: 'Xarajatlar ro‘yxati va xarajatlar tahlili',
      },
      {
        key: 'expenses.create',
        title: 'Xarajat qo‘shish',
        description: 'Yangi xarajat va doimiy to‘lov yaratish',
      },
      {
        key: 'expenses.edit',
        title: 'Xarajatni tahrirlash',
        description: 'Summa, kategoriya va izohlarni o‘zgartirish',
      },
      {
        key: 'expenses.delete',
        title: 'Xarajatni o‘chirish',
        description: 'Xarajat yozuvi yoki toifasini o‘chirish',
        badge: 'Ehtiyot',
        badgeTone: 'danger',
      },
    ],
  },
  {
    id: 'finance_analytics',
    title: 'Moliya va Analitika',
    subtitle: 'Sof foyda, platforma to‘lovlari va tahlil panellari',
    icon: 'account_balance_wallet',
    tone: 'danger',
    sensitiveNotice:
      'Moliyaviy tushumlar, platforma to‘lovlari va sof foyda hisobotlari faqat vakolatli xodimlarga beriladi.',
    items: [
      {
        key: 'finance.view',
        title: 'Moliya va hisob-kitoblarni ko‘rish',
        description: 'Platforma to‘lovlari, kutilayotgan buyurtmalar va moliyaviy xulosa',
        badge: 'Moliya',
        badgeTone: 'danger',
      },
      {
        key: 'analytics.view',
        title: 'Biznes analitikasini ko‘rish',
        description: 'Filial va ko‘p do‘konli savdo hamda daromad analitikasi',
      },
    ],
  },
  {
    id: 'staff_roles_payroll',
    title: 'Xodimlar, Rollar va Maosh',
    subtitle: 'Jamoa, taklifnomalar, ruxsatlar va oylik to‘lovlar',
    icon: 'admin_panel_settings',
    tone: 'default',
    items: [
      {
        key: 'staff.view',
        title: 'Xodimlar va loglarni ko‘rish',
        description: 'Filial xodimlari ro‘yxati va faoliyat jurnali',
      },
      {
        key: 'staff.manage',
        title: 'Xodimlarni boshqarish',
        description: 'Taklif yuborish, tasdiqlash, bloklash va rolni o‘zgartirish',
      },
      {
        key: 'roles.manage',
        title: 'Rollarni yaratish va tahrirlash',
        description: 'Maxsus rollar va ruxsatlar matritsasini sozlash',
        badge: 'Rahbar',
        badgeTone: 'danger',
      },
      {
        key: 'payroll.view',
        title: 'Maosh jadvalini ko‘rish',
        description: 'Xodimlar maoshi hisoboti va tarixini ko‘rish',
      },
      {
        key: 'payroll.configure',
        title: 'Maosh stavkasini sozlash',
        description: 'Fiks summa, savdodan foiz va to‘lov sanasini belgilash',
      },
      {
        key: 'payroll.pay',
        title: 'Maosh to‘lash',
        description: 'Xodimlarga ish haqi to‘lovini qayd etish',
        badge: 'Moliya',
        badgeTone: 'danger',
      },
    ],
  },
  {
    id: 'store',
    title: 'Do‘kon Boshqaruvi',
    subtitle: 'Filial holati, sharhlar va do‘kon sozlamalari',
    icon: 'storefront',
    tone: 'default',
    items: [
      {
        key: 'store.view',
        title: 'Do‘kon ma’lumotlarini ko‘rish',
        description: 'Filial tafsilotlari, QR kod, sharhlar va bildirishnomalar',
      },
      {
        key: 'store.edit',
        title: 'Do‘kon holati va sharhlarni boshqarish',
        description: 'Do‘konni ochish/yopish va mijoz sharhlariga javob berish',
      },
    ],
  },
];

export const ALL_PERMISSION_KEYS = PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => i.key));

export const ROLE_TEMPLATE_PRESETS: Record<
  RoleTemplateKey,
  { label: string; description: string; keys: string[] }
> = {
  manager: {
    label: 'Menejer',
    description: 'Filial jarayonlari, buyurtmalar, ombor, nasiya va xarajatlarni boshqarish huquqi.',
    keys: ALL_PERMISSION_KEYS.filter(
      (k) => k !== 'roles.manage' && k !== 'payroll.pay' && k !== 'finance.view'
    ),
  },
  cashier: {
    label: 'Kassir',
    description: 'POS kassa, smena yopish, buyurtmalarni qabul qilish va nasiya to‘lovlarini yig‘ish.',
    keys: [
      'store.view',
      'pos.view',
      'pos.sell',
      'pos.z_report',
      'orders.view',
      'orders.update',
      'debts.view',
      'debts.pay',
      'warehouse.view',
    ],
  },
  order_operator: {
    label: 'Buyurtma operatori',
    description: 'Onlayn buyurtmalarni qabul qilish, holatini yangilash va ombor qoldig‘ini kuzatish.',
    keys: [
      'store.view',
      'orders.view',
      'orders.update',
      'warehouse.view',
      'pos.view',
    ],
  },
  stockkeeper: {
    label: 'Omborchi',
    description: 'Ombor qoldiqlari, nakladnoylar, ta’minotchilar va mahsulot nazorati.',
    keys: [
      'store.view',
      'warehouse.view',
      'warehouse.edit',
      'warehouse.pay',
      'pos.view',
    ],
  },
  custom: {
    label: 'Maxsus rol',
    description: 'Individual tanlangan ruxsatlar to‘plami.',
    keys: ['store.view', 'orders.view', 'pos.view', 'pos.sell', 'warehouse.view'],
  },
};
