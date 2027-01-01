import assert from 'node:assert/strict';
import test from 'node:test';
import { cancelReasonPayload, REJECT_PRESETS } from './cancelReason';

test('tayyor sabab o‘z kodi bilan, erkin matn "boshqa" sifatida ketadi', () => {
  assert.deepEqual(cancelReasonPayload(REJECT_PRESETS[0]), {
    reason_code: 'product_unavailable',
    reason_note: 'Mahsulot tugagan',
  });
  assert.deepEqual(cancelReasonPayload('  Svet o‘chdi '), { reason_code: 'other', reason_note: 'Svet o‘chdi' });
});

test('"boshqa" sababi izohsiz ketmaydi, uzun izoh qisqaradi', () => {
  assert.equal(cancelReasonPayload('  ').reason_note, 'Do‘kon tomonidan rad etildi');
  assert.equal(cancelReasonPayload('a'.repeat(900)).reason_note.length, 500);
});
