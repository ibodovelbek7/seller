import {
  AppDownloadResult,
  downloadAppRelease,
  SELLER_WINDOWS_DOWNLOAD_ENDPOINT,
} from '../utils/appDownload';
import { apiConfig, apiDirect, buildUrl } from './apiClient';

export interface LoginUserInfo {
  id: number;
  full_name?: string | null;
  phone_number?: string | null;
  email?: string | null;
  role?: string | null;
  avatar_url?: string | null;
  is_active?: boolean;
  assigned_stores?: Array<{
    id?: number;
    store_id?: number;
    name?: string;
    role_id?: number | null;
    permissions?: string[];
  }>;
  [key: string]: unknown;
}

export interface TokenResponseDto {
  access_token: string;
  refresh_token: string;
  token_type?: string;
  role: string;
  user_id: number;
  preferred_language: string;
  expires_in: number;
  refresh_expires_in: number;
  user: LoginUserInfo;
}

export interface InboundVerifyRequestResponse {
  session_id: string;
  target_phone?: string;
  verify_text?: string;
  expires_in?: number;
  [key: string]: unknown;
}

export interface InboundVerifyStatusResponse {
  verified: boolean;
  status?: string;
  reset_token?: string | null;
  [key: string]: unknown;
}

export function normalizePhoneE164(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('998') && digits.length >= 12) {
    return `+${digits.slice(0, 12)}`;
  }
  if (digits.length === 9) {
    return `+998${digits}`;
  }
  return raw.startsWith('+') ? raw : `+${digits}`;
}

export const authApi = {
  async sellerLogin(params: {
    phone_number: string;
    password: string;
    preferred_language?: string | null;
  }): Promise<TokenResponseDto> {
    const res = await apiDirect<TokenResponseDto>('/api/v1/auth/seller/login', {
      method: 'POST',
      skipAuth: true,
      body: {
        phone_number: normalizePhoneE164(params.phone_number),
        password: params.password,
        preferred_language: params.preferred_language ?? apiConfig.getLanguage(),
      },
    });
    apiConfig.setSession({
      accessToken: res.access_token,
      refreshToken: res.refresh_token,
      role: res.role,
      userId: res.user_id,
      preferredLanguage: res.preferred_language,
    });
    return res;
  },

  async workerLogin(params: {
    phone_number: string;
    password: string;
    preferred_language?: string | null;
  }): Promise<TokenResponseDto> {
    const res = await apiDirect<TokenResponseDto>('/api/v1/worker/login', {
      method: 'POST',
      skipAuth: true,
      body: {
        phone_number: normalizePhoneE164(params.phone_number),
        password: params.password,
        preferred_language: params.preferred_language ?? apiConfig.getLanguage(),
      },
    });
    apiConfig.setSession({
      accessToken: res.access_token,
      refreshToken: res.refresh_token,
      role: res.role || 'worker',
      userId: res.user_id,
      preferredLanguage: res.preferred_language,
    });
    return res;
  },

  async requestOtp(params: { phone_number: string }): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>('/api/v1/auth/seller/request-otp', {
      method: 'POST',
      skipAuth: true,
      body: {
        phone_number: normalizePhoneE164(params.phone_number),
      },
    });
  },

  async verifyOtp(params: {
    phone_number: string;
    code: string;
  }): Promise<TokenResponseDto> {
    const res = await apiDirect<TokenResponseDto>('/api/v1/auth/seller/verify-otp', {
      method: 'POST',
      skipAuth: true,
      body: {
        phone_number: normalizePhoneE164(params.phone_number),
        code: params.code.trim(),
      },
    });
    if (res?.access_token) {
      apiConfig.setSession({
        accessToken: res.access_token,
        refreshToken: res.refresh_token,
        role: res.role,
        userId: res.user_id,
        preferredLanguage: res.preferred_language,
      });
    }
    return res;
  },

  async getMe(): Promise<LoginUserInfo> {
    return apiDirect<LoginUserInfo>('/api/v1/auth/me');
  },

  async requestPasswordResetVerify(phone_number: string): Promise<InboundVerifyRequestResponse> {
    return apiDirect<InboundVerifyRequestResponse>('/api/v1/auth/inbound-verify/request', {
      method: 'POST',
      skipAuth: true,
      body: {
        phone_number: normalizePhoneE164(phone_number),
        purpose: 'password_reset',
      },
    });
  },

  async checkInboundVerifyStatus(params: {
    phone_number: string;
    session_id: string;
  }): Promise<InboundVerifyStatusResponse> {
    return apiDirect<InboundVerifyStatusResponse>('/api/v1/auth/inbound-verify/status', {
      method: 'GET',
      skipAuth: true,
      query: {
        phone_number: normalizePhoneE164(params.phone_number),
        session_id: params.session_id,
      },
    });
  },

  async resetPassword(params: {
    phone_number: string;
    reset_token: string;
    new_password: string;
  }): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>('/api/v1/auth/reset-password', {
      method: 'POST',
      skipAuth: true,
      body: {
        phone_number: normalizePhoneE164(params.phone_number),
        reset_token: params.reset_token,
        new_password: params.new_password,
      },
    });
  },

  async changePassword(params: {
    current_password: string;
    new_password: string;
    confirm_password: string;
  }): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>('/api/v1/seller/change-password', {
      method: 'POST',
      body: params,
    });
  },

  async logout(): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>('/api/v1/auth/logout', {
      method: 'POST',
    });
  },

  async getMqttToken(clientApp: 'SELLER' | 'STORE_STAFF' = 'SELLER'): Promise<{
    token?: string;
    username?: string;
    password?: string;
    client_id?: string;
    expires_in?: number;
    [key: string]: unknown;
  }> {
    return apiDirect('/api/v1/auth/mqtt-token', {
      method: 'GET',
      headers: { 'X-Client-App': clientApp },
    });
  },

  async forgotPassword(phone_number: string): Promise<{
    success: boolean;
    message?: string;
    resend_after_seconds?: number | null;
  }> {
    return apiDirect('/api/v1/customer/forgot-password', {
      method: 'POST',
      skipAuth: true,
      body: { phone_number: normalizePhoneE164(phone_number) },
    });
  },

  async verifyForgotPassword(params: {
    phone_number: string;
    code: string;
  }): Promise<{ reset_token?: string; token?: string; [key: string]: unknown }> {
    return apiDirect('/api/v1/customer/forgot-password/verify', {
      method: 'POST',
      skipAuth: true,
      body: {
        phone: normalizePhoneE164(params.phone_number),
        phone_number: normalizePhoneE164(params.phone_number),
        code: params.code.trim(),
      },
    });
  },

  async resetForgotPassword(params: {
    phone_number: string;
    reset_token: string;
    new_password: string;
  }): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>('/api/v1/customer/forgot-password/reset', {
      method: 'POST',
      skipAuth: true,
      body: {
        phone: normalizePhoneE164(params.phone_number),
        phone_number: normalizePhoneE164(params.phone_number),
        reset_token: params.reset_token,
        new_password: params.new_password,
      },
    });
  },

  async downloadSellerWindowsApp(): Promise<AppDownloadResult> {
    return downloadAppRelease(buildUrl(SELLER_WINDOWS_DOWNLOAD_ENDPOINT), {
      language: apiConfig.getLanguage(),
    });
  },
};
