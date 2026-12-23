import { apiDirect } from './apiClient';

const BASE = '/api/v1/auth/phone-verification';

export interface PhoneVerificationDto {
  phone_number: string | null;
  is_number_verify: boolean;
  /** off: oyna kerak emas, optional: keyinga qoldirsa bo'ladi, required: majburiy. */
  prompt: 'off' | 'optional' | 'required';
  delivery: 'sms' | 'telegram';
}

export const phoneVerificationApi = {
  getStatus: () => apiDirect<PhoneVerificationDto>(BASE),
  sendCode: () =>
    apiDirect<{ delivery: PhoneVerificationDto['delivery']; resend_after_seconds: number }>(`${BASE}/send`, {
      method: 'POST',
    }),
  verify: (code: string) => apiDirect<PhoneVerificationDto>(`${BASE}/verify`, { method: 'POST', body: { code } }),
};
