import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PosSaleRequestDto } from './posApi';
import {
  addToPosOutbox,
  flushPosOutbox,
  isUnconfirmedSaleError,
  loadPosOutbox,
  PosBatchResult,
  PosOutboxEntry,
  queuedQuantity,
} from './posOutbox';

class MemoryStorage {
  map = new Map<string, string>();
  full = false;
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    if (this.full) throw new Error('QuotaExceededError');
    this.map.set(key, value);
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
}

let clock = 0;
const sale = (offline_id: string, store_id = 1): PosOutboxEntry => ({
  offline_id,
  store_id,
  created_at: new Date(1_800_000_000_000 + (clock += 1000)).toISOString(),
  payload: { offline_id, items: [{ product_id: 7, quantity: 2 }] } as unknown as PosSaleRequestDto,
});
const ids = (storage: MemoryStorage, store = 1) => loadPosOutbox(store, storage).map((e) => e.offline_id);
const ok = (sales: PosSaleRequestDto[]): PosBatchResult => ({
  results: sales.map((s) => ({ offline_id: s.offline_id!, success: true })),
});

describe('posOutbox', () => {
  it('keeps sale B that was added while sale A was on its way', async () => {
    const storage = new MemoryStorage();
    addToPosOutbox(1, sale('A'), storage);
    let calls = 0;
    const result = await flushPosOutbox(
      1,
      async (sales) => {
        calls += 1;
        if (calls === 1) {
          assert.deepEqual(sales.map((s) => s.offline_id), ['A']);
          addToPosOutbox(1, sale('B'), storage);
          return ok(sales);
        }
        throw new Error('offline');
      },
      storage
    );
    assert.deepEqual(ids(storage), ['B']);
    assert.deepEqual(result, { sent: 1, rejected: 0, offline: true });
  });

  it('runs one sync at a time for a store', async () => {
    const storage = new MemoryStorage();
    addToPosOutbox(1, sale('A'), storage);
    const sent: string[] = [];
    const send = async (sales: PosSaleRequestDto[]) => {
      await new Promise((r) => setTimeout(r, 5));
      sent.push(...sales.map((s) => s.offline_id!));
      return ok(sales);
    };
    await Promise.all([flushPosOutbox(1, send, storage), flushPosOutbox(1, send, storage)]);
    assert.deepEqual(sent, ['A']);
    assert.deepEqual(ids(storage), []);
  });

  it('removes only confirmed sales and remembers why the others were refused', async () => {
    const storage = new MemoryStorage();
    ['A', 'B', 'C'].forEach((id) => addToPosOutbox(1, sale(id), storage));
    await flushPosOutbox(
      1,
      async () => ({
        results: [
          { offline_id: 'A', success: true },
          { offline_id: 'B', success: false, error: { code: 'POS_PRICE_CHANGED', message: 'Narx o‘zgargan' } },
        ],
      }),
      storage
    );
    assert.deepEqual(ids(storage), ['B', 'C']);
    assert.equal(loadPosOutbox(1, storage)[0].last_error, 'Narx o‘zgargan');
  });

  it('keeps the queue after a timeout and a reopened page, and sends the same id again', async () => {
    const storage = new MemoryStorage();
    addToPosOutbox(1, sale('A'), storage);
    await flushPosOutbox(1, async () => Promise.reject(new Error('timeout')), storage);
    const reopened = new MemoryStorage();
    reopened.map = new Map(JSON.parse(JSON.stringify([...storage.map])));
    const sent: string[] = [];
    await flushPosOutbox(1, async (s) => (sent.push(...s.map((x) => x.offline_id!)), ok(s)), reopened);
    assert.deepEqual(sent, ['A']);
    assert.deepEqual(ids(reopened), []);
  });

  it('keeps stores apart, also when one id starts with the other', async () => {
    const storage = new MemoryStorage();
    addToPosOutbox(1, sale('A'), storage);
    addToPosOutbox(12, sale('B', 12), storage);
    await flushPosOutbox(1, async (s) => ok(s), storage);
    assert.deepEqual(ids(storage, 1), []);
    assert.deepEqual(ids(storage, 12), ['B']);
  });

  it('says so when the device could not save the sale', () => {
    const storage = new MemoryStorage();
    storage.full = true;
    assert.equal(addToPosOutbox(1, sale('A'), storage), false);
  });

  it('takes over the old single-key queue', () => {
    const storage = new MemoryStorage();
    storage.setItem('olibkel_pos_outbox_1', JSON.stringify([sale('A'), sale('B')]));
    assert.deepEqual(ids(storage), ['A', 'B']);
    assert.equal(storage.getItem('olibkel_pos_outbox_1'), null);
  });

  it('sends more than a hundred sales in several requests', async () => {
    const storage = new MemoryStorage();
    for (let i = 0; i < 101; i += 1) addToPosOutbox(1, sale(`S${i}`), storage);
    const sizes: number[] = [];
    await flushPosOutbox(1, async (s) => (sizes.push(s.length), ok(s)), storage);
    assert.deepEqual(sizes, [100, 1]);
  });

  it('counts what is sold but not sent, and tells a lost answer from a refusal', () => {
    assert.equal(queuedQuantity([sale('A'), sale('B')], '7'), 4);
    assert.equal(isUnconfirmedSaleError({ status: 0 }), true);
    assert.equal(isUnconfirmedSaleError({ status: 409 }), false);
  });
});
