import { PERMISSION_GROUPS } from '../data/seedData';
import { getTashkentTodayIso as businessDateIso } from './expenseMeta';
import type {
  CustomRole,
  PayrollRecord,
  StaffAuditCategory,
  StaffAuditEvent,
  StaffInvitation,
  StaffMember,
  StaffRole,
} from '../types';
import type {
  PayrollDashboardDto,
  RoleDto,
  StaffActivityLogsResponseDto,
  StaffInvitationDto,
  StaffListItemDto,
  StaffListResponseDto,
} from '../services/staffApi';

export interface StaffSummaryCounts {
  totalStaff: number;
  registeredCount: number;
  activeCount: number;
  pendingInvitations: number;
}

export interface BackendPermissionGroup {
  group: string;
  keys: string[];
}

const UZ_MONTHS = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

const UZ_MONTHS_SHORT = [
  'Yan',
  'Fev',
  'Mar',
  'Apr',
  'May',
  'Iyn',
  'Iyl',
  'Avg',
  'Sen',
  'Okt',
  'Noy',
  'Dek',
];

/**
 * Normalizes Uzbekistan phone numbers into backend-required E.164 pattern `^\+998[0-9]{9}$`.
 * Returns null if the digits cannot form a valid 12-digit 998XXXXXXXXX number.
 */
export function normalizePhoneUzE164(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('998')) {
    return `+${digits}`;
  }
  if (digits.length === 9) {
    return `+998${digits}`;
  }
  return null;
}

export function formatMonthKey(date: Date = new Date()): string {
  return getTashkentTodayIso(date.getTime()).slice(0, 7);
}

export function stepMonthKey(monthKey: string, deltaMonths: number): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  const [baseYear, month] = (match ? monthKey.trim() : formatMonthKey()).split('-').map(Number);
  const baseMonth = month - 1;
  const d = new Date(Date.UTC(baseYear, baseMonth + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabelUz(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!match) return monthKey;
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return monthKey;
  return `${UZ_MONTHS[monthIdx]} ${year}`;
}

export function getTashkentTodayIso(nowMs: number = Date.now()): string {
  return businessDateIso(new Date(nowMs));
}

export function getCurrentMonthFirstIso(todayIso: string = getTashkentTodayIso()): string {
  const match = /^(\d{4})-(\d{2})/.exec(todayIso.trim());
  if (!match) {
    const now = getTashkentTodayIso();
    return `${now.slice(0, 7)}-01`;
  }
  return `${match[1]}-${match[2]}-01`;
}

export function getNextMonthFirstIso(todayIso: string = getTashkentTodayIso()): string {
  const match = /^(\d{4})-(\d{2})/.exec(todayIso.trim());
  const baseYear = match ? Number(match[1]) : new Date().getUTCFullYear();
  const baseMonth = match ? Number(match[2]) - 1 : new Date().getUTCMonth();
  const next = new Date(Date.UTC(baseYear, baseMonth + 1, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-01`;
}

export function extractIsoDateOnly(raw?: string | null): string {
  if (!raw) return '';
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw.trim());
  if (match) return match[1];
  const monthMatch = /^(\d{4}-\d{2})$/.exec(raw.trim());
  return monthMatch ? `${monthMatch[1]}-01` : '';
}

export function toMonthFirstIso(raw?: string | null): string {
  if (!raw) return '';
  const match = /^(\d{4}-\d{2})/.exec(raw.trim());
  return match ? `${match[1]}-01` : '';
}

export function normalizeSalaryEffectiveDate(
  loadedEffectiveFrom?: string | null,
  options?: { todayIso?: string; isCurrentMonthLocked?: boolean }
): string {
  const todayIso = options?.todayIso || getTashkentTodayIso();
  const currentMonthFirst = getCurrentMonthFirstIso(todayIso);
  const cleanLoadedFirst = toMonthFirstIso(loadedEffectiveFrom);
  let candidate =
    cleanLoadedFirst && cleanLoadedFirst >= currentMonthFirst
      ? cleanLoadedFirst
      : currentMonthFirst;
  if (
    options?.isCurrentMonthLocked &&
    candidate.slice(0, 7) === currentMonthFirst.slice(0, 7)
  ) {
    candidate = getNextMonthFirstIso(todayIso);
  }
  return candidate;
}

export interface SalaryConfigInput {
  salaryType: 'fixed' | 'percent' | 'fixed_plus_percent';
  fixedAmountRaw: string;
  salesPercentRaw: string;
  paymentDayRaw: string | number;
  includeOnlineOrders: boolean;
  effectiveFrom: string;
}

export interface SalaryConfigPayload {
  salary_type: 'fixed' | 'percent' | 'fixed_plus_percent';
  fixed_amount: number;
  sales_percent: number;
  payment_day: number;
  include_online_orders: boolean;
  effective_from: string;
}

export function buildSalaryConfigPayload(
  input: SalaryConfigInput,
  todayIso: string = getTashkentTodayIso()
): { payload?: SalaryConfigPayload; error?: string } {
  const fixedDigits = input.fixedAmountRaw.replace(/\D/g, '');
  const numericFixed = fixedDigits ? Number(fixedDigits) : 0;
  const percentNormalized = input.salesPercentRaw.trim().replace(',', '.');
  const numericPercent = percentNormalized ? Number(percentNormalized) : 0;
  const numericPaymentDay =
    typeof input.paymentDayRaw === 'number'
      ? input.paymentDayRaw
      : Number(String(input.paymentDayRaw).replace(/\D/g, ''));

  if (input.salaryType === 'fixed' || input.salaryType === 'fixed_plus_percent') {
    if (!Number.isFinite(numericFixed) || numericFixed <= 0) {
      return { error: 'Fiks maosh summasini 0 dan katta kiriting' };
    }
    if (numericFixed > 1_000_000_000_000) {
      return { error: 'Fiks maosh summasi juda katta' };
    }
  }

  if (input.salaryType === 'percent' || input.salaryType === 'fixed_plus_percent') {
    if (!Number.isFinite(numericPercent) || numericPercent <= 0 || numericPercent > 100) {
      return { error: 'Savdo foizi 0 dan katta va 100 gacha bo‘lishi kerak' };
    }
  }

  if (!Number.isInteger(numericPaymentDay) || numericPaymentDay < 1 || numericPaymentDay > 31) {
    return { error: 'Oylik to‘lov kuni 1 dan 31 gacha butun son bo‘lishi kerak' };
  }

  const currentMonthFirst = getCurrentMonthFirstIso(todayIso);
  const effectiveMonthFirst = toMonthFirstIso(input.effectiveFrom) || currentMonthFirst;
  if (!/^\d{4}-\d{2}-01$/.test(effectiveMonthFirst)) {
    return { error: 'Kuchga kirish oyini to‘g‘ri tanlang (YYYY-MM-01)' };
  }
  if (effectiveMonthFirst < currentMonthFirst) {
    return {
      error: `O‘tgan oyga (${effectiveMonthFirst}) maosh qo‘yib bo‘lmaydi. Joriy oy (${currentMonthFirst}) yoki keyingi oyni tanlang`,
    };
  }

  return {
    payload: {
      salary_type: input.salaryType,
      fixed_amount: input.salaryType === 'percent' ? 0 : Math.round(numericFixed),
      sales_percent:
        input.salaryType === 'fixed' ? 0 : Math.round(numericPercent * 100) / 100,
      payment_day: numericPaymentDay,
      include_online_orders:
        input.salaryType === 'fixed' ? false : Boolean(input.includeOnlineOrders),
      effective_from: effectiveMonthFirst,
    },
  };
}

export function formatIsoDateShortUz(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${UZ_MONTHS_SHORT[d.getMonth()] || ''}, ${d.getFullYear()}`;
}

export function formatIsoDateTimeUz(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getDate()} ${UZ_MONTHS_SHORT[d.getMonth()] || ''}, ${hh}:${mm}`;
}

export function inferStaffRoleBucket(roleName?: string | null): StaffRole {
  const lower = (roleName || '').toLowerCase();
  if (lower.includes('menedj') || lower.includes('menej') || lower.includes('manag') || lower.includes('admin')) {
    return 'manager';
  }
  if (lower.includes('oshpaz') || lower.includes('chef') || lower.includes('cook')) {
    return 'chef';
  }
  if (lower.includes('ombor') || lower.includes('qadoq') || lower.includes('pack') || lower.includes('ware')) {
    return 'packer';
  }
  return 'cashier';
}

export function mapSalaryTypeLabelUz(
  salaryType?: 'fixed' | 'percent' | 'fixed_plus_percent' | null
): string {
  if (salaryType === 'fixed') return 'Fiks oylik';
  if (salaryType === 'percent') return 'Savdodan foiz';
  if (salaryType === 'fixed_plus_percent') return 'Fiks + Foiz';
  return 'Sozlanmagan';
}

export function mapInvitationStatusFromBackend(rawStatus?: string | null): StaffInvitation['status'] {
  switch (rawStatus) {
    case 'pending_employee_acceptance':
      return 'pending_acceptance';
    case 'pending_owner_approval':
      return 'accepted_awaiting_owner';
    case 'approved':
      return 'approved';
    case 'rejected':
    case 'declined':
      return 'rejected';
    case 'cancelled':
    case 'expired':
      return 'cancelled';
    default:
      return 'pending_acceptance';
  }
}

export function mapRoleDtoToCustomRole(dto: RoleDto): CustomRole {
  return {
    id: String(dto.id),
    name: dto.name,
    description: dto.is_system ? 'Tizim roli' : 'Maxsus filial roli',
    color: dto.is_system ? 'blue' : 'emerald',
    icon: dto.is_system ? 'verified_user' : 'tune',
    baseTemplate: 'custom',
    permissionKeys: Array.isArray(dto.permissions) ? dto.permissions : [],
    updatedAtLabel: `${dto.staff_count ?? 0} xodim`,
    isSystem: Boolean(dto.is_system),
    staffCount: Number(dto.staff_count ?? 0),
  };
}

export function mapStaffListItemToMember(
  dto: StaffListItemDto,
  storeId: string,
  resolveAvatar?: (url: string | null | undefined) => string | undefined
): StaffMember {
  const roleName = dto.role?.name || 'Xodim';
  const roleId = dto.role?.id ?? null;
  const permissions = Array.isArray(dto.permissions) ? dto.permissions : [];
  const salaryNum = dto.monthly_salary != null ? Number(dto.monthly_salary) : 0;

  return {
    id: String(dto.staff_id ?? dto.user_id ?? ''),
    userId: dto.user_id ?? null,
    storeId,
    fullName: dto.full_name,
    phone: dto.phone,
    role: inferStaffRoleBucket(roleName),
    roleId,
    customTitle: roleName,
    onShift: dto.status === 'active',
    suspended: dto.status === 'suspended',
    pinCode: dto.staff_id != null ? `ID #${dto.staff_id}` : '—',
    employeeCode: dto.staff_id != null ? `STF-${dto.staff_id}` : undefined,
    salaryType: dto.salary_type ?? null,
    monthlySalary: Number.isFinite(salaryNum) ? salaryNum : 0,
    paymentDay: dto.payment_day ?? null,
    joinedLabel: formatIsoDateShortUz(dto.joined_at),
    startDateLabel: formatIsoDateShortUz(dto.joined_at),
    permissions,
    permissionKeys: permissions,
    customRoleId: roleId != null ? String(roleId) : undefined,
    avatarUrl: resolveAvatar ? resolveAvatar(dto.avatar_url) : dto.avatar_url || undefined,
    notifications: dto.notifications
      ? {
          push: Boolean(dto.notifications.push),
          sms: Boolean(dto.notifications.sms),
          telegram: Boolean(dto.notifications.telegram),
        }
      : { push: false, sms: false, telegram: false },
    telegramLinked: Boolean(dto.telegram_linked),
  };
}

export function mapInvitationDtoToModel(
  dto: StaffInvitationDto,
  roles: CustomRole[] = []
): StaffInvitation {
  const matchedRole = roles.find((r) => Number(r.id) === Number(dto.role_id));
  const roleTitle = dto.role_name || matchedRole?.name || `Rol #${dto.role_id}`;
  return {
    id: String(dto.invitation_id),
    storeId: String(dto.store_id),
    code: `#INV-${dto.invitation_id}`,
    fullName: dto.full_name,
    phone: dto.phone,
    role: inferStaffRoleBucket(roleTitle),
    roleId: dto.role_id,
    customTitle: roleTitle,
    monthlySalary: 0,
    paymentDay: 5,
    startDateLabel: formatIsoDateShortUz(dto.created_at),
    invitedAtLabel: formatIsoDateTimeUz(dto.created_at),
    expiresAtLabel: formatIsoDateShortUz(dto.expires_at),
    status: mapInvitationStatusFromBackend(dto.status),
    rawStatus: dto.status,
    permissionKeys: matchedRole?.permissionKeys || [],
    note: dto.note || undefined,
  };
}

/**
 * Splits `/api/v1/stores/{store_id}/staff` response into:
 * - registered `staffMembers` (`staff_id != null && status !== 'invited'`)
 * - inline `invitedFallback` items (`status === 'invited'` or `staff_id == null`)
 * - normalized `summary` counters
 */
export function normalizeStaffListResponse(
  dto: StaffListResponseDto | null | undefined,
  storeId: string,
  roles: CustomRole[] = [],
  resolveAvatar?: (url: string | null | undefined) => string | undefined
): {
  members: StaffMember[];
  invitedFallback: StaffInvitation[];
  summary: StaffSummaryCounts;
} {
  const items = Array.isArray(dto?.items) ? dto.items : [];
  const members: StaffMember[] = [];
  const invitedFallback: StaffInvitation[] = [];

  for (const item of items) {
    const isInvitedRow = item.status === 'invited' || item.staff_id == null;
    if (isInvitedRow) {
      if (item.invitation_id != null) {
        const matchedRole = roles.find((r) => Number(r.id) === Number(item.role?.id));
        const roleTitle = item.role?.name || matchedRole?.name || 'Xodim';
        invitedFallback.push({
          id: String(item.invitation_id),
          storeId,
          code: `#INV-${item.invitation_id}`,
          fullName: item.full_name,
          phone: item.phone,
          avatarUrl: resolveAvatar ? resolveAvatar(item.avatar_url) : item.avatar_url || undefined,
          role: inferStaffRoleBucket(roleTitle),
          roleId: item.role?.id ?? undefined,
          customTitle: roleTitle,
          monthlySalary: 0,
          paymentDay: 5,
          startDateLabel: formatIsoDateShortUz(item.invited_at),
          invitedAtLabel: formatIsoDateTimeUz(item.invited_at),
          status: mapInvitationStatusFromBackend(item.invitation_status || 'pending_employee_acceptance'),
          rawStatus: item.invitation_status || 'pending_employee_acceptance',
          permissionKeys: matchedRole?.permissionKeys || [],
        });
      }
      continue;
    }
    members.push(mapStaffListItemToMember(item, storeId, resolveAvatar));
  }

  const rawSummary = dto?.summary;
  const summary: StaffSummaryCounts = {
    totalStaff: Number(rawSummary?.total_staff ?? members.length + invitedFallback.length),
    registeredCount: Number(rawSummary?.registered_count ?? members.length),
    activeCount: Number(
      rawSummary?.active_count ?? members.filter((m) => !m.suspended && m.onShift).length
    ),
    pendingInvitations: Number(rawSummary?.pending_invitations ?? invitedFallback.length),
  };

  return { members, invitedFallback, summary };
}

export function mapPayrollDashboardToRecords(
  dto: PayrollDashboardDto | null | undefined,
  storeId: string,
  staffMembers: StaffMember[] = []
): PayrollRecord[] {
  if (!dto || !Array.isArray(dto.staff_payroll)) return [];
  const periodKey = dto.month;
  const periodLabel = formatMonthLabelUz(periodKey);

  return dto.staff_payroll.map((row) => {
    const member = staffMembers.find((m) => String(m.id) === String(row.staff_id));
    const accrued = Number(row.accrued_amount ?? 0);
    const paid = Number(row.paid_amount ?? 0);
    const remaining = Number(row.remaining_amount ?? Math.max(0, accrued - paid));
    const status: PayrollRecord['status'] =
      accrued > 0 && remaining <= 0 ? 'paid' : paid > 0 ? 'partial' : 'pending';

    return {
      id: `${periodKey}-${row.staff_id}`,
      storeId,
      staffId: String(row.staff_id),
      staffName: row.full_name,
      staffRoleLabel: member?.customTitle || 'Xodim',
      employeeCode: member?.employeeCode || `STF-${row.staff_id}`,
      avatarUrl: member?.avatarUrl,
      periodKey,
      periodLabel,
      baseSalary: accrued,
      fixedPart: Number(row.fixed_part ?? 0),
      bonusPart: Number(row.bonus_part ?? 0),
      paidAmount: paid,
      remainingAmount: remaining,
      salaryConfigured: Boolean(row.salary_configured),
      isLocked: Boolean(row.is_locked),
      status,
      scheduledDateLabel: member?.paymentDay
        ? `Har oy ${member.paymentDay}-kuni`
        : periodLabel,
    };
  });
}

function classifyActivityAction(action: string): {
  category: StaffAuditCategory;
  badgeLabel: string;
} {
  const lower = (action || '').toLowerCase();
  if (lower.startsWith('pos')) {
    return { category: 'pos', badgeLabel: 'POS SOTUV' };
  }
  if (lower.startsWith('warehouse') || lower.startsWith('stock') || lower.startsWith('product')) {
    return { category: 'inventory', badgeLabel: 'OMBOR' };
  }
  if (lower.startsWith('order')) {
    return { category: 'nasiya', badgeLabel: 'BUYURTMA' };
  }
  if (lower.startsWith('payroll') || lower.startsWith('expense')) {
    return { category: 'expense', badgeLabel: 'MOLIYA' };
  }
  return { category: 'shift', badgeLabel: 'SOZLAMALAR' };
}

export function mapActivityLogsToAuditEvents(
  dto: StaffActivityLogsResponseDto | null | undefined,
  storeId: string,
  staffId: string,
  nowMs: number = Date.now()
): StaffAuditEvent[] {
  const items = Array.isArray(dto?.items) ? dto.items : [];
  const todayStr = getTashkentTodayIso(nowMs);
  const yesterdayStr = getTashkentTodayIso(nowMs - 86400000);

  return items.map((item) => {
    const { category, badgeLabel } = classifyActivityAction(item.action);
    const timestamp = Date.parse(item.created_at);
    const isoDay = Number.isFinite(timestamp) ? getTashkentTodayIso(timestamp) : '';
    const datePeriod: StaffAuditEvent['datePeriod'] =
      isoDay === todayStr ? 'today' : isoDay === yesterdayStr ? 'yesterday' : '7d';
    const [auditYear, auditMonth, auditDay] = isoDay.split('-').map(Number);
    const auditDateLabel = isoDay ? `${auditDay} ${UZ_MONTHS_SHORT[auditMonth - 1]}, ${auditYear}` : (item.created_at || '—');
    const dayGroupLabel =
      datePeriod === 'today'
        ? `Bugun (${auditDateLabel})`
        : datePeriod === 'yesterday'
        ? `Kecha (${auditDateLabel})`
        : auditDateLabel;

    const dt = new Date(item.created_at);
    const timeLabel = Number.isNaN(dt.getTime())
      ? item.created_at
      : dt.toLocaleTimeString('en-GB', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

    return {
      id: `log-${staffId}-${item.log_id}`,
      storeId,
      staffId,
      category,
      badgeLabel,
      referenceCode: `#LOG-${item.log_id}`,
      title: item.title || item.action,
      description: item.action,
      timeLabel,
      dayGroupLabel,
      datePeriod,
      amountLabel:
        item.amount != null && Number.isFinite(Number(item.amount))
          ? `${Math.round(Number(item.amount)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so‘m`
          : undefined,
      deviceLabel: item.ip_address ? `IP: ${item.ip_address}` : undefined,
    };
  });
}

const PERMISSION_GROUP_LABELS: Record<string, { title: string; subtitle: string; icon: string }> = {
  orders: { title: 'Buyurtmalar', subtitle: 'Onlayn buyurtmalarni ko‘rish va boshqarish', icon: 'receipt_long' },
  pos: { title: 'POS Kassa', subtitle: 'Kassa savdosi, smena va cheklar', icon: 'point_of_sale' },
  products: { title: 'Mahsulotlar', subtitle: 'Katalog, narxlar va qoldiqlar', icon: 'inventory_2' },
  warehouse: { title: 'Ombor', subtitle: 'Ombor zaxiralari va nakladnoylar', icon: 'warehouse' },
  staff: { title: 'Xodimlar', subtitle: 'Jamoa, takliflar va rollar boshqaruvi', icon: 'groups' },
  debts: { title: 'Nasiya', subtitle: 'Qarzdorlar va to‘lovlar', icon: 'credit_card' },
  payroll: { title: 'Maoshlar', subtitle: 'Oylik hisob-kitob va to‘lovlar', icon: 'payments' },
  expenses: { title: 'Xarajatlar', subtitle: 'Filial xarajatlari va toifalar', icon: 'account_balance_wallet' },
  debtors: { title: 'Nasiya va qarzdorlar', subtitle: 'Qarz yozish va undirish', icon: 'credit_score' },
  analytics: { title: 'Tahlil va hisobotlar', subtitle: 'Statistika va moliyaviy ko‘rsatkichlar', icon: 'bar_chart' },
  settings: { title: 'Do‘kon sozlamalari', subtitle: 'Filial profili va ish vaqtlari', icon: 'settings' },
  store: { title: 'Do‘kon boshqaruvi', subtitle: 'Do‘kon ma’lumotlari va holati', icon: 'storefront' },
};

const PERMISSION_KEY_LABELS: Record<string, string> = {
  'orders.view': 'Buyurtmalarni ko‘rish',
  'orders.update': 'Buyurtma holatini yangilash',
  'orders.cancel': 'Buyurtmani bekor qilish',
  'pos.sell': 'POS kassa orqali sotish',
  'pos.refund': 'POS chekni qaytarish (Vozvrat)',
  'pos.shift': 'Kassa smenasini ochish/yopish',
  'pos.view': 'POS tarixini ko‘rish',
  'products.view': 'Mahsulotlarni ko‘rish',
  'products.create': 'Yangi mahsulot qo‘shish',
  'products.edit': 'Mahsulotni tahrirlash',
  'products.delete': 'Mahsulotni o‘chirish',
  'warehouse.view': 'Ombor qoldiqlarini ko‘rish',
  'warehouse.edit': 'Ombor qoldig‘ini tahrirlash',
  'warehouse.intake': 'Nakladnoy kiritish',
  'staff.view': 'Xodimlar ro‘yxatini ko‘rish',
  'staff.manage': 'Xodimlarni boshqarish va taklif qilish',
  'staff.roles': 'Rollarni boshqarish',
  'payroll.view': 'Maoshlar panelini ko‘rish',
  'payroll.configure': 'Maosh stavkasini sozlash',
  'payroll.pay': 'Maosh to‘lovini amalga oshirish',
  'expenses.view': 'Xarajatlarni ko‘rish',
  'expenses.manage': 'Xarajat qo‘shish va tahrirlash',
  'debtors.view': 'Nasiya daftarini ko‘rish',
  'debtors.manage': 'Nasiya yozish va to‘lov qabul qilish',
  'analytics.view': 'Tahlil va hisobotlarni ko‘rish',
  'settings.edit': 'Do‘kon sozlamalarini o‘zgartirish',
};

export function getPermissionGroupMetaUz(group: string): {
  title: string;
  subtitle: string;
  icon: string;
} {
  const key = (group || '').toLowerCase();
  if (PERMISSION_GROUP_LABELS[key]) return PERMISSION_GROUP_LABELS[key];
  const capitalized = group ? group.charAt(0).toUpperCase() + group.slice(1) : 'Boshqa';
  return {
    title: capitalized,
    subtitle: `${capitalized} bo‘limi ruxsatlari`,
    icon: 'verified_user',
  };
}

export function getPermissionLabelUz(permKey: string): string {
  if (PERMISSION_KEY_LABELS[permKey]) return PERMISSION_KEY_LABELS[permKey];
  const known = PERMISSION_GROUPS.flatMap((group) => group.items).find((p) => p.key === permKey);
  if (known) return known.title;
  const parts = permKey.split('.');
  if (parts.length === 2) {
    const actionMap: Record<string, string> = {
      view: 'ko‘rish',
      create: 'yaratish',
      update: 'yangilash',
      edit: 'tahrirlash',
      delete: 'o‘chirish',
      manage: 'boshqarish',
      pay: 'to‘lash',
      configure: 'sozlash',
      sell: 'sotish',
      refund: 'qaytarish',
    };
    const g = getPermissionGroupMetaUz(parts[0]).title;
    const a = actionMap[parts[1]] || parts[1];
    return `${g}: ${a}`;
  }
  return permKey;
}
