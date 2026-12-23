import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { apiConfig } from '../services/apiClient';
import { phoneVerificationApi, type PhoneVerificationDto } from '../services/phoneVerificationApi';
import { isAlreadyVerified, phoneVerificationMessage, recentCodeWaitSeconds } from '../utils/phoneVerification';

// "Keyinroq" lasts until the page is opened again, for the account that chose it.
let postponedFor: string | number | null = null;

/**
 * Asks the signed-in seller or worker to confirm their number on the dashboard.
 * It stays hidden when the status is unknown, so a failed request never blocks work.
 */
export const PhoneVerifyModal: React.FC = () => {
  const { showToast } = useApp();
  const userId = apiConfig.getUserId() || 'me';
  const [info, setInfo] = useState<PhoneVerificationDto | null>(null);
  const [delivery, setDelivery] = useState<PhoneVerificationDto['delivery']>('sms');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (!apiConfig.getAccessToken() || postponedFor === userId) return;
    let active = true;
    phoneVerificationApi
      .getStatus()
      .then((status) => {
        if (!active) return;
        setInfo(status);
        setDelivery(status.delivery);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  if (!info || info.prompt === 'off') return null;
  const required = info.prompt === 'required';

  const later = () => {
    if (required) return;
    postponedFor = userId;
    setInfo(null);
  };

  const send = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    setCode('');
    try {
      const result = await phoneVerificationApi.sendCode();
      setDelivery(result.delivery);
      setSent(true);
      setWait(result.resend_after_seconds);
    } catch (e) {
      const recent = recentCodeWaitSeconds(e);
      if (isAlreadyVerified(e)) setInfo(null);
      else if (recent) {
        setSent(true);
        setWait(recent);
      } else setError(phoneVerificationMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value: string) => {
    if (busy || value.length !== 6) return;
    setBusy(true);
    setError('');
    try {
      await phoneVerificationApi.verify(value);
      setInfo(null);
      showToast('Raqamingiz tasdiqlandi', 'verified');
    } catch (e) {
      setError(phoneVerificationMessage(e));
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const channel = delivery === 'telegram' ? 'Telegram' : 'SMS';
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="phone-verify-title"
        onKeyDown={(e) => e.key === 'Escape' && later()}
        onSubmit={(e) => {
          e.preventDefault();
          void (sent ? verify(code) : send());
        }}
        className="w-full max-w-sm rounded-2xl p-5 space-y-4 shadow-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800"
      >
        <div>
          <h3 id="phone-verify-title" className="text-base font-bold text-on-surface dark:text-white">
            Iltimos, raqamingizni tasdiqlang
          </h3>
          <p className="mt-1 text-sm text-on-surface-variant dark:text-slate-400">
            <b className="text-on-surface dark:text-white">{info.phone_number}</b>{' '}
            {sent
              ? `raqamiga ${channel} orqali kelgan 6 xonali kodni kiriting.`
              : `raqamiga ${channel} orqali 6 xonali kod yuboramiz.`}
          </p>
        </div>
        {sent && (
          <input
            autoFocus
            aria-label="6 xonali kod"
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="000000"
            value={code}
            onChange={(e) => {
              const next = e.target.value.replace(/\D/g, '').slice(0, 6);
              setCode(next);
              if (next) setError('');
              if (next.length === 6 && next !== code) void verify(next);
            }}
            className={`w-full h-12 rounded-xl border bg-surface-container-low dark:bg-slate-800 text-center text-xl font-bold tracking-[0.4em] text-on-surface dark:text-white outline-none focus:border-primary ${
              error ? 'border-error' : 'border-surface-container-high dark:border-slate-700'
            }`}
          />
        )}
        {error && (
          <p role="alert" className="text-sm font-semibold text-error">
            {error}
          </p>
        )}
        {sent && (
          <p className="text-sm text-on-surface-variant dark:text-slate-400">
            {wait > 0 ? (
              `Kodni ${wait} soniyadan keyin qayta yuborish mumkin`
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void send()}
                className="font-bold text-primary cursor-pointer disabled:opacity-60"
              >
                Kodni qayta yuborish
              </button>
            )}
          </p>
        )}
        <div className="flex gap-2">
          {!required && (
            <button
              type="button"
              onClick={later}
              className="flex-1 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-sm font-semibold text-on-surface dark:text-white cursor-pointer"
            >
              Keyinroq
            </button>
          )}
          <button
            type="submit"
            autoFocus={!sent}
            disabled={busy || (sent && code.length !== 6)}
            className="flex-1 h-11 rounded-xl bg-primary text-on-primary text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {busy ? 'Kuting...' : sent ? 'Tasdiqlash' : 'Kod yuborish'}
          </button>
        </div>
      </form>
    </div>
  );
};
