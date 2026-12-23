import assert from 'node:assert/strict';
import test from 'node:test';
import { isAlreadyVerified, phoneVerificationMessage, recentCodeWaitSeconds } from './phoneVerification';

const apiError = (status: number, code: string, message: string, details?: unknown) =>
  Object.assign(new Error(message), { name: 'ApiClientError', status, code, details });
const limit = (retryAfterSeconds: number) => apiError(429, 'SMS_LIMIT', 'Kuting', { retryAfterSeconds });

test('a short wait means the last code still works, a long one is a real limit', () => {
  assert.equal(recentCodeWaitSeconds(limit(42)), 42);
  assert.equal(recentCodeWaitSeconds(limit(900)), null);
  assert.equal(recentCodeWaitSeconds(new Error('x')), null);
  assert.equal(phoneVerificationMessage(limit(900)), 'Kuting');
});

test('server codes are never shown as they are', () => {
  assert.match(phoneVerificationMessage(apiError(400, 'HTTP_400', 'invalid_code')), /noto‘g‘ri/);
  assert.match(phoneVerificationMessage(apiError(500, 'x', 'internal_server_error')), /Xatolik/);
});

test('a number verified elsewhere closes the prompt', () => {
  assert.equal(isAlreadyVerified(apiError(409, 'phone_already_verified', 'phone_already_verified')), true);
});
