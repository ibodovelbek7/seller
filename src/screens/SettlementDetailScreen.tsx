import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { SettlementOrderItem, SettlementStatus } from '../types';

export const SettlementDetailScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    settlements,
    selectedSettlementId,
    ownerProfile,
    goBack,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const settlement =
    settlements.find((s) => s.id === selectedSettlementId) ||
    settlements.find((s) => s.storeId === store.id) ||
    settlements[0];

  const [showAllOrders, setShowAllOrders] = useState(false);

  const attachedOrders: SettlementOrderItem[] = useMemo(() => {
    const gross = settlement?.grossAmount || 5950000;
    const baseItems: SettlementOrderItem[] = [
      {
        id: 'so-1',
        orderNumber: '#OK-8910',
        dateLabel: '23 Fev, 19:40',
        customerName: 'Akmal Sobirov',
        itemsSummary: '3 ta mahsulot (Lavash, Shirinlik, Ichimlik)',
        grossAmount: Math.round(gross * 0.14),
        commissionAmount: Math.round(gross * 0.014),
        netAmount: Math.round(gross * 0.126),
      },
      {
        id: 'so-2',
        orderNumber: '#OK-8895',
        dateLabel: '22 Fev, 14:15',
        customerName: 'Nodira Umarova',
        itemsSummary: 'Go‘shtli taomlar, Salatlar',
        grossAmount: Math.round(gross * 0.21),
        commissionAmount: Math.round(gross * 0.021),
        netAmount: Math.round(gross * 0.189),
      },
      {
        id: 'so-3',
        orderNumber: '#OK-8874',
        dateLabel: '21 Fev, 11:20',
        customerName: 'Jasur Qosimov',
        itemsSummary: 'Set to‘plam, Choy',
        grossAmount: Math.round(gross * 0.11),
        commissionAmount: Math.round(gross * 0.011),
        netAmount: Math.round(gross * 0.099),
      },
      {
        id: 'so-4',
        orderNumber: '#OK-8862',
        dateLabel: '20 Fev, 17:05',
        customerName: 'Dilnoza Ergasheva',
        itemsSummary: '2× Burger Double, Kartoshka fri',
        grossAmount: Math.round(gross * 0.18),
        commissionAmount: Math.round(gross * 0.018),
        netAmount: Math.round(gross * 0.162),
      },
      {
        id: 'so-5',
        orderNumber: '#OK-8849',
        dateLabel: '19 Fev, 13:10',
        customerName: 'Otabek Rahimov',
        itemsSummary: 'Tandir Lavash, Souslar',
        grossAmount: Math.round(gross * 0.15),
        commissionAmount: Math.round(gross * 0.015),
        netAmount: Math.round(gross * 0.135),
      },
    ];
    return baseItems;
  }, [settlement?.grossAmount]);

  if (!settlement) {
    return (
      <AppShell mode="stack" title="Hisob-kitob tafsilotlari">
        <div className="p-6 text-center text-sm text-outline">Ma&apos;lumot topilmadi</div>
      </AppShell>
    );
  }

  const logisticsComp = Math.round(settlement.grossAmount * 0.035);
  const promoSubsidy = Math.round(settlement.grossAmount * 0.012);

  const statusMeta: Record<
    SettlementStatus,
    { title: string; icon: string; badge: string; tone: string }
  > = {
    paid: {
      title: 'To‘lov Muvaffaqiyatli O‘tkazildi',
      icon: 'check_circle',
      badge: 'Rasmiy',
      tone: 'bg-secondary-container text-primary',
    },
    processing: {
      title: 'Bank O‘tkazmasi Jarayonida',
      icon: 'hourglass_top',
      badge: 'Jarayonda',
      tone: 'bg-blue-100 text-blue-700',
    },
    pending: {
      title: 'To‘lovga Tayyor Paket',
      icon: 'schedule',
      badge: 'Navbatda',
      tone: 'bg-amber-100 text-amber-800',
    },
  };

  const meta = statusMeta[settlement.status];

  const handleExport = (type: 'pdf' | 'csv') => {
    if (type === 'csv') {
      const header = 'Buyurtma,Sana,Mijoz,Brutto,Komissiya,Netto\n';
      const rows = attachedOrders
        .map(
          (o) =>
            `${o.orderNumber},"${o.dateLabel}","${o.customerName}",${o.grossAmount},${o.commissionAmount},${o.netAmount}`
        )
        .join('\n');
      const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${settlement.referenceCode}-reyestr.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Buyurtmalar reyestri (.csv) yuklab olindi', 'table_view');
    } else {
      const content = [
        `OLIBKEL E-FAKTURA AKTI: ${settlement.referenceCode}`,
        `Filial: ${store.name}`,
        `Davr: ${settlement.periodLabel}`,
        `Brutto (GMV): ${formatSum(settlement.grossAmount)} so'm`,
        `Komissiya: -${formatSum(settlement.commissionAmount)} so'm`,
        `Sof o'tkazma: ${formatSum(settlement.netAmount)} so'm`,
        `Bank: ${settlement.bankAccount}`,
      ].join('\n');
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${settlement.referenceCode}-ehf-akt.txt`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Soliq E-Faktura akti yuklab olindi', 'picture_as_pdf');
    }
  };

  const handleShare = () => {
    navigator.clipboard
      ?.writeText(
        `${settlement.referenceCode} | ${store.name} | ${formatSum(settlement.netAmount)} so‘m`
      )
      .catch(() => {});
    showToast('Hisob-kitob havolasi nusxalandi', 'share');
  };

  const visibleOrders = showAllOrders ? attachedOrders : attachedOrders.slice(0, 3);

  return (
    <AppShell
      mode="stack"
      title="Hisob-kitob Tafsilotlari"
      rightAction={
        <button
          type="button"
          aria-label="Ulashish"
          onClick={handleShare}
          className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container-high dark:hover:bg-slate-800 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[21px]">share</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-10 max-w-3xl mx-auto">
        {/* Top Meta Tags */}
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-white text-xs font-bold font-mono">
              <span className="material-symbols-outlined text-[14px] text-primary">tag</span>
              #{settlement.referenceCode}
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-semibold">
              <span className="material-symbols-outlined text-[14px]">receipt_long</span>
              E-Faktura: #EHF-8942-02
            </span>
          </div>
          <span className="inline-flex items-center gap-1 text-primary text-xs font-bold">
            <span className="material-symbols-outlined material-symbols-filled text-[16px]">
              verified
            </span>
            {meta.badge}
          </span>
        </div>

        {/* Hero Status Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 relative overflow-hidden">
          <div className="absolute -right-6 -bottom-6 w-28 h-28 bg-secondary-fixed/30 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-start gap-3 mb-4 relative z-10">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${meta.tone}`}
            >
              <span className="material-symbols-outlined material-symbols-filled text-[22px]">
                {meta.icon}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base sm:text-lg font-bold text-on-surface dark:text-white">
                {meta.title}
              </h2>
              <p className="text-xs text-on-surface-variant dark:text-slate-400 flex items-center gap-1 mt-0.5">
                <span className="material-symbols-outlined text-[14px]">schedule</span>
                {settlement.dateLabel}
              </p>
            </div>
          </div>

          <div className="bg-surface-container-low dark:bg-slate-800 rounded-xl p-4 mb-3 relative z-10">
            <div className="text-[11px] font-bold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
              Do‘konga o‘tkazilgan summa
            </div>
            <div className="text-3xl font-bold text-primary dark:text-emerald-400 tracking-tight mt-1 tabular-nums">
              {formatSum(settlement.netAmount)}{' '}
              <span className="text-base font-semibold text-secondary">so‘m</span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-on-surface-variant dark:text-slate-300 text-xs font-medium bg-surface-container/60 dark:bg-slate-800/70 rounded-lg px-3 py-2">
            <span className="material-symbols-outlined text-[16px] text-secondary shrink-0">
              account_balance
            </span>
            <span className="truncate">
              Tranzaksiya #TRX-9481-UZ • {settlement.bankAccount}
            </span>
          </div>
        </div>

        {/* Accounting Calculation Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[18px]">calculate</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Hisob-kitob formulasi
                </h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  {settlement.periodLabel} davri uchun
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-surface-container dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white">
              39 ta buyurtma
            </span>
          </div>

          <div className="space-y-2 pt-2 text-sm">
            <div className="flex justify-between items-center py-1">
              <span className="text-on-surface-variant dark:text-slate-400">
                Brutto buyurtmalar qiymati (GMV)
              </span>
              <span className="font-semibold text-on-surface dark:text-white tabular-nums">
                {formatSum(settlement.grossAmount)} so‘m
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-on-surface-variant dark:text-slate-400 flex items-center gap-1.5">
                Platforma komissiyasi
                <span className="px-1.5 py-0.5 bg-error-container text-on-error-container text-[10px] font-bold rounded">
                  8%
                </span>
              </span>
              <span className="font-semibold text-error tabular-nums">
                -{formatSum(settlement.commissionAmount)} so‘m
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-on-surface-variant dark:text-slate-400">
                Yetkazib berish kompensatsiyasi
              </span>
              <span className="font-semibold text-error tabular-nums">
                -{formatSum(logisticsComp)} so‘m
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-on-surface-variant dark:text-slate-400">
                Aksiya va vaucher subsidiyasi
              </span>
              <span className="font-semibold text-primary dark:text-emerald-400 tabular-nums">
                +{formatSum(promoSubsidy)} so‘m
              </span>
            </div>

            <div className="pt-2 mt-2 bg-surface-container-low dark:bg-slate-800 rounded-xl p-3.5">
              <div className="flex justify-between items-center gap-2">
                <div>
                  <div className="text-sm font-bold text-on-surface dark:text-white">
                    Sof hisoblangan tushum
                  </div>
                  <div className="text-xs text-secondary dark:text-emerald-400 flex items-center gap-1.5 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block" />
                    {settlement.status === 'paid' ? '100% to‘liq to‘langan' : 'O‘tkazma navbatida'}
                  </div>
                </div>
                <span className="text-lg font-bold text-primary dark:text-emerald-400 tabular-nums">
                  {formatSum(settlement.netAmount)} so‘m
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Yuridik va Bank Rekvizitlari */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center gap-2.5 pb-3">
            <div className="w-8 h-8 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-primary">
              <span className="material-symbols-outlined text-[18px]">domain</span>
            </div>
            <h3 className="text-base font-bold text-on-surface dark:text-white">
              Yuridik va Bank Rekvizitlari
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="bg-surface-container-low dark:bg-slate-800 p-3 rounded-xl">
              <div className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                To‘lovchi
              </div>
              <div className="text-sm font-bold text-on-surface dark:text-white mt-0.5">
                OlibKel E-Commerce MCHJ
              </div>
              <div className="text-[11px] text-on-surface-variant dark:text-slate-400 mt-0.5">
                STIR: 309 482 110
              </div>
            </div>
            <div className="bg-surface-container-low dark:bg-slate-800 p-3 rounded-xl">
              <div className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                Qabul qiluvchi
              </div>
              <div className="text-sm font-bold text-on-surface dark:text-white mt-0.5">
                {ownerProfile.legalEntityName}{' '}
                <span className="text-secondary text-xs">({store.name})</span>
              </div>
              <div className="text-[11px] text-on-surface-variant dark:text-slate-400 mt-0.5">
                STIR: {ownerProfile.inn}
              </div>
            </div>
            <div className="bg-surface-container-low dark:bg-slate-800 p-3 rounded-xl">
              <div className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                Hisob-raqam &amp; Bank
              </div>
              <div className="text-sm font-mono font-semibold text-on-surface dark:text-white mt-0.5">
                {ownerProfile.bankAccount}
              </div>
              <div className="text-[11px] text-on-surface-variant dark:text-slate-400 mt-0.5">
                {ownerProfile.bankName} • MFO: {ownerProfile.bankMfo}
              </div>
            </div>
            <div className="bg-surface-container-low dark:bg-slate-800 p-3 rounded-xl">
              <div className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                To‘lov maqsadi
              </div>
              <div className="text-xs text-on-surface dark:text-slate-200 mt-0.5 leading-relaxed">
                {settlement.periodLabel} davri elektron buyurtmalar uchun yakuniy hisob-kitob akti
              </div>
            </div>
          </div>
        </div>

        {/* Included Orders Registry Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Biriktirilgan buyurtmalar
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-surface-container-high dark:bg-slate-800 text-xs font-bold">
                {attachedOrders.length}
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-semibold flex items-center gap-1">
              <span className="material-symbols-outlined text-[13px]">check</span>
              Barchasi to‘langan
            </span>
          </div>

          <div className="space-y-2.5">
            {visibleOrders.map((item) => (
              <div
                key={item.id}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-on-surface dark:text-white">
                      {item.orderNumber}
                    </span>
                    <span className="text-xs text-outline">{item.dateLabel}</span>
                  </div>
                  <span className="text-sm font-bold text-primary dark:text-emerald-400 tabular-nums">
                    {formatSum(item.netAmount)} so‘m
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-on-surface-variant dark:text-slate-400 gap-2">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="material-symbols-outlined text-[16px] text-secondary">
                      person
                    </span>
                    <span className="truncate">{item.customerName}</span>
                  </div>
                  <span className="text-on-surface dark:text-slate-200 font-medium truncate">
                    {item.itemsSummary}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs bg-surface-container-low dark:bg-slate-800 px-3 py-1.5 rounded-lg">
                  <span>
                    Brutto: <strong className="text-on-surface dark:text-white">{formatSum(item.grossAmount)} so‘m</strong>
                  </span>
                  <span>
                    Komissiya: <strong className="text-error">-{formatSum(item.commissionAmount)} so‘m</strong>
                  </span>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAllOrders((prev) => !prev)}
            className="w-full py-3 px-4 rounded-xl bg-surface-container-high dark:bg-slate-800 hover:bg-surface-container text-on-surface dark:text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">format_list_bulleted</span>
            <span>
              {showAllOrders
                ? 'Ro‘yxatni qisqartirish'
                : `Barcha ${attachedOrders.length} ta buyurtmani ko‘rish`}
            </span>
          </button>
        </div>

        {/* Download Actions & Official Reports */}
        <div className="space-y-2.5">
          <h3 className="text-base font-bold text-on-surface dark:text-white">
            Hujjatlar va Hisobotlar
          </h3>
          <button
            type="button"
            onClick={() => handleExport('pdf')}
            className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
            <span>Soliq E-Faktura Aktini Yuklab Olish (.pdf)</span>
          </button>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="w-full h-12 rounded-xl bg-surface-container-lowest dark:bg-slate-900 hover:bg-surface-container-low text-on-surface dark:text-white border border-surface-container/60 dark:border-slate-800 text-sm font-semibold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-secondary">table_view</span>
            <span>Buyurtmalar reyestrini eksport qilish (.csv)</span>
          </button>
          <button
            type="button"
            onClick={goBack}
            className="w-full py-3 rounded-xl text-on-surface-variant dark:text-slate-400 hover:text-on-surface text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span>O‘tkazmalar ro‘yxatiga qaytish</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
