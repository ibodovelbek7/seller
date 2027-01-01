import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NavSession, readNavSession, screenWithoutSelection, writeNavSession } from './navSession';

function tab() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
  return () => storage;
}

const session: NavSession = {
  screen: 'debtor-profile',
  history: ['dashboard', 'nasiya', 'debtor-profile'],
  storeId: '1',
  selection: { debtorId: '5', posShiftId: 7 },
};

describe('navSession', () => {
  it('restores the open record after a reload, separately for every tab', () => {
    const first = tab();
    const second = tab();
    writeNavSession(first, session);
    writeNavSession(second, { ...session, selection: { debtorId: '9' } });
    assert.deepEqual(readNavSession(first), session);
    assert.equal(readNavSession(second)?.selection.debtorId, '9');
  });

  it('forgets the record on logout and survives broken storage', () => {
    const storage = tab();
    writeNavSession(storage, session);
    writeNavSession(storage, { ...session, screen: 'login' });
    assert.equal(readNavSession(storage), null);
    storage().setItem('olibkel_seller_nav_v1', '{');
    assert.equal(readNavSession(storage), null);
    const blocked = () => {
      throw new Error('denied');
    };
    writeNavSession(blocked, session);
    assert.equal(readNavSession(blocked), null);
  });

  it('opens the list when nothing is selected', () => {
    assert.equal(screenWithoutSelection('debtor-profile'), 'nasiya');
    assert.equal(screenWithoutSelection('repay-debt'), 'nasiya');
    assert.equal(screenWithoutSelection('payroll'), 'payroll');
  });
});
