import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSalaryConfigPayload,
  extractIsoDateOnly,
  formatMonthLabelUz,
  getCurrentMonthFirstIso,
  getNextMonthFirstIso,
  getPermissionGroupMetaUz,
  getPermissionLabelUz,
  getTashkentTodayIso,
  mapActivityLogsToAuditEvents,
  mapInvitationDtoToModel,
  mapInvitationStatusFromBackend,
  mapPayrollDashboardToRecords,
  mapRoleDtoToCustomRole,
  mapSalaryTypeLabelUz,
  normalizePhoneUzE164,
  normalizeSalaryEffectiveDate,
  normalizeStaffListResponse,
  stepMonthKey,
} from './staffHelpers.ts';
import type {
  PayrollDashboardDto,
  RoleDto,
  StaffActivityLogsResponseDto,
  StaffInvitationDto,
  StaffListResponseDto,
} from '../services/staffApi.ts';

test('normalizePhoneUzE164 formats Uzbekistan phone numbers to strict +998XXXXXXXXX', () => {
  assert.equal(normalizePhoneUzE164('+998 90 123-45-67'), '+998901234567');
  assert.equal(normalizePhoneUzE164('90 123 45 67'), '+998901234567');
  assert.equal(normalizePhoneUzE164('998917654321'), '+998917654321');
  assert.equal(normalizePhoneUzE164('+998 90 123'), null);
  assert.equal(normalizePhoneUzE164(''), null);
});

test('stepMonthKey and formatMonthLabelUz step across years and render Uzbek months', () => {
  assert.equal(stepMonthKey('2026-12', 1), '2027-01');
  assert.equal(stepMonthKey('2026-01', -1), '2025-12');
  assert.equal(formatMonthLabelUz('2026-12'), 'Dekabr 2026');
  assert.equal(formatMonthLabelUz('2026-03'), 'Mart 2026');
});

test('normalizeStaffListResponse splits registered staff and invited rows from exact backend payload', () => {
  const rolesDto: RoleDto[] = [
    {
      id: 2,
      name: 'Kassir',
      is_system: true,
      staff_count: 1,
      permissions: ['pos.sell', 'orders.view'],
    },
  ];
  const customRoles = rolesDto.map(mapRoleDtoToCustomRole);

  const backendPayload: StaffListResponseDto = {
    summary: {
      total_staff: 2,
      registered_count: 1,
      active_count: 1,
      pending_invitations: 1,
    },
    items: [
      {
        staff_id: 7,
        user_id: 42,
        full_name: 'Ali Valiyev',
        phone: '+998901234567',
        avatar_url: null,
        role: { id: 2, name: 'Kassir' },
        status: 'active',
        permissions: ['pos.sell', 'orders.view'],
        salary_type: 'fixed',
        monthly_salary: 3000000,
        payment_day: 5,
        joined_at: '2026-11-01T08:00:00Z',
        notifications: { push: true, sms: false, telegram: false },
        telegram_linked: false,
      },
      {
        staff_id: null,
        invitation_id: 12,
        full_name: 'Vali',
        phone: '+998917654321',
        role: { id: 2, name: 'Kassir' },
        status: 'invited',
        invitation_status: 'pending_employee_acceptance',
        invited_at: '2026-12-10T09:00:00Z',
      },
    ],
    pagination: { page: 1, limit: 20, total: 2 },
  };

  const result = normalizeStaffListResponse(backendPayload, '1', customRoles);

  assert.equal(result.summary.totalStaff, 2);
  assert.equal(result.summary.registeredCount, 1);
  assert.equal(result.summary.activeCount, 1);
  assert.equal(result.summary.pendingInvitations, 1);

  assert.equal(result.members.length, 1);
  assert.equal(result.members[0].id, '7');
  assert.equal(result.members[0].userId, 42);
  assert.equal(result.members[0].fullName, 'Ali Valiyev');
  assert.equal(result.members[0].customTitle, 'Kassir');
  assert.equal(result.members[0].monthlySalary, 3000000);
  assert.equal(result.members[0].paymentDay, 5);
  assert.equal(result.members[0].salaryType, 'fixed');
  assert.equal(result.members[0].onShift, true);
  assert.equal(result.members[0].suspended, false);
  assert.deepEqual(result.members[0].permissions, ['pos.sell', 'orders.view']);
  assert.deepEqual(result.members[0].notifications, {
    push: true,
    sms: false,
    telegram: false,
  });
  assert.equal(result.members[0].telegramLinked, false);

  assert.equal(result.invitedFallback.length, 1);
  assert.equal(result.invitedFallback[0].id, '12');
  assert.equal(result.invitedFallback[0].fullName, 'Vali');
  assert.equal(result.invitedFallback[0].status, 'pending_acceptance');
  assert.equal(result.invitedFallback[0].customTitle, 'Kassir');
});

test('mapInvitationDtoToModel resolves role_id and maps all backend invitation statuses', () => {
  const roles = [
    mapRoleDtoToCustomRole({
      id: 2,
      name: 'Kassir',
      is_system: true,
      staff_count: 1,
      permissions: ['pos.sell'],
    }),
  ];
  const dto: StaffInvitationDto = {
    invitation_id: 12,
    store_id: 1,
    user_id: 45,
    full_name: 'Vali',
    phone: '+998917654321',
    role_id: 2,
    status: 'pending_owner_approval',
    note: 'Sinov muddati',
    expires_at: '2026-12-17T09:00:00Z',
    created_at: '2026-12-10T09:00:00Z',
  };

  const model = mapInvitationDtoToModel(dto, roles);
  assert.equal(model.id, '12');
  assert.equal(model.customTitle, 'Kassir');
  assert.equal(model.status, 'accepted_awaiting_owner');
  assert.equal(model.rawStatus, 'pending_owner_approval');
  assert.deepEqual(model.permissionKeys, ['pos.sell']);
  assert.equal(model.note, 'Sinov muddati');

  assert.equal(mapInvitationStatusFromBackend('pending_employee_acceptance'), 'pending_acceptance');
  assert.equal(mapInvitationStatusFromBackend('pending_owner_approval'), 'accepted_awaiting_owner');
  assert.equal(mapInvitationStatusFromBackend('approved'), 'approved');
  assert.equal(mapInvitationStatusFromBackend('declined'), 'rejected');
  assert.equal(mapInvitationStatusFromBackend('cancelled'), 'cancelled');
  assert.equal(mapInvitationStatusFromBackend('expired'), 'cancelled');
});

test('mapPayrollDashboardToRecords maps 2026-12 payroll dashboard response accurately', () => {
  const members = normalizeStaffListResponse(
    {
      summary: { total_staff: 1, registered_count: 1, active_count: 1, pending_invitations: 0 },
      items: [
        {
          staff_id: 7,
          user_id: 42,
          full_name: 'Ali Valiyev',
          phone: '+998901234567',
          avatar_url: null,
          role: { id: 2, name: 'Kassir' },
          status: 'active',
          permissions: ['pos.sell'],
          salary_type: 'fixed',
          monthly_salary: 3000000,
          payment_day: 5,
          joined_at: '2026-11-01T08:00:00Z',
        },
      ],
      pagination: { page: 1, limit: 20, total: 1 },
    },
    '1'
  ).members;

  const payrollDto: PayrollDashboardDto = {
    month: '2026-12',
    total_accrued: 3000000,
    total_paid: 1000000,
    total_remaining: 2000000,
    currency: 'UZS',
    staff_payroll: [
      {
        staff_id: 7,
        full_name: 'Ali Valiyev',
        fixed_part: 3000000,
        bonus_part: 0,
        accrued_amount: 3000000,
        paid_amount: 1000000,
        remaining_amount: 2000000,
        salary_configured: true,
        salary_config_id: 4,
        is_locked: false,
        kpi: {
          pos_sales_amount: 0,
          online_orders_amount: 0,
          total_sales_month: 0,
          eligible_sales_amount: 0,
          orders_processed: 0,
          pos_sales_count: 0,
          unattributed_pos_count: 0,
          unattributed_online_orders_count: 0,
          attribution_complete: true,
          avg_check: 0,
        },
      },
    ],
  };

  const records = mapPayrollDashboardToRecords(payrollDto, '1', members);
  assert.equal(records.length, 1);
  assert.equal(records[0].periodKey, '2026-12');
  assert.equal(records[0].periodLabel, 'Dekabr 2026');
  assert.equal(records[0].baseSalary, 3000000);
  assert.equal(records[0].fixedPart, 3000000);
  assert.equal(records[0].bonusPart, 0);
  assert.equal(records[0].paidAmount, 1000000);
  assert.equal(records[0].remainingAmount, 2000000);
  assert.equal(records[0].status, 'partial');
  assert.equal(records[0].salaryConfigured, true);
  assert.equal(records[0].staffRoleLabel, 'Kassir');
  assert.equal(records[0].scheduledDateLabel, 'Har oy 5-kuni');
});

test('mapActivityLogsToAuditEvents maps backend activity log items cleanly', () => {
  const dto: StaffActivityLogsResponseDto = {
    pagination: { total: 1, page: 1, limit: 20 },
    items: [
      {
        log_id: 501,
        action: 'pos.sale',
        title: 'Sotuv #123',
        amount: 150000,
        ip_address: '1.2.3.4',
        created_at: '2026-12-10T10:00:00Z',
      },
    ],
  };

  const nowMs = Date.parse('2026-12-10T12:00:00Z');
  const events = mapActivityLogsToAuditEvents(dto, '1', '7', nowMs);
  assert.equal(events.length, 1);
  assert.equal(events[0].referenceCode, '#LOG-501');
  assert.equal(events[0].category, 'pos');
  assert.equal(events[0].badgeLabel, 'POS SOTUV');
  assert.equal(events[0].title, 'Sotuv #123');
  assert.equal(events[0].amountLabel, '150 000 so‘m');
  assert.equal(events[0].deviceLabel, 'IP: 1.2.3.4');
  assert.equal(events[0].datePeriod, 'today');
});

test('Uzbek labels for salary types and permission keys/groups work reliably', () => {
  assert.equal(mapSalaryTypeLabelUz('fixed'), 'Fiks oylik');
  assert.equal(mapSalaryTypeLabelUz('percent'), 'Savdodan foiz');
  assert.equal(mapSalaryTypeLabelUz('fixed_plus_percent'), 'Fiks + Foiz');
  assert.equal(mapSalaryTypeLabelUz(null), 'Sozlanmagan');

  assert.equal(getPermissionGroupMetaUz('pos').title, 'POS Kassa');
  assert.equal(getPermissionLabelUz('pos.sell'), 'POS kassa orqali sotish');
  assert.equal(getPermissionLabelUz('orders.view'), 'Buyurtmalarni ko‘rish');
  assert.equal(getPermissionLabelUz('custom.export'), 'Custom: export');
});

test('getTashkentTodayIso, getNextMonthFirstIso, and normalizeSalaryEffectiveDate always resolve YYYY-MM-01', () => {
  // 2026-12-11T20:00:00Z is already 2026-12-12 01:00:00 in Tashkent (UTC+5)
  assert.equal(getTashkentTodayIso(Date.parse('2026-12-11T20:00:00Z')), '2026-12-12');
  assert.equal(getCurrentMonthFirstIso('2026-12-12'), '2026-12-01');
  assert.equal(getNextMonthFirstIso('2026-12-12'), '2027-01-01');
  assert.equal(extractIsoDateOnly('2026-12-01T00:00:00Z'), '2026-12-01');

  // Unlocked current month keeps/normalizes to 2026-12-01 (even if loaded as 2026-12-12 or past 2026-11-01)
  assert.equal(
    normalizeSalaryEffectiveDate('2026-11-01', { todayIso: '2026-12-12', isCurrentMonthLocked: false }),
    '2026-12-01'
  );
  assert.equal(
    normalizeSalaryEffectiveDate('2026-12-12', { todayIso: '2026-12-12', isCurrentMonthLocked: false }),
    '2026-12-01'
  );
  // Locked current month gets bumped to next month 1st (2027-01-01)
  assert.equal(
    normalizeSalaryEffectiveDate('2026-12-01', { todayIso: '2026-12-12', isCurrentMonthLocked: true }),
    '2027-01-01'
  );
  // Future month is preserved as YYYY-MM-01
  assert.equal(
    normalizeSalaryEffectiveDate('2027-02-15', { todayIso: '2026-12-12', isCurrentMonthLocked: true }),
    '2027-02-01'
  );
});

test('buildSalaryConfigPayload forces YYYY-MM-01, validates decimal percentages, and rejects past months', () => {
  const fixedRes = buildSalaryConfigPayload(
    {
      salaryType: 'fixed',
      fixedAmountRaw: '3 000 000',
      salesPercentRaw: '5',
      paymentDayRaw: '5',
      includeOnlineOrders: true,
      effectiveFrom: '2026-12-12',
    },
    '2026-12-12'
  );
  assert.deepEqual(fixedRes.payload, {
    salary_type: 'fixed',
    fixed_amount: 3000000,
    sales_percent: 0,
    payment_day: 5,
    include_online_orders: false,
    effective_from: '2026-12-01',
  });

  // Decimal percent like 2.25 works (previously blocked by HTML5 step="0.5")
  const mixedRes = buildSalaryConfigPayload(
    {
      salaryType: 'fixed_plus_percent',
      fixedAmountRaw: '2000000',
      salesPercentRaw: '2,25',
      paymentDayRaw: 15,
      includeOnlineOrders: true,
      effectiveFrom: '2027-01',
    },
    '2026-12-12'
  );
  assert.deepEqual(mixedRes.payload, {
    salary_type: 'fixed_plus_percent',
    fixed_amount: 2000000,
    sales_percent: 2.25,
    payment_day: 15,
    include_online_orders: true,
    effective_from: '2027-01-01',
  });

  // Past month rejected cleanly
  const pastRes = buildSalaryConfigPayload(
    {
      salaryType: 'fixed',
      fixedAmountRaw: '2000000',
      salesPercentRaw: '0',
      paymentDayRaw: '5',
      includeOnlineOrders: false,
      effectiveFrom: '2026-11-01',
    },
    '2026-12-12'
  );
  assert.ok(pastRes.error && pastRes.error.includes('2026-11-01'));

  // Invalid payment day rejected
  const badDay = buildSalaryConfigPayload(
    {
      salaryType: 'percent',
      fixedAmountRaw: '0',
      salesPercentRaw: '4',
      paymentDayRaw: '35',
      includeOnlineOrders: false,
      effectiveFrom: '2026-12-01',
    },
    '2026-12-12'
  );
  assert.ok(badDay.error);
});

