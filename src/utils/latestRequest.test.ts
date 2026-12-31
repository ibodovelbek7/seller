import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LatestRequest } from './latestRequest';

const later = <T>(ms: number, value: T, fail = false) =>
  new Promise<T>((resolve, reject) => setTimeout(() => (fail ? reject(value) : resolve(value)), ms));

test('a late December answer never replaces January', async () => {
  const requests = new LatestRequest();
  const shown: string[] = [];
  const done = { ok: (v: string) => shown.push(v), fail: () => shown.push('error') };
  let decemberSignal: AbortSignal | undefined;
  const december = requests.run((signal) => {
    decemberSignal = signal;
    return later(20, 'december');
  }, done);
  const january = requests.run(() => later(2, 'january'), done);
  assert.equal(decemberSignal?.aborted, true);
  await Promise.all([december, january]);
  assert.deepEqual(shown, ['january']);
});

test('a late error of an old request is not shown either', async () => {
  const requests = new LatestRequest();
  const shown: string[] = [];
  const done = { ok: (v: string) => shown.push(v), fail: (v: unknown) => shown.push(`error ${v}`) };
  await Promise.all([
    requests.run(() => later(15, 'old', true), done),
    requests.run(() => later(2, 'new'), done),
  ]);
  assert.deepEqual(shown, ['new']);
  await requests.run(() => later(1, 'last', true), done);
  assert.deepEqual(shown, ['new', 'error last']);
});

test('nothing is delivered after cancel', async () => {
  const requests = new LatestRequest();
  const shown: string[] = [];
  const running = requests.run(() => later(2, 'x'), { ok: (v) => shown.push(v), fail: () => shown.push('error') });
  requests.cancel();
  await running;
  assert.deepEqual(shown, []);
});
