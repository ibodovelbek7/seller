import type { SupplierDto, warehouseApi, WarehouseInvoiceDto } from './warehouseApi';

type OverviewLoader = Pick<typeof warehouseApi, 'getOverview'>;

/** Ta’minotchining hamma ochiq (to‘lanmagan va qisman to‘langan) nakladnoylari, eskisi birinchi. */
export async function loadUnpaidInvoices(
  api: OverviewLoader,
  storeId: string,
  supplierId: number,
  signal?: AbortSignal
): Promise<WarehouseInvoiceDto[]> {
  const found = new Map<number, WarehouseInvoiceDto>();
  for (const status of ['unpaid', 'partially_paid'] as const) {
    for (let page = 1; ; page += 1) {
      const res = await api.getOverview(
        storeId,
        { supplier_id: supplierId, payment_status: status, page, limit: 100 },
        signal
      );
      res.invoices.forEach((inv) => {
        if (inv.remaining_debt > 0) found.set(inv.id, inv);
      });
      if (!res.pagination.has_next || res.invoices.length === 0) break;
    }
  }
  return [...found.values()].sort((a, b) => a.received_at.localeCompare(b.received_at));
}

/** Do‘konning hamma ta’minotchilari: birinchi 100 tadan keyingisi ham tanlanadi va jamiga kiradi. */
export async function loadAllSuppliers(
  api: Pick<typeof warehouseApi, 'getSuppliers'>,
  storeId: string
): Promise<SupplierDto[]> {
  const items = new Map<number, SupplierDto>();
  for (let page = 1; ; page += 1) {
    const res = await api.getSuppliers(storeId, { page, limit: 100 });
    (res.items || []).forEach((s) => items.set(s.id, s));
    if (!res.pagination?.has_next || !res.items?.length) break;
  }
  return [...items.values()];
}
