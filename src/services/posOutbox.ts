import type { PosSaleRequestDto } from './posApi';

export interface PosOutboxEntry {
  offline_id: string;
  store_id: number;
  payload: PosSaleRequestDto;
  created_at: string;
  last_error?: string | null;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;
type StoreId = number | string;

export interface PosBatchResult {
  results: Array<{
    offline_id: string;
    success: boolean;
    error?: { code?: string; message?: string };
  }>;
}

/** The server accepts at most this many sales in one request. */
export const POS_BATCH_LIMIT = 100;

/**
 * Every queued sale has its own storage key. Adding or removing one sale therefore never rewrites
 * another one: not while a sync is running, and not from a second browser tab.
 */
const prefix = (storeId: StoreId) => `olibkel_pos_sale_${storeId}:`;
const legacyKey = (storeId: StoreId) => `olibkel_pos_outbox_${storeId}`;

const storageOf = (storage?: StorageLike): StorageLike => storage ?? window.localStorage;

function write(storage: StorageLike, key: string, value: string): boolean {
  try {
    storage.setItem(key, value);
    return storage.getItem(key) === value;
  } catch {
    return false;
  }
}

function migrateLegacy(storeId: StoreId, storage: StorageLike): void {
  try {
    const raw = storage.getItem(legacyKey(storeId));
    if (!raw) return;
    const entries = JSON.parse(raw) as PosOutboxEntry[];
    const saved = entries.every((entry) =>
      write(storage, prefix(storeId) + entry.offline_id, JSON.stringify(entry))
    );
    if (saved) storage.removeItem(legacyKey(storeId));
  } catch {
    // An unreadable old queue stays where it is.
  }
}

export function loadPosOutbox(storeId: StoreId, storage?: StorageLike): PosOutboxEntry[] {
  try {
    const store = storageOf(storage);
    migrateLegacy(storeId, store);
    const entries: PosOutboxEntry[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i);
      if (!key?.startsWith(prefix(storeId))) continue;
      try {
        entries.push(JSON.parse(store.getItem(key) || '') as PosOutboxEntry);
      } catch {
        // Keep the unreadable record in storage, it is never deleted silently.
      }
    }
    return entries.sort((a, b) => a.created_at.localeCompare(b.created_at));
  } catch {
    return [];
  }
}

/** false: the sale is NOT on this device, so the cart must stay on the screen. */
export function addToPosOutbox(storeId: StoreId, entry: PosOutboxEntry, storage?: StorageLike): boolean {
  try {
    return write(storageOf(storage), prefix(storeId) + entry.offline_id, JSON.stringify(entry));
  } catch {
    return false;
  }
}

export function removeFromPosOutbox(storeId: StoreId, offlineId: string, storage?: StorageLike): void {
  try {
    storageOf(storage).removeItem(prefix(storeId) + offlineId);
  } catch {
    // Sending it once more is harmless: the server recognises the offline_id.
  }
}

const running = new Map<string, Promise<PosFlushResult>>();

export interface PosFlushResult {
  sent: number;
  rejected: number;
  /** True when the server could not be reached. */
  offline: boolean;
}

/**
 * Sends the queue of one store. Calls made while it runs share the same run, a sale added meanwhile
 * is picked up by it, and only the offline_ids confirmed by the server leave the queue.
 */
export function flushPosOutbox(
  storeId: StoreId,
  send: (sales: PosSaleRequestDto[]) => Promise<PosBatchResult>,
  storage?: StorageLike
): Promise<PosFlushResult> {
  const key = String(storeId);
  const active = running.get(key);
  if (active) return active;

  const run = (async (): Promise<PosFlushResult> => {
    const result: PosFlushResult = { sent: 0, rejected: 0, offline: false };
    const tried = new Set<string>();
    for (;;) {
      const batch = loadPosOutbox(storeId, storage)
        .filter((entry) => !tried.has(entry.offline_id))
        .slice(0, POS_BATCH_LIMIT);
      if (batch.length === 0) return result;
      batch.forEach((entry) => tried.add(entry.offline_id));
      let response: PosBatchResult;
      try {
        response = await send(batch.map((entry) => entry.payload));
      } catch {
        result.offline = true;
        return result;
      }
      for (const entry of batch) {
        const answer = response.results.find((r) => r.offline_id === entry.offline_id);
        if (answer?.success) {
          removeFromPosOutbox(storeId, entry.offline_id, storage);
          result.sent += 1;
        } else if (answer) {
          result.rejected += 1;
          addToPosOutbox(
            storeId,
            { ...entry, last_error: answer.error?.message || answer.error?.code || 'Server rad etdi' },
            storage
          );
        }
      }
    }
  })().finally(() => running.delete(key));
  running.set(key, run);
  return run;
}

/** Sold on this device but not yet known to the server. */
export function queuedQuantity(entries: PosOutboxEntry[], productId: string): number {
  return entries.reduce(
    (acc, entry) =>
      acc +
      entry.payload.items
        .filter((item) => String(item.product_id) === productId)
        .reduce((sum, item) => sum + item.quantity, 0),
    0
  );
}

/** No connection, a timeout or a gateway error: the server may or may not have written the sale. */
export function isUnconfirmedSaleError(error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status;
  return status === 0 || status === 502 || status === 503 || status === 504;
}
