import { MasterProductItem, NormalizedMasterProducts } from './reportNormalizers';

export function isAlreadyAddedError(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 'store_product_already_added';
}

const sameBarcode = (item: MasterProductItem, barcode: string) => item.barcode?.trim() === barcode;

/**
 * A full barcode is also checked against the barcode endpoint: it knows what the store has even
 * when the server's list does not send `already_added` yet.
 */
export async function markAddedByBarcode(
  page: NormalizedMasterProducts,
  search: string,
  isBarcodeAdded: (barcode: string) => Promise<boolean>
): Promise<{ page: NormalizedMasterProducts; barcodeAdded: boolean }> {
  const barcode = search.trim();
  if (!/^\d{8,14}$/.test(barcode)) return { page, barcodeAdded: false };
  if (page.items.some((item) => item.alreadyAdded && sameBarcode(item, barcode))) {
    return { page, barcodeAdded: true };
  }
  if (!(await isBarcodeAdded(barcode))) return { page, barcodeAdded: false };
  return {
    page: {
      ...page,
      items: page.items.map((item) =>
        sameBarcode(item, barcode) ? { ...item, alreadyAdded: true } : item
      ),
    },
    barcodeAdded: true,
  };
}

/** Which of the products the store already has; a rejected bulk request does not say. */
export async function findAddedIds(
  items: MasterProductItem[],
  isBarcodeAdded: (barcode: string) => Promise<boolean>
): Promise<number[]> {
  const withBarcode = items.filter((item) => item.barcode?.trim());
  const added: number[] = [];
  for (let i = 0; i < withBarcode.length; i += 5) {
    await Promise.all(
      withBarcode.slice(i, i + 5).map(async (item) => {
        if (await isBarcodeAdded(item.barcode!.trim())) added.push(item.id);
      })
    );
  }
  return added;
}
