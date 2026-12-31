import assert from 'node:assert/strict';
import { it } from 'node:test';
import { loadAllSuppliers, loadUnpaidInvoices } from './supplierInvoices';

it('finds the open invoices of a supplier beyond the first page', async () => {
  const all = Array.from({ length: 130 }, (_, i) => ({
    id: i + 1,
    remaining_debt: 1000,
    received_at: `2026-12-${String(1 + (i % 28)).padStart(2, '0')}T10:00:00+05:00`,
    payment_status: i % 2 ? 'unpaid' : 'partially_paid',
  }));
  const api = {
    getOverview: async (_store: unknown, params: any) => {
      assert.equal(params.supplier_id, 9);
      const rows = all.filter((r) => r.payment_status === params.payment_status);
      const size = 40;
      return {
        invoices: rows.slice((params.page - 1) * size, params.page * size),
        pagination: { has_next: params.page * size < rows.length },
      };
    },
  } as any;
  const found = await loadUnpaidInvoices(api, '1', 9);
  assert.equal(found.length, 130);
  assert.ok(found[0].received_at <= found[129].received_at);
});

it('loads every supplier, not only the first hundred', async () => {
  const api = {
    getSuppliers: async (_store: unknown, { page }: any) => ({
      items: page === 1 ? Array.from({ length: 100 }, (_, i) => ({ id: i + 1 })) : [{ id: 101 }],
      pagination: { has_next: page === 1 },
    }),
  } as any;
  assert.equal((await loadAllSuppliers(api, '1')).length, 101);
});
