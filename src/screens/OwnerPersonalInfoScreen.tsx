import React, { useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';

export const OwnerPersonalInfoScreen: React.FC = () => {
  const { ownerProfile, updateOwnerProfile, addOwnerDocument, showToast } = useApp();

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({ ...ownerProfile });
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocSubtitle, setNewDocSubtitle] = useState('OneID / DSQ orqali tekshiriladi');

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    showToast(`${label} nusxalandi`, 'content_copy');
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, avatarUrl: reader.result as string }));
        updateOwnerProfile({ avatarUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    updateOwnerProfile({
      fullName: form.fullName.trim() || ownerProfile.fullName,
      shortName: form.shortName.trim() || ownerProfile.shortName,
      roleTitle: form.roleTitle.trim() || ownerProfile.roleTitle,
      primaryPhone: form.primaryPhone.trim() || ownerProfile.primaryPhone,
      secondaryPhone: form.secondaryPhone.trim() || ownerProfile.secondaryPhone,
      email: form.email.trim() || ownerProfile.email,
      legalEntityName: form.legalEntityName.trim() || ownerProfile.legalEntityName,
      brandName: form.brandName.trim() || ownerProfile.brandName,
      inn: form.inn.trim() || ownerProfile.inn,
      certificateNumber: form.certificateNumber.trim() || ownerProfile.certificateNumber,
      legalAddress: form.legalAddress.trim() || ownerProfile.legalAddress,
      bankName: form.bankName.trim() || ownerProfile.bankName,
      bankAccount: form.bankAccount.trim() || ownerProfile.bankAccount,
      bankMfo: form.bankMfo.trim() || ownerProfile.bankMfo,
    });
    setIsEditing(false);
  };

  const handleDownloadLegalPdf = () => {
    const report = [
      'OLIBKEL SELLER — YURIDIK VA SHAXSIY HISOBOT',
      '===========================================',
      `F.I.SH: ${ownerProfile.fullName}`,
      `Lavozim: ${ownerProfile.roleTitle}`,
      `Telefon: ${ownerProfile.primaryPhone} / ${ownerProfile.secondaryPhone}`,
      `JSHSHIR: ${ownerProfile.pinfl}`,
      `Pasport: ${ownerProfile.passportNumber}`,
      `E-mail: ${ownerProfile.email}`,
      '',
      'YURIDIK MA’LUMOTLAR:',
      `Tashkilot: ${ownerProfile.legalEntityName}`,
      `${ownerProfile.brandName}`,
      `STIR (INN): ${ownerProfile.inn}`,
      `Guvohnoma: ${ownerProfile.certificateNumber}`,
      `Manzil: ${ownerProfile.legalAddress}`,
      '',
      'HISOB-KITOB REKVIZITLARI:',
      `Bank: ${ownerProfile.bankName}`,
      `H/R: ${ownerProfile.bankAccount}`,
      `MFO: ${ownerProfile.bankMfo}`,
      `Shartnoma: ${ownerProfile.contractNumber} (${ownerProfile.contractExpiry})`,
    ].join('\n');

    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `olibkel-yuridik-malumot-${ownerProfile.inn.replace(/\s+/g, '')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Yuridik hisobot fayli yuklab olindi', 'download');
  };

  const handleUploadDocument = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocTitle.trim()) return;
    addOwnerDocument({
      title: newDocTitle.trim(),
      subtitle: newDocSubtitle.trim() || 'Yuklangan hujjat',
      icon: 'description',
      verified: true,
      uploadedAt: 'Hozirgina',
    });
    setNewDocTitle('');
    setUploadModalOpen(false);
  };

  return (
    <AppShell
      mode="stack"
      title="Shaxsiy Ma‘lumotlar"
      rightAction={
        isEditing ? (
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[40px] px-3.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-all active:scale-95 flex items-center gap-1 shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">check</span>
            <span>Saqlash</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setForm({ ...ownerProfile });
              setIsEditing(true);
            }}
            className="min-h-[40px] px-3.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold hover:bg-surface-container transition-all flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px]">edit</span>
            <span>Tahrirlash</span>
          </button>
        )
      }
    >
      <div className="flex flex-col gap-4 pb-8 max-w-3xl mx-auto">
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/*"
          onChange={handleAvatarChange}
          className="hidden"
        />

        {/* 1. Header Card (Owner Identity & Verified Status) */}
        <div className="relative overflow-hidden rounded-2xl bg-surface-container-lowest dark:bg-slate-900 p-4 sm:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="absolute -right-12 -top-12 h-36 w-36 rounded-full bg-secondary-container/40 blur-2xl pointer-events-none" />
          <div className="relative flex items-center gap-4">
            <div className="relative shrink-0">
              <div className="h-20 w-20 overflow-hidden rounded-full ring-2 ring-primary/20 bg-surface-container-high dark:bg-slate-800">
                <SafeImage
                  src={isEditing ? form.avatarUrl : ownerProfile.avatarUrl}
                  alt={ownerProfile.shortName}
                  className="h-full w-full object-cover"
                  fallbackIcon="person"
                />
              </div>
              <button
                type="button"
                aria-label="Rasmni o'zgartirish"
                onClick={() => avatarInputRef.current?.click()}
                className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-on-primary shadow-md active:scale-90 transition-transform cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]">photo_camera</span>
              </button>
            </div>

            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-lg font-bold text-on-surface dark:text-white truncate">
                  {ownerProfile.shortName}
                </span>
                <span className="material-symbols-outlined material-symbols-filled text-primary text-[20px]">
                  verified
                </span>
              </div>
              <span className="text-xs text-on-surface-variant dark:text-slate-400 truncate">
                {ownerProfile.roleTitle}
              </span>
              <div className="mt-1.5 flex items-center gap-1 text-on-surface-variant dark:text-slate-400 text-[11px] font-medium">
                <span className="material-symbols-outlined text-[14px]">calendar_today</span>
                <span>{ownerProfile.partnerSince}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-secondary-container/30 dark:bg-emerald-950/40 px-3.5 py-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="material-symbols-outlined material-symbols-filled text-primary text-[18px] shrink-0">
                verified_user
              </span>
              <span className="text-xs font-semibold text-on-secondary-container dark:text-emerald-300 truncate">
                Tasdiqlangan Merchant (Verified Business)
              </span>
            </div>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-surface-container-lowest dark:bg-slate-800 text-primary dark:text-emerald-400 font-bold shadow-xs shrink-0">
              OneID
            </span>
          </div>
        </div>

        {/* 2. Shaxsiy Ma'lumotlar Card */}
        <section className="flex flex-col rounded-2xl bg-surface-container-lowest dark:bg-slate-900 p-4 sm:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-surface-container-high/60 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-low dark:bg-slate-800 text-primary">
                <span className="material-symbols-outlined text-[18px]">badge</span>
              </div>
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                Shaxsiy Ma&apos;lumotlar
              </h2>
            </div>
            <span className="flex items-center gap-1 rounded-full bg-secondary-container/40 dark:bg-emerald-950/50 px-2.5 py-0.5 text-on-secondary-container dark:text-emerald-300 text-[11px] font-semibold">
              <span className="material-symbols-outlined material-symbols-filled text-[13px]">lock</span>
              <span>Himoyalangan</span>
            </span>
          </div>

          <div className="flex flex-col gap-3 divide-y divide-surface-container-high/40 dark:divide-slate-800">
            <div className="flex flex-col pt-1 first:pt-0">
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                To&apos;liq F.I.SH
              </span>
              {isEditing ? (
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm((p) => ({ ...p, fullName: e.target.value }))}
                  className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                />
              ) : (
                <span className="text-sm text-on-surface dark:text-white font-semibold mt-0.5">
                  {ownerProfile.fullName}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 gap-2">
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  Asosiy telefon raqami (Login)
                </span>
                {isEditing ? (
                  <input
                    type="tel"
                    value={form.primaryPhone}
                    onChange={(e) => setForm((p) => ({ ...p, primaryPhone: e.target.value }))}
                    className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                ) : (
                  <span className="text-sm text-on-surface dark:text-white font-medium mt-0.5">
                    {ownerProfile.primaryPhone}
                  </span>
                )}
              </div>
              {!isEditing && (
                <button
                  type="button"
                  aria-label="Nusxa olish"
                  onClick={() => handleCopy(ownerProfile.primaryPhone.replace(/\s+/g, ''), 'Telefon raqam')}
                  className="p-2 rounded-lg text-outline hover:bg-surface-container-low dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">content_copy</span>
                </button>
              )}
            </div>

            <div className="flex flex-col pt-3">
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                Qo&apos;shimcha aloqa telefoni
              </span>
              {isEditing ? (
                <input
                  type="tel"
                  value={form.secondaryPhone}
                  onChange={(e) => setForm((p) => ({ ...p, secondaryPhone: e.target.value }))}
                  className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              ) : (
                <span className="text-sm text-on-surface dark:text-white mt-0.5">
                  {ownerProfile.secondaryPhone}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  JSHSHIR (PINFL)
                </span>
                <span className="text-sm font-mono text-on-surface dark:text-white font-semibold tracking-wide mt-0.5">
                  {ownerProfile.pinfl}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  Pasport seriya / raqam
                </span>
                <span className="text-sm font-mono text-on-surface dark:text-white font-semibold mt-0.5">
                  {ownerProfile.passportNumber}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  Tug&apos;ilgan sana
                </span>
                <span className="text-sm text-on-surface dark:text-white mt-0.5">
                  {ownerProfile.birthDate}
                </span>
              </div>
              <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                {ownerProfile.ageLabel}
              </span>
            </div>

            <div className="flex items-center justify-between pt-3 gap-2">
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  Shaxsiy E-mail
                </span>
                {isEditing ? (
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                    className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                ) : (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-sm text-on-surface dark:text-white truncate">
                      {ownerProfile.email}
                    </span>
                    <span className="material-symbols-outlined material-symbols-filled text-primary text-[16px]">
                      check_circle
                    </span>
                  </div>
                )}
              </div>
              <span className="rounded bg-secondary-container/50 px-2 py-0.5 text-on-secondary-container text-[11px] font-semibold shrink-0">
                Faol
              </span>
            </div>
          </div>
        </section>

        {/* 3. Yuridik va Biznes Ma'lumotlari */}
        <section className="flex flex-col rounded-2xl bg-surface-container-lowest dark:bg-slate-900 p-4 sm:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-surface-container-high/60 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-low dark:bg-slate-800 text-primary">
                <span className="material-symbols-outlined text-[18px]">domain</span>
              </div>
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                Yuridik va Biznes Ma&apos;lumotlari
              </h2>
            </div>
            <span className="text-[11px] text-primary dark:text-emerald-400 font-semibold">
              Yuridik shaxs
            </span>
          </div>

          <div className="flex flex-col gap-3 divide-y divide-surface-container-high/40 dark:divide-slate-800">
            <div className="flex flex-col pt-1 first:pt-0">
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                Yuridik tashkilot nomi
              </span>
              {isEditing ? (
                <input
                  type="text"
                  value={form.legalEntityName}
                  onChange={(e) => setForm((p) => ({ ...p, legalEntityName: e.target.value }))}
                  className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                />
              ) : (
                <>
                  <span className="text-sm text-on-surface dark:text-white font-semibold mt-0.5">
                    {ownerProfile.legalEntityName}
                  </span>
                  <span className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                    {ownerProfile.brandName}
                  </span>
                </>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  STIR (INN)
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={form.inn}
                    onChange={(e) => setForm((p) => ({ ...p, inn: e.target.value }))}
                    className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                ) : (
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-sm font-mono text-on-surface dark:text-white font-semibold">
                      {ownerProfile.inn}
                    </span>
                    <button
                      type="button"
                      aria-label="STIR nusxa olish"
                      onClick={() => handleCopy(ownerProfile.inn.replace(/\s+/g, ''), 'STIR (INN)')}
                      className="text-outline hover:text-primary cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[16px]">content_copy</span>
                    </button>
                  </div>
                )}
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  Guvohnoma №
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={form.certificateNumber}
                    onChange={(e) => setForm((p) => ({ ...p, certificateNumber: e.target.value }))}
                    className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                ) : (
                  <span className="text-sm font-mono text-on-surface dark:text-white font-semibold mt-0.5">
                    {ownerProfile.certificateNumber}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col pt-3">
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                Rahbarlik va Egalik maqomi
              </span>
              <div className="flex items-center justify-between mt-0.5">
                <span className="text-sm text-on-surface dark:text-white font-medium">
                  {ownerProfile.ownershipTitle}
                </span>
                <span className="rounded bg-secondary-container/40 px-2 py-0.5 text-[11px] text-on-secondary-container font-semibold">
                  {ownerProfile.ownershipShare}
                </span>
              </div>
            </div>

            <div className="flex flex-col pt-3">
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                Yuridik ro&apos;yxatdan o&apos;tgan manzil
              </span>
              {isEditing ? (
                <input
                  type="text"
                  value={form.legalAddress}
                  onChange={(e) => setForm((p) => ({ ...p, legalAddress: e.target.value }))}
                  className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              ) : (
                <div className="flex items-start gap-1.5 mt-0.5">
                  <span className="material-symbols-outlined text-outline text-[18px] shrink-0 mt-0.5">
                    location_on
                  </span>
                  <span className="text-sm text-on-surface dark:text-white">
                    {ownerProfile.legalAddress}
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. Bank Rekvizitlari Card */}
        <section className="flex flex-col rounded-2xl bg-surface-container-lowest dark:bg-slate-900 p-4 sm:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-surface-container-high/60 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-low dark:bg-slate-800 text-primary">
                <span className="material-symbols-outlined text-[18px]">account_balance</span>
              </div>
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                Hisob-kitob Rekvizitlari
              </h2>
            </div>
            <span className="text-[11px] rounded-full bg-surface-container-high dark:bg-slate-800 px-2.5 py-0.5 text-on-surface dark:text-white font-mono font-semibold">
              UZS
            </span>
          </div>

          <div className="flex flex-col gap-3 divide-y divide-surface-container-high/40 dark:divide-slate-800">
            <div className="flex flex-col pt-1 first:pt-0">
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                Xizmat ko&apos;rsatuvchi bank
              </span>
              {isEditing ? (
                <input
                  type="text"
                  value={form.bankName}
                  onChange={(e) => setForm((p) => ({ ...p, bankName: e.target.value }))}
                  className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                />
              ) : (
                <span className="text-sm text-on-surface dark:text-white font-semibold mt-0.5">
                  {ownerProfile.bankName}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 gap-2">
              <div className="flex flex-col flex-1 min-w-0">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  Hisob raqam (H/R)
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={form.bankAccount}
                    onChange={(e) => setForm((p) => ({ ...p, bankAccount: e.target.value }))}
                    className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                ) : (
                  <span className="text-sm font-mono text-on-surface dark:text-white font-semibold tracking-wider truncate mt-0.5">
                    {ownerProfile.bankAccount}
                  </span>
                )}
              </div>
              {!isEditing && (
                <button
                  type="button"
                  aria-label="Hisob raqamni nusxalash"
                  onClick={() => handleCopy(ownerProfile.bankAccount.replace(/\s+/g, ''), 'Hisob raqam')}
                  className="p-2 rounded-lg text-outline hover:bg-surface-container-low dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">content_copy</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3">
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  Bank kodi (MFO)
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    value={form.bankMfo}
                    onChange={(e) => setForm((p) => ({ ...p, bankMfo: e.target.value }))}
                    className="mt-1 h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                ) : (
                  <span className="text-sm font-mono text-on-surface dark:text-white font-semibold mt-0.5">
                    {ownerProfile.bankMfo}
                  </span>
                )}
              </div>
              <div className="flex flex-col">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  Valyuta turi
                </span>
                <span className="text-sm text-on-surface dark:text-white font-medium mt-0.5">
                  {ownerProfile.currency}
                </span>
              </div>
            </div>

            <div className="flex flex-col pt-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                  OlibKel Shartnomasi
                </span>
                <span className="text-[11px] text-primary dark:text-emerald-400 font-semibold">
                  Faol holatda
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between rounded-xl bg-surface-container-low dark:bg-slate-800 p-3">
                <div className="flex items-center gap-2.5">
                  <span className="material-symbols-outlined text-outline text-[20px]">
                    description
                  </span>
                  <div className="flex flex-col">
                    <span className="text-xs font-bold text-on-surface dark:text-white">
                      {ownerProfile.contractNumber}
                    </span>
                    <span className="text-[11px] text-on-surface-variant dark:text-slate-400">
                      {ownerProfile.contractExpiry}
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-primary text-[20px]">task_alt</span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Tasdiqlangan Hujjatlar (OneID Integration) */}
        <section className="flex flex-col rounded-2xl bg-surface-container-lowest dark:bg-slate-900 p-4 sm:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-surface-container-high/60 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-low dark:bg-slate-800 text-primary">
                <span className="material-symbols-outlined text-[18px]">folder_shared</span>
              </div>
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                Tasdiqlangan Hujjatlar
              </h2>
            </div>
            <span className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
              {ownerProfile.documents.length} ta hujjat
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {ownerProfile.documents.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between rounded-xl bg-surface-container-low/60 dark:bg-slate-800/80 p-3 hover:bg-surface-container-low transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs shrink-0">
                    <span className="material-symbols-outlined text-[20px]">{doc.icon}</span>
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs sm:text-sm font-semibold text-on-surface dark:text-white truncate">
                      {doc.title}
                    </span>
                    <span className="text-[11px] text-on-surface-variant dark:text-slate-400 truncate">
                      {doc.subtitle}
                      {doc.uploadedAt ? ` · ${doc.uploadedAt}` : ''}
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined material-symbols-filled text-primary text-[18px] shrink-0">
                  check_circle
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setUploadModalOpen(true)}
            className="mt-3 flex items-center justify-center gap-1.5 py-2 text-primary dark:text-emerald-400 text-xs font-bold hover:underline cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">upload_file</span>
            <span>Hujjatlarni yangilash yoki yuklash</span>
          </button>
        </section>

        {/* 6. Amallar */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={handleSave}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-on-primary text-sm font-bold shadow-sm hover:bg-primary-container active:scale-[0.98] transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">check</span>
                <span>O&apos;zgarishlarni saqlash</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="flex h-12 sm:w-40 items-center justify-center gap-2 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm font-semibold hover:bg-surface-container-high transition-all cursor-pointer"
              >
                <span>Bekor qilish</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setForm({ ...ownerProfile });
                  setIsEditing(true);
                }}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-primary text-on-primary text-sm font-bold shadow-sm hover:bg-primary-container active:scale-[0.98] transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">edit</span>
                <span>Ma&apos;lumotlarni tahrirlash</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadLegalPdf}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm font-semibold shadow-xs hover:bg-surface-container-high active:scale-[0.98] transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px] text-outline">download</span>
                <span>Yuridik hisobotni yuklab olish</span>
              </button>
            </>
          )}
        </div>

        {/* Security Footnote */}
        <div className="flex items-center justify-center gap-1.5 py-2 text-center text-xs text-on-surface-variant dark:text-slate-400">
          <span className="material-symbols-outlined text-[16px] text-primary">security</span>
          <span>Ma&apos;lumotlar 256-bit SSL shifrlash orqali himoyalangan</span>
        </div>
      </div>

      {/* Upload Document Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleUploadDocument}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Yangi hujjat yuklash
              </h3>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Hujjat nomi</label>
                <input
                  type="text"
                  required
                  placeholder="Masalan: Litsenziya yoki ijara shartnomasi"
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Izoh / Manba</label>
                <input
                  type="text"
                  value={newDocSubtitle}
                  onChange={(e) => setNewDocSubtitle(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <input
                  ref={docInputRef}
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file && !newDocTitle.trim()) {
                      setNewDocTitle(file.name.replace(/\.[^/.]+$/, ''));
                    }
                  }}
                  className="w-full text-xs text-outline file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-secondary-container file:text-on-secondary-container hover:file:bg-primary hover:file:text-on-primary cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Saqlash
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
