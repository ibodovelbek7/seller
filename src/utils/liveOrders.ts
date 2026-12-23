export interface StoreOrderEvent {
  kind: 'created' | 'updated';
  orderId: number;
  storeId: number;
  orderNumber: string;
}

const MIN_RECONNECT_MS = 2_000;
const MAX_RECONNECT_MS = 60_000;

/** `ei/commerce/store/{id}/orders` kanalidagi xabarni o‘qiydi; begona xabar uchun null qaytaradi. */
export function parseStoreOrderEvent(raw: string): StoreOrderEvent | null {
  try {
    const data = JSON.parse(raw) as Record<string, unknown>;
    const orderId = Number(data?.order_id);
    const storeId = Number(data?.store_id);
    if (!orderId || !storeId) return null;
    return {
      kind: data.event === 'order.created' ? 'created' : 'updated',
      orderId,
      storeId,
      orderNumber: typeof data.order_number === 'string' ? data.order_number : `#${orderId}`,
    };
  } catch {
    return null;
  }
}

/** Kirish kaliti muddati tugashidan oldin yangisi bilan qayta ulanish vaqti. */
export function credentialRenewDelayMs(expiresInSeconds: number | undefined): number {
  const seconds = expiresInSeconds && expiresInSeconds > 0 ? expiresInSeconds : 3600;
  return Math.max(30, Math.round(seconds * 0.8)) * 1000;
}

export function nextReconnectDelayMs(attempt: number): number {
  return Math.min(MAX_RECONNECT_MS, MIN_RECONNECT_MS * 2 ** Math.max(0, attempt));
}
