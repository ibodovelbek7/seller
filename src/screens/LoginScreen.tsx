import React, { useEffect, useRef, useState } from 'react';
import { PRIVACY_URL, SUPPORT_PHONE, SUPPORT_PHONE_HREF, TERMS_URL } from '../utils/support';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { BRAND_LOGO_URL } from '../data/seedData';
import { ApiClientError, getReadableErrorMessage } from '../services/apiClient';
import { authApi } from '../services/authApi';
import { Language } from '../types';

type ForgotStep = 'phone' | 'verify' | 'reset';

export const LoginScreen: React.FC = () => {
  const { language, setLanguage, login, showToast } = useApp();
  const [loginMode, setLoginMode] = useState<'seller' | 'worker'>('seller');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Real 3-step forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState<ForgotStep>('phone');
  const [resetPhone, setResetPhone] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  // SMS qayta yuborilguncha qolgan soniyalar va u tegishli raqam
  const [smsWait, setSmsWait] = useState({ phone: '', seconds: 0 });
  const smsRequestRef = useRef(false);

  useEffect(() => {
    if (smsWait.seconds <= 0) return;
    const timer = window.setTimeout(
      () => setSmsWait((prev) => ({ ...prev, seconds: Math.max(0, prev.seconds - 1) })),
      1000
    );
    return () => window.clearTimeout(timer);
  }, [smsWait]);

  const smsWaitSeconds = smsWait.phone === resetPhone ? smsWait.seconds : 0;
  const smsWaitLabel =
    smsWaitSeconds >= 60
      ? `${Math.floor(smsWaitSeconds / 60)}:${String(smsWaitSeconds % 60).padStart(2, '0')}`
      : `${smsWaitSeconds} s`;

  const langLabels: Record<Language, string> = {
    uz: 'O‘zbekcha',
    ru: 'Русский',
    en: 'English',
  };

  const formatUzPhone = (raw: string) => {
    let digits = raw.replace(/\D/g, '');
    if (digits.startsWith('998')) digits = digits.slice(3);
    if (digits.length > 9) digits = digits.slice(0, 9);
    let formatted = '';
    if (digits.length > 0) formatted += digits.slice(0, 2);
    if (digits.length > 2) formatted += ' ' + digits.slice(2, 5);
    if (digits.length > 5) formatted += ' ' + digits.slice(5, 7);
    if (digits.length > 7) formatted += ' ' + digits.slice(7, 9);
    return formatted;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatUzPhone(e.target.value));
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!agreed) {
      setErrorMsg('Iltimos, foydalanish shartlariga rozilik bildiring');
      return;
    }
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 9 || !password.trim()) {
      setErrorMsg('Telefon raqami (9 ta raqam) va parolni to‘g‘ri kiriting');
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const res = await login(phone, password, loginMode);
      if (!res.ok) {
        setErrorMsg(res.error || 'Telefon raqami yoki parol noto‘g‘ri');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openForgotModal = () => {
    setForgotStep('phone');
    setResetPhone(phone);
    setResetCode('');
    setResetToken('');
    setNewPassword('');
    setConfirmNewPassword('');
    setForgotError('');
    setForgotOpen(true);
  };

  const handleForgotSendCode = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    // Tugma ketma-ket bosilsa ham bitta so‘rov ketadi
    if (smsRequestRef.current || smsWaitSeconds > 0) return;
    const digits = resetPhone.replace(/\D/g, '');
    if (digits.length < 9) {
      setForgotError('Telefon raqamini to‘liq kiriting (9 ta raqam)');
      return;
    }
    smsRequestRef.current = true;
    setForgotLoading(true);
    setForgotError('');
    try {
      const res = await authApi.forgotPassword(resetPhone);
      if (!res.success) {
        setForgotError(res.message || 'SMS kod yuborib bo‘lmadi');
        return;
      }
      setSmsWait({ phone: resetPhone, seconds: res.resend_after_seconds ?? 60 });
      setResetCode('');
      setForgotStep('verify');
      showToast('SMS tasdiqlash kodi yuborildi', 'sms');
    } catch (err) {
      const wait =
        err instanceof ApiClientError
          ? (err.details as { retryAfterSeconds?: number } | undefined)?.retryAfterSeconds
          : undefined;
      if (wait) setSmsWait({ phone: resetPhone, seconds: wait });
      setForgotError(getReadableErrorMessage(err, 'SMS kod yuborishda xatolik yuz berdi'));
    } finally {
      smsRequestRef.current = false;
      setForgotLoading(false);
    }
  };

  const handleForgotVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resetCode.trim().length < 4) {
      setForgotError('Tasdiqlash kodini kiriting');
      return;
    }
    setForgotLoading(true);
    setForgotError('');
    try {
      const res = await authApi.verifyForgotPassword({
        phone_number: resetPhone,
        code: resetCode.trim(),
      });
      const token = res.reset_token || res.token || '';
      if (!token) {
        setForgotError('Reset token olinmadi. Qayta urinib ko‘ring.');
        return;
      }
      setResetToken(token);
      setForgotStep('reset');
    } catch (err) {
      setForgotError(getReadableErrorMessage(err, 'Tasdiqlash kodi noto‘g‘ri yoki muddati o‘tgan'));
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.trim().length < 6) {
      setForgotError('Yangi parol kamida 6 ta belgidan iborat bo‘lishi kerak');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setForgotError('Parollar bir-biriga mos kelmadi');
      return;
    }
    setForgotLoading(true);
    setForgotError('');
    try {
      await authApi.resetForgotPassword({
        phone_number: resetPhone,
        reset_token: resetToken,
        new_password: newPassword,
      });
      setForgotOpen(false);
      setPhone(formatUzPhone(resetPhone));
      setPassword('');
      showToast('Parol muvaffaqiyatli yangilandi! Endi tizimga kiring.', 'verified_user');
    } catch (err) {
      setForgotError(getReadableErrorMessage(err, 'Parolni yangilab bo‘lmadi'));
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background dark:bg-slate-950 flex flex-col lg:grid lg:grid-cols-12">
      {/* Desktop Brand Showcase Column */}
      <div className="hidden lg:flex lg:col-span-6 bg-gradient-to-br from-primary via-primary-container to-secondary text-on-primary p-12 flex-col justify-between relative overflow-hidden">
        <svg
          className="absolute -right-24 -bottom-24 w-96 h-96 opacity-15 pointer-events-none"
          fill="none"
          viewBox="0 0 200 200"
        >
          <circle cx="100" cy="100" r="80" stroke="currentColor" strokeDasharray="16 12" strokeWidth="24" />
          <circle cx="100" cy="100" fill="currentColor" r="45" />
        </svg>
        <div className="flex items-center gap-3 relative z-10">
          <div className="w-12 h-12 rounded-xl bg-white p-1.5 shadow-md">
            <SafeImage
              src={BRAND_LOGO_URL}
              alt="OlibKel Seller Logo"
              className="w-full h-full object-contain rounded-lg"
              fallbackIcon="storefront"
            />
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight">OlibKel Seller</div>
            <div className="text-xs text-primary-fixed font-medium">Biznes Boshqaruv Platformasi</div>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-5">
          <h2 className="text-4xl font-bold leading-tight text-balance">
            Do‘konlaringiz, ombor va buyurtmalar — barchasi bir joyda
          </h2>
          <p className="text-on-primary/85 text-base leading-relaxed">
            Real vaqtda tushumlar tahlili, tezkor qoldiq nazorati, filial ish vaqtlari va buyurtmalarni bir zumda qabul qilish tizimi.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-xl bg-white/10 backdrop-blur-sm">
              <div className="text-2xl font-bold tabular-nums">POS</div>
              <div className="text-xs text-on-primary/80 mt-0.5">Kassa va smena</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white/10 backdrop-blur-sm">
              <div className="text-2xl font-bold tabular-nums">24/7</div>
              <div className="text-xs text-on-primary/80 mt-0.5">Jonli buyurtmalar</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white/10 backdrop-blur-sm">
              <div className="text-2xl font-bold tabular-nums">QR</div>
              <div className="text-xs text-on-primary/80 mt-0.5">Tezkor menyu</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-on-primary/75">
          OlibKel Merchant Ekotizimi · Qo‘llab-quvvatlash: {SUPPORT_PHONE}
        </div>
      </div>

      {/* Main Login Column */}
      <div className="flex-1 lg:col-span-6 flex flex-col justify-between px-4 py-4 sm:px-8 lg:px-16 max-w-md lg:max-w-xl w-full mx-auto">
        {/* Top Utility Bar: Language Selector */}
        <div className="flex items-center justify-end w-full pt-1 pb-2 relative">
          <button
            type="button"
            onClick={() => setLangMenuOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-full bg-surface-container-high dark:bg-slate-800 hover:bg-surface-variant text-on-surface-variant dark:text-slate-200 transition-colors shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">language</span>
            <span className="text-xs font-semibold">{langLabels[language]}</span>
            <span className="material-symbols-outlined text-[16px] text-outline">expand_more</span>
          </button>

          {langMenuOpen && (
            <div className="absolute right-0 top-11 w-40 rounded-xl bg-surface-container-lowest dark:bg-slate-900 shadow-xl border border-surface-container dark:border-slate-800 py-1 z-30">
              {(['uz', 'ru', 'en'] as Language[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    setLanguage(lang);
                    setLangMenuOpen(false);
                    showToast(`Til o‘zgartirildi: ${langLabels[lang]}`, 'language');
                  }}
                  className={`w-full text-left px-3.5 py-2 text-xs font-semibold flex items-center justify-between hover:bg-surface-container-low dark:hover:bg-slate-800 cursor-pointer ${
                    language === lang ? 'text-primary' : 'text-on-surface dark:text-slate-200'
                  }`}
                >
                  <span>{langLabels[lang]}</span>
                  {language === lang && (
                    <span className="material-symbols-outlined text-[16px]">check</span>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="my-auto py-4">
          {/* Brand Presentation Section */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="relative w-16 h-16 rounded-xl bg-surface-container-lowest dark:bg-slate-900 shadow-md flex items-center justify-center p-2 mb-3">
              <SafeImage
                src={BRAND_LOGO_URL}
                alt="OlibKel Seller Logo"
                className="w-full h-full object-contain rounded-lg"
                fallbackIcon="storefront"
              />
              <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-primary-fixed rounded-full border-2 border-surface-container-lowest" />
            </div>
            <div className="inline-flex items-center gap-1.5 mb-1">
              <h1 className="text-2xl font-bold text-on-surface dark:text-white tracking-tight">
                OlibKel Seller
              </h1>
              <span className="bg-secondary-container text-on-secondary-container text-[11px] px-1.5 py-0.5 rounded uppercase tracking-wider font-semibold">
                Biznes
              </span>
            </div>
            <p className="text-xs text-on-surface-variant dark:text-slate-400 max-w-[270px]">
              Tadbirkorlar va do‘kon xodimlari uchun boshqaruv tizimi
            </p>
          </div>

          {/* Main Login Surface Card */}
          <div className="w-full bg-surface-container-lowest dark:bg-slate-900 rounded-xl shadow-sm p-5 border border-surface-container/60 dark:border-slate-800 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1">
                <h2 className="text-lg font-bold text-on-surface dark:text-white">
                  Hisobga kirish
                </h2>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  Do‘konlaringizni boshqarish uchun OlibKel hisobingizga kiring
                </p>
              </div>
            </div>

            {/* Role Toggle (Seller vs Worker) */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('seller');
                  setErrorMsg('');
                }}
                className={`h-9 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  loginMode === 'seller'
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface'
                }`}
              >
                Do‘kon egasi (Seller)
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('worker');
                  setErrorMsg('');
                }}
                className={`h-9 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  loginMode === 'worker'
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface'
                }`}
              >
                Do‘kon xodimi (Worker)
              </button>
            </div>

            <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
              {/* Phone Input Field */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="phone-input"
                  className="text-xs font-semibold text-on-surface dark:text-slate-200 flex items-center justify-between"
                >
                  <span>Telefon raqami</span>
                  <span className="text-[11px] text-outline dark:text-slate-400 font-medium">
                    O‘zbekiston (+998)
                  </span>
                </label>
                <div className="relative flex items-center w-full h-12 rounded-lg bg-surface-container-low dark:bg-slate-800 transition-all focus-within:bg-surface-container-lowest dark:focus-within:bg-slate-800 focus-within:ring-2 focus-within:ring-primary/30">
                  <div className="flex items-center pl-3.5 pr-2.5 gap-2 select-none">
                    <svg
                      aria-label="Uzbekistan Flag"
                      className="w-5 h-3.5 rounded-sm object-cover shadow-xs shrink-0"
                      viewBox="0 0 640 480"
                    >
                      <path d="M0 320h640v160H0z" fill="#1eb53a" />
                      <path d="M0 0h640v160H0z" fill="#0099b5" />
                      <path d="M0 153.6h640v172.8H0z" fill="#ce1126" />
                      <path d="M0 163.2h640v153.6H0z" fill="#fff" />
                      <circle cx="70" cy="80" fill="#fff" r="30" />
                      <circle cx="80" cy="80" fill="#0099b5" r="30" />
                      <g fill="#fff">
                        <circle cx="122" cy="42" r="3.2" />
                        <circle cx="140" cy="42" r="3.2" />
                        <circle cx="158" cy="42" r="3.2" />
                        <circle cx="176" cy="42" r="3.2" />
                        <circle cx="194" cy="42" r="3.2" />
                        <circle cx="140" cy="62" r="3.2" />
                        <circle cx="158" cy="62" r="3.2" />
                        <circle cx="176" cy="62" r="3.2" />
                        <circle cx="194" cy="62" r="3.2" />
                        <circle cx="158" cy="82" r="3.2" />
                        <circle cx="176" cy="82" r="3.2" />
                        <circle cx="194" cy="82" r="3.2" />
                      </g>
                    </svg>
                    <span className="text-sm text-on-surface dark:text-white font-semibold tracking-wide">
                      +998
                    </span>
                    <div className="w-px h-5 bg-outline-variant/60 ml-1" />
                  </div>
                  <input
                    id="phone-input"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={12}
                    value={phone}
                    onChange={handlePhoneChange}
                    placeholder="90 123 45 67"
                    className="w-full h-full pr-3 bg-transparent text-on-surface dark:text-white text-base placeholder:text-outline focus:outline-none tracking-wider tabular-nums"
                  />
                </div>
              </div>

              {/* Password Input Field */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="password-input"
                  className="text-xs font-semibold text-on-surface dark:text-slate-200"
                >
                  Parol
                </label>
                <div className="relative flex items-center w-full h-12 rounded-lg bg-surface-container-low dark:bg-slate-800 transition-all focus-within:bg-surface-container-lowest dark:focus-within:bg-slate-800 focus-within:ring-2 focus-within:ring-primary/30">
                  <div className="pl-3.5 pr-1 flex items-center text-outline">
                    <span className="material-symbols-outlined text-[20px]">lock</span>
                  </div>
                  <input
                    id="password-input"
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="Parolingizni kiriting"
                    className="w-full h-full px-2 bg-transparent text-on-surface dark:text-white text-base placeholder:text-outline focus:outline-none"
                  />
                  <button
                    type="button"
                    aria-label="Parolni ko'rsatish yoki yashirish"
                    onClick={() => setShowPwd((v) => !v)}
                    className="p-2.5 mr-1 text-outline hover:text-on-surface dark:hover:text-white transition-colors flex items-center justify-center rounded-full cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[20px]">
                      {showPwd ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Forgot Password Row */}
              <div className="flex items-center justify-end -mt-1">
                <button
                  type="button"
                  onClick={openForgotModal}
                  className="text-xs text-primary font-semibold hover:underline cursor-pointer"
                >
                  Parolni unutdingizmi?
                </button>
              </div>

              {/* Terms Checkbox */}
              <div className="flex items-start gap-2.5 pt-1">
                <label className="relative flex items-center justify-center p-0.5 cursor-pointer mt-0.5">
                  <input
                    id="terms-checkbox"
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => {
                      setAgreed(e.target.checked);
                      setErrorMsg('');
                    }}
                    className="peer sr-only"
                  />
                  <div
                    className={`w-5 h-5 rounded transition-all flex items-center justify-center ${
                      agreed ? 'bg-primary' : 'bg-surface-container-high dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-white text-[16px] font-bold transition-opacity ${
                        agreed ? 'opacity-100' : 'opacity-0'
                      }`}
                    >
                      check
                    </span>
                  </div>
                </label>
                <label
                  htmlFor="terms-checkbox"
                  className="text-xs text-on-surface-variant dark:text-slate-400 select-none leading-relaxed cursor-pointer"
                >
                  <a
                    href={TERMS_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-on-surface dark:text-slate-200 font-medium hover:text-primary cursor-pointer"
                  >
                    Foydalanish shartlariga
                  </a>{' '}
                  va{' '}
                  <a
                    href={PRIVACY_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-on-surface dark:text-slate-200 font-medium hover:text-primary cursor-pointer"
                  >
                    Maxfiylik siyosatiga
                  </a>{' '}
                  roziman
                </label>
              </div>

              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-error-container text-on-error-container text-xs font-medium flex items-center gap-2">
                  <span className="material-symbols-outlined text-[16px]">error</span>
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Primary CTA */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 mt-1 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-60 active:scale-[0.98] transition-all text-on-primary text-sm font-semibold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
              >
                <span>{submitting ? 'Kirilmoqda...' : 'Kirish'}</span>
                <span className={`material-symbols-outlined text-[18px] ${submitting ? 'animate-spin' : ''}`}>
                  {submitting ? 'progress_activity' : 'arrow_forward'}
                </span>
              </button>
            </form>
          </div>

          {/* Bottom Informational & Support Notice */}
          <div className="mt-5 w-full bg-surface-container-low dark:bg-slate-900 rounded-xl p-4 flex flex-col gap-2.5 border border-surface-container dark:border-slate-800">
            <div className="flex items-start gap-2.5">
              <div className="w-7 h-7 rounded-full bg-secondary-container flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined material-symbols-filled text-secondary text-[16px]">
                  info
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold text-on-surface dark:text-white">
                  Yangi do‘kon ochish
                </p>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 leading-relaxed">
                  Sotuvchi hisobiga kiring va “Do‘konlar” bo‘limidan “Yangi do‘kon”ni tanlang. Ro‘yxatdan o‘tish uchun OlibKel ma’muriyatiga murojaat qiling.
                </p>
              </div>
            </div>
            <div className="w-full h-px bg-surface-container dark:bg-slate-800 mt-1" />
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                Qo‘llab-quvvatlash:
              </span>
              <a
                href={SUPPORT_PHONE_HREF}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                <span className="material-symbols-outlined text-[18px]">call</span>
                <span>{SUPPORT_PHONE}</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Real 3-Step Forgot Password Modal */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-2xl space-y-4 border border-surface-container dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Parolni tiklash
                </h3>
                <p className="text-[11px] text-outline dark:text-slate-400 mt-0.5">
                  Bosqich {forgotStep === 'phone' ? '1 / 3' : forgotStep === 'verify' ? '2 / 3' : '3 / 3'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Yopish"
                onClick={() => setForgotOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {forgotStep === 'phone' && (
              <form onSubmit={handleForgotSendCode} className="space-y-3">
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  SMS tasdiqlash kodini olish uchun ro‘yxatdan o‘tgan telefon raqamingizni kiriting.
                </p>
                <div className="flex items-center h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 focus-within:ring-2 focus-within:ring-primary">
                  <span className="text-sm font-semibold text-on-surface dark:text-white mr-2">+998</span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={resetPhone}
                    onChange={(e) => {
                      setResetPhone(formatUzPhone(e.target.value));
                      setForgotError('');
                    }}
                    placeholder="90 123 45 67"
                    className="w-full bg-transparent text-sm text-on-surface dark:text-white focus:outline-none tabular-nums"
                  />
                </div>
                {forgotError && (
                  <p className="text-xs text-error font-medium">{forgotError}</p>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setForgotOpen(false)}
                    className="flex-1 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-sm font-semibold cursor-pointer"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading || smsWaitSeconds > 0}
                    className="flex-1 h-11 rounded-xl bg-primary disabled:opacity-60 text-on-primary text-sm font-semibold cursor-pointer"
                  >
                    {forgotLoading
                      ? 'Yuborilmoqda...'
                      : smsWaitSeconds > 0
                      ? `Kutish: ${smsWaitLabel}`
                      : 'Kod yuborish'}
                  </button>
                </div>
              </form>
            )}

            {forgotStep === 'verify' && (
              <form onSubmit={handleForgotVerifyCode} className="space-y-3">
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  +998 {resetPhone} raqamiga yuborilgan SMS kodni kiriting.
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  value={resetCode}
                  onChange={(e) => {
                    setResetCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setForgotError('');
                  }}
                  placeholder="SMS kod (masalan: 123456)"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white tracking-widest font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={handleForgotSendCode}
                  disabled={forgotLoading || smsWaitSeconds > 0}
                  className="text-xs font-semibold text-primary disabled:text-outline tabular-nums cursor-pointer disabled:cursor-default"
                >
                  {smsWaitSeconds > 0
                    ? `Kodni qayta yuborish: ${smsWaitLabel}`
                    : 'Kodni qayta yuborish'}
                </button>
                {forgotError && (
                  <p className="text-xs text-error font-medium">{forgotError}</p>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep('phone');
                      setForgotError('');
                    }}
                    className="flex-1 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-sm font-semibold cursor-pointer"
                  >
                    Orqaga
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="flex-1 h-11 rounded-xl bg-primary disabled:opacity-60 text-on-primary text-sm font-semibold cursor-pointer"
                  >
                    {forgotLoading ? 'Tekshirilmoqda...' : 'Tasdiqlash'}
                  </button>
                </div>
              </form>
            )}

            {forgotStep === 'reset' && (
              <form onSubmit={handleForgotResetPassword} className="space-y-3">
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  Hisobingiz uchun yangi parol o‘rnating (kamida 6 ta belgi).
                </p>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setForgotError('');
                  }}
                  placeholder="Yangi parol"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <input
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => {
                    setConfirmNewPassword(e.target.value);
                    setForgotError('');
                  }}
                  placeholder="Yangi parolni tasdiqlang"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {forgotError && (
                  <p className="text-xs text-error font-medium">{forgotError}</p>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setForgotOpen(false)}
                    className="flex-1 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-sm font-semibold cursor-pointer"
                  >
                    Bekor qilish
                  </button>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="flex-1 h-11 rounded-xl bg-primary disabled:opacity-60 text-on-primary text-sm font-semibold cursor-pointer"
                  >
                    {forgotLoading ? 'Saqlanmoqda...' : 'Parolni saqlash'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
