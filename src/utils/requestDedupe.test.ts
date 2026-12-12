import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGetDedupeKey,
  computeNextSseBackoff,
  InFlightDeduplicator,
} from './requestDedupe';

test('InFlightDeduplicator coalesces concurrent identical GET calls into one execution', async () => {
  const deduper = new InFlightDeduplicator();
  let calls = 0;

  let resolveFetch!: (val: string) => void;
  const factory = () => {
    calls += 1;
    return new Promise<string>((resolve) => {
      resolveFetch = resolve;
    });
  };

  const p1 = deduper.run('key-1', factory);
  const p2 = deduper.run('key-1', factory);
  const p3 = deduper.run('key-1', factory);

  assert.equal(calls, 1);
  assert.equal(deduper.size(), 1);
  assert.strictEqual(p1, p2);
  assert.strictEqual(p2, p3);

  resolveFetch('ok-data');
  const results = await Promise.all([p1, p2, p3]);
  assert.deepEqual(results, ['ok-data', 'ok-data', 'ok-data']);
  assert.equal(deduper.size(), 0);
});

test('InFlightDeduplicator allows fresh fetch after previous call settles', async () => {
  const deduper = new InFlightDeduplicator();
  let calls = 0;

  const first = await deduper.run('key-refresh', async () => {
    calls += 1;
    return `v${calls}`;
  });
  const second = await deduper.run('key-refresh', async () => {
    calls += 1;
    return `v${calls}`;
  });

  assert.equal(calls, 2);
  assert.equal(first, 'v1');
  assert.equal(second, 'v2');
  assert.equal(deduper.size(), 0);
});

test('InFlightDeduplicator clears key after rejection so retries work', async () => {
  const deduper = new InFlightDeduplicator();
  let calls = 0;

  await assert.rejects(
    deduper.run('key-fail', async () => {
      calls += 1;
      throw new Error('temporary network error');
    }),
    /temporary network error/
  );
  assert.equal(deduper.size(), 0);

  const recovered = await deduper.run('key-fail', async () => {
    calls += 1;
    return 'recovered';
  });
  assert.equal(calls, 2);
  assert.equal(recovered, 'recovered');
});

test('buildGetDedupeKey only returns keys for GET without custom abort signal', () => {
  assert.equal(
    buildGetDedupeKey({
      method: 'POST',
      url: '/api/v1/stores/1/staff',
      authScope: 'tok1',
      language: 'uz',
      mode: 'envelope',
    }),
    null
  );
  assert.equal(
    buildGetDedupeKey({
      method: 'PATCH',
      url: '/api/v1/stores/1/staff/7',
      authScope: 'tok1',
      language: 'uz',
      mode: 'envelope',
    }),
    null
  );
  assert.equal(
    buildGetDedupeKey({
      method: 'GET',
      url: '/api/v1/stores/1/staff',
      authScope: 'tok1',
      language: 'uz',
      hasCustomSignal: true,
      mode: 'envelope',
    }),
    null
  );

  const k1 = buildGetDedupeKey({
    url: '/api/v1/stores/1/staff?page=1',
    authScope: 'tok1',
    language: 'uz',
    mode: 'envelope',
  });
  const k2 = buildGetDedupeKey({
    method: 'get',
    url: '/api/v1/stores/1/staff?page=1',
    authScope: 'tok1',
    language: 'uz',
    mode: 'envelope',
  });
  const k3 = buildGetDedupeKey({
    method: 'GET',
    url: '/api/v1/stores/1/staff?page=1',
    authScope: 'tok2',
    language: 'uz',
    mode: 'envelope',
  });

  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
});

test('computeNextSseBackoff stops on terminal statuses and backs off on immediate disconnects', () => {
  assert.deepEqual(
    computeNextSseBackoff({ currentDelayMs: 3000, connectionDurationMs: 100, errorStatus: 403 }),
    { shouldRetry: false, nextDelayMs: 0 }
  );
  assert.deepEqual(
    computeNextSseBackoff({ currentDelayMs: 3000, connectionDurationMs: 100, errorStatus: 404 }),
    { shouldRetry: false, nextDelayMs: 0 }
  );
  assert.deepEqual(
    computeNextSseBackoff({ currentDelayMs: 3000, connectionDurationMs: 100, errorStatus: 401 }),
    { shouldRetry: false, nextDelayMs: 0 }
  );

  // Immediate clean EOF (< 15s) must back off exponentially instead of hammering every 2s
  const step1 = computeNextSseBackoff({ currentDelayMs: 3000, connectionDurationMs: 250 });
  assert.equal(step1.shouldRetry, true);
  assert.equal(step1.nextDelayMs, 8000);

  const step2 = computeNextSseBackoff({ currentDelayMs: step1.nextDelayMs, connectionDurationMs: 250 });
  assert.equal(step2.nextDelayMs, 16000);

  const stepCap = computeNextSseBackoff({ currentDelayMs: 45000, connectionDurationMs: 250 });
  assert.equal(stepCap.nextDelayMs, 60000);

  // Long-lived healthy stream (>= 15s) resets cleanly to 3s
  assert.deepEqual(
    computeNextSseBackoff({ currentDelayMs: 32000, connectionDurationMs: 20_000 }),
    { shouldRetry: true, nextDelayMs: 3000 }
  );
});
