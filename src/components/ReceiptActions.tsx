import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { ApiClientError } from '../services/apiClient';
import { posApi, PosPrintJobDto } from '../services/posApi';
import { ReceiptDocument, receiptToText } from '../utils/receiptDocument';
import {
  downloadReceiptPng,
  printReceiptInBrowser,
  shareReceiptNatively,
  telegramShareUrl,
} from '../utils/receiptOutput';

const POLL_MS = 1000;
// The Windows app normally answers within a second or two.
const WAIT_MS = 12_000;

const BUTTON =
  'h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-default';

interface ReceiptActionsProps {
  receipt: ReceiptDocument | null;
  /** A saved POS sale is printed by the Windows app at the till; anything else by this browser. */
  sale?: { storeId: string; saleId: number };
  printLabel?: string;
  /** Extra button placed next to "Chop etish" instead of "Ulashish". */
  children?: React.ReactNode;
}

export const ReceiptActions: React.FC<ReceiptActionsProps> = ({
  receipt,
  sale,
  printLabel = 'Chop etish',
  children,
}) => {
  const { showToast } = useApp();
  const [printing, setPrinting] = useState(false);
  const [printProblem, setPrintProblem] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const handlePrint = async () => {
    if (!receipt || printing) return;
    setPrintProblem(null);
    if (!sale) {
      printReceiptInBrowser(receipt);
      return;
    }
    setPrinting(true);
    let problem: string | null = null;
    try {
      let job: PosPrintJobDto = await posApi.printSale(sale.storeId, sale.saleId);
      const until = Date.now() + WAIT_MS;
      while (mounted.current && (job.status === 'pending' || job.status === 'printing') && Date.now() < until) {
        await new Promise((resolve) => window.setTimeout(resolve, POLL_MS));
        try {
          job = await posApi.getPrintJob(sale.storeId, job.job_id);
        } catch (err) {
          // One lost poll says nothing about the print itself.
          if (!(err instanceof ApiClientError) || err.status !== 0) throw err;
        }
      }
      if (!mounted.current) return;
      if (job.status === 'printed') {
        showToast(`Chek printerga yuborildi${job.device ? ` (${job.device})` : ''}`, 'print');
      } else if (job.status === 'failed') {
        problem = `Printer chekni qabul qilmadi: ${job.error || 'noma’lum xato'}`;
      } else if (job.status === 'printing' || job.status === 'unconfirmed') {
        problem = `Windows dastur chekni oldi${job.device ? ` (${job.device})` : ''}, lekin chop etilganini tasdiqlamadi. Printerni tekshiring.`;
      } else {
        problem =
          'Windows dastur javob bermadi. Kassadagi kompyuterda Olibkel Seller ochiqligini, shu do‘kon va chek printeri tanlanganini tekshiring. Dastur 2 daqiqa ichida ulansa, chek o‘zi chiqadi.';
      }
    } catch (err) {
      problem = err instanceof Error ? err.message : 'Chekni printerga yuborib bo‘lmadi';
    }
    if (!mounted.current) return;
    setPrinting(false);
    setPrintProblem(problem);
  };

  const handleShare = async () => {
    if (!receipt || sharing) return;
    setSharing(true);
    const done = await shareReceiptNatively(receipt);
    if (!mounted.current) return;
    setSharing(false);
    if (!done) setShareOpen(true);
  };

  const copyText = async () => {
    if (!receipt) return;
    try {
      await navigator.clipboard.writeText(receiptToText(receipt));
      showToast('Chek matni nusxalandi', 'content_copy');
    } catch {
      showToast('Nusxalab bo‘lmadi', 'error');
    }
  };

  const download = async () => {
    if (!receipt) return;
    try {
      await downloadReceiptPng(receipt);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Rasmni yuklab bo‘lmadi', 'error');
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" disabled={!receipt || printing} onClick={() => void handlePrint()} className={BUTTON}>
          <span className={`material-symbols-outlined text-[18px] text-primary ${printing ? 'animate-spin' : ''}`}>
            {printing ? 'progress_activity' : 'print'}
          </span>
          <span>{printing ? 'Yuborilmoqda...' : printLabel}</span>
        </button>
        {children ?? (
          <button
            type="button"
            disabled={!receipt || sharing}
            aria-expanded={shareOpen}
            onClick={() => void handleShare()}
            className={BUTTON}
          >
            <span className="material-symbols-outlined text-[18px] text-primary">share</span>
            <span>Ulashish</span>
          </button>
        )}
      </div>

      {printProblem && receipt && (
        <div
          role="alert"
          className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2.5"
        >
          <p>{printProblem}</p>
          <button
            type="button"
            onClick={() => printReceiptInBrowser(receipt)}
            className="h-9 px-3 rounded-xl bg-primary text-on-primary font-bold cursor-pointer"
          >
            Shu qurilmadan chop etish
          </button>
        </div>
      )}

      {shareOpen && receipt && (
        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-surface-container-low dark:bg-slate-800 text-[11px] font-bold">
          <a
            href={telegramShareUrl(receipt)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-14 rounded-xl bg-surface-container-lowest dark:bg-slate-900 flex flex-col items-center justify-center gap-1"
          >
            <span className="material-symbols-outlined text-[20px] text-primary">send</span>
            Telegram
          </a>
          <button
            type="button"
            onClick={() => void download()}
            className="min-h-14 rounded-xl bg-surface-container-lowest dark:bg-slate-900 flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-primary">download</span>
            Rasmni yuklash
          </button>
          <button
            type="button"
            onClick={() => void copyText()}
            className="min-h-14 rounded-xl bg-surface-container-lowest dark:bg-slate-900 flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-primary">content_copy</span>
            Matnni nusxalash
          </button>
        </div>
      )}
    </div>
  );
};
