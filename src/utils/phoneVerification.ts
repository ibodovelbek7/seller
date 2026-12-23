import type { ApiClientError } from '../services/apiClient';

const RESEND_COOLDOWN_SECONDS = 60;

const asApiError = (error: unknown): ApiClientError | null =>
  error instanceof Error && error.name === 'ApiClientError' ? (error as ApiClientError) : null;

/** The code was sent moments ago (for example before a page reload) and is still valid. */
export function recentCodeWaitSeconds(error: unknown): number | null {
  const apiError = asApiError(error);
  if (apiError?.code !== 'SMS_LIMIT') return null;
  const wait = (apiError.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds;
  return wait && wait <= RESEND_COOLDOWN_SECONDS ? wait : null;
}

export function isAlreadyVerified(error: unknown): boolean {
  return asApiError(error)?.message === 'phone_already_verified';
}

const MESSAGES: Record<string, string> = {
  invalid_code: 'Kod noto‘g‘ri. Tekshirib, qayta kiriting.',
  too_many_attempts: 'Urinishlar tugadi. Kodni qayta yuboring.',
  code_expired_or_not_found: 'Kod muddati o‘tdi. Kodni qayta yuboring.',
  sms_send_failed: 'Kodni yuborib bo‘lmadi. Birozdan keyin urinib ko‘ring.',
};

export function phoneVerificationMessage(error: unknown): string {
  const apiError = asApiError(error);
  if (apiError) {
    // The server explains the SMS limit and the network layer explains a lost connection.
    if (apiError.code === 'SMS_LIMIT' || apiError.status === 0) return apiError.message;
    if (MESSAGES[apiError.message]) return MESSAGES[apiError.message];
  }
  return 'Xatolik yuz berdi. Qayta urinib ko‘ring.';
}
