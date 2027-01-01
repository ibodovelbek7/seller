import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  changedFields,
  loadAllByOffset,
  loadAllPages,
  pickById,
  salaryAmountError,
  sortDebtsForFifo,
} from './safeSelection';

describe('safeSelection', () => {
  const people = Array.from({ length: 100 }, (_, i) => ({ id: String(i + 1) }));

  it('loads every product of a big store once, in order', async () => {
    const store = Array.from({ length: 2450 }, (_, i) => ({ id: i + 1 }));
    const asked: number[] = [];
    const load = async (skip: number, limit: number) => {
      asked.push(skip);
      return { items: store.slice(skip, skip + limit), total: store.length };
    };
    assert.deepEqual(await loadAllByOffset(load), store);
    assert.equal(asked.length, 13);
    assert.deepEqual(await loadAllByOffset(async () => ({ items: [], total: 0 })), []);
  });

  it('never falls back to another record', () => {
    assert.equal(pickById(people, '7')?.id, '7');
    assert.equal(pickById(people, 7)?.id, '7');
    for (const missing of ['101', '', null, undefined]) assert.equal(pickById(people, missing), null);
  });

  it('previews FIFO in the server order: oldest debt first, overdue or not', () => {
    const sorted = sortDebtsForFifo([
      { id: 3, created_at: '2026-12-03T10:00:00+05:00' },
      { id: 2, created_at: '2026-12-01T10:00:00+05:00' },
      { id: 1, created_at: '2026-12-01T05:00:00Z' },
    ]);
    assert.deepEqual(sorted.map((d) => d.id), [1, 2, 3]);
  });

  it('blocks a salary payment above the balance', () => {
    assert.equal(salaryAmountError(500, 500), null);
    assert.match(salaryAmountError(501, 500) ?? '', /katta/);
    assert.ok(salaryAmountError(0, 500));
    assert.ok(salaryAmountError(100, 0));
  });

  it('sends only what was edited, so a parallel sale keeps its stock', () => {
    const before = { name: 'Cola', quantity: 10, costPrice: 9000 };
    assert.deepEqual(changedFields(before, { ...before, name: 'Cola 1.5L' }), { name: 'Cola 1.5L' });
    assert.deepEqual(changedFields(before, { ...before }), {});
    assert.deepEqual(changedFields(before, { ...before, quantity: 0 }), { quantity: 0 });
  });

  it('reads every page, so the 51st document is found', async () => {
    const docs = Array.from({ length: 51 }, (_, i) => i + 1);
    const all = await loadAllPages(async (page) => ({
      items: docs.slice((page - 1) * 20, page * 20),
      hasNext: page * 20 < docs.length,
    }));
    assert.deepEqual(all, docs);
  });
});
