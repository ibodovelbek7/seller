import type { DebtRepaymentReceipt, PosTransaction } from '../types';
import type { PosSaleDetailDto } from '../services/posApi';
import { formatDateShort, formatReceiptTime } from './dateFormat';
import { lineAmount } from './posCart';
import { mapPosCardChannelLabelUz, mapPosPaymentMethodLabelUz } from './posDebtsHelpers';

/** One receipt, independent of where it goes: shared image, shared text or browser print. */
export interface ReceiptDocument {
  storeName: string;
  storeAddress?: string;
  number: string;
  info: Array<[label: string, value: string]>;
  items: Array<{ name: string; detail: string; total: string }>;
  totals: Array<{ label: string; value: string; strong?: boolean }>;
  footer: string;
}

interface ReceiptStore {
  name: string;
  address?: string;
}

const money = (value: number) =>
  `${Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} so‘m`;

const FOOTER = 'Xaridingiz uchun rahmat!';

export function buildSaleReceipt(
  store: ReceiptStore,
  detail: PosSaleDetailDto | null,
  local?: PosTransaction
): ReceiptDocument | null {
  // History rows come without their lines; a receipt with no products must not go out.
  if (!detail && !local?.items.length) return null;
  const items = detail
    ? detail.items.map((it) => ({
        name: it.name,
        qty: Number(it.quantity),
        price: Number(it.unit_price),
      }))
    : local!.items.map((it) => ({ name: it.name, qty: it.qty, price: it.unitPrice }));
  const total = Number(detail ? detail.final_amount ?? detail.total_amount : local!.totalAmount);
  const discount = Number((detail ? detail.discount_amount : local!.discountAmount) ?? 0);
  const subtotal = Number(
    (detail ? detail.subtotal_amount : local!.subtotalAmount) ?? total + discount
  );
  const parts: Array<[string, number]> = [
    ['Naqd', Number((detail ? detail.cash_amount : local!.cashAmount) ?? 0)],
    [mapPosCardChannelLabelUz(detail?.card_channel), Number((detail ? detail.card_amount : local!.cardAmount) ?? 0)],
    ['Nasiyaga', Number((detail ? detail.debt_amount : local!.debtAmount) ?? 0)],
  ];
  const paid = Number((detail ? detail.paid_amount : local!.cashReceived) ?? 0);
  const change = Number((detail ? detail.change_amount : local!.changeGiven) ?? 0);
  const refunded = Number((detail ? detail.refunded_amount : local!.refundedAmount) ?? 0);

  const info: ReceiptDocument['info'] = [
    ['Sana', detail ? formatReceiptTime(detail.sold_at || detail.created_at) : local!.timeLabel],
  ];
  const cashier = detail ? detail.cashier?.name : local!.cashierName;
  if (cashier) info.push(['Kassir', cashier]);
  const customer = detail ? detail.customer?.name : local!.debtorId ? local!.customerName : null;
  if (customer) info.push(['Mijoz', customer]);
  info.push(['To‘lov', detail ? mapPosPaymentMethodLabelUz(detail.payment_method, detail.card_channel) : local!.paymentMethod]);

  const debt = Number((detail ? detail.debt_amount : local!.debtAmount) ?? 0);
  if (debt > 0) {
    const due = detail ? detail.debt_due_date && formatDateShort(detail.debt_due_date) : local!.nasiyaDueDateLabel;
    if (due) info.push(['To‘lash muddati', due]);
    const note = detail ? detail.debt_note : local!.debtNote;
    if (note) info.push(['Qarz izohi', note]);
  }

  const totals: ReceiptDocument['totals'] = [];
  if (discount > 0) {
    totals.push({ label: 'Mahsulotlar', value: money(subtotal) });
    totals.push({ label: 'Chegirma', value: `-${money(discount)}` });
  }
  totals.push({ label: 'JAMI', value: money(total), strong: true });
  const used = parts.filter(([, amount]) => amount > 0);
  if (used.length > 1) used.forEach(([label, amount]) => totals.push({ label, value: money(amount) }));
  if (change > 0) {
    totals.push({ label: 'Qabul qilindi', value: money(paid) });
    totals.push({ label: 'Qaytim', value: money(change) });
  }
  if (refunded > 0) {
    totals.push({ label: 'Qaytarilgan (vozvrat)', value: `-${money(refunded)}` });
    totals.push({ label: 'YAKUNIY SUMMA', value: money(Math.max(0, total - refunded)), strong: true });
  }

  return {
    storeName: store.name,
    storeAddress: store.address || undefined,
    number: detail ? detail.receipt_number : local!.receiptNumber,
    info,
    items: items.map((it) => ({
      name: it.name,
      detail: `${it.qty} x ${money(it.price)}`,
      total: money(lineAmount(it.price, it.qty)),
    })),
    totals,
    footer: FOOTER,
  };
}

export function buildRepaymentReceipt(
  store: ReceiptStore,
  receipt: DebtRepaymentReceipt
): ReceiptDocument {
  return {
    storeName: store.name,
    storeAddress: store.address || undefined,
    number: receipt.receiptNumber,
    info: [
      ['Hujjat', 'Nasiya to‘lovi'],
      ['Sana', receipt.dateLabel],
      ['Kassir', receipt.cashierName],
      ['Mijoz', receipt.customerName],
      ['To‘lov', receipt.method],
    ],
    items: [],
    totals: [
      { label: 'TO‘LANDI', value: money(receipt.amountPaid), strong: true },
      { label: 'Avvalgi qarz', value: money(receipt.previousDebt) },
      { label: 'Qolgan qarz', value: money(receipt.remainingDebt) },
    ],
    footer: 'To‘lovingiz uchun rahmat!',
  };
}

export function receiptToText(doc: ReceiptDocument): string {
  const lines = [doc.storeName];
  if (doc.storeAddress) lines.push(doc.storeAddress);
  lines.push(`Chek ${doc.number}`, '');
  doc.info.forEach(([label, value]) => lines.push(`${label}: ${value}`));
  if (doc.items.length > 0) {
    lines.push('');
    doc.items.forEach((it) => lines.push(`${it.name}\n  ${it.detail} = ${it.total}`));
  }
  lines.push('');
  doc.totals.forEach((t) => lines.push(`${t.label}: ${t.value}`));
  lines.push('', doc.footer);
  return lines.join('\n');
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** 80 mm page for the browser's own print dialog. */
export function receiptToHtml(doc: ReceiptDocument): string {
  const e = escapeHtml;
  const row = (label: string, value: string, strong = false) =>
    `<div class="r${strong ? ' s' : ''}"><span>${e(label)}</span><span class="v">${e(value)}</span></div>`;
  return `<!doctype html><html lang="uz"><head><meta charset="utf-8"><title>Chek ${e(doc.number)}</title><style>
@page{size:80mm auto;margin:3mm}
*{box-sizing:border-box}body{margin:0;font:12px/1.35 Arial,sans-serif;color:#000;max-width:74mm}
h1{font-size:15px;margin:0;text-align:center}.c{text-align:center}
hr{border:0;border-top:1px dashed #000;margin:6px 0}
.r{display:flex;justify-content:space-between;gap:8px}.v{white-space:nowrap;text-align:right}
.s{font-size:15px;font-weight:700}.i{margin-bottom:4px;break-inside:avoid}
</style></head><body><h1>${e(doc.storeName)}</h1>${doc.storeAddress ? `<div class="c">${e(doc.storeAddress)}</div>` : ''}
<div class="c">Chek ${e(doc.number)}</div><hr>${doc.info.map(([l, v]) => row(l, v)).join('')}<hr>
${doc.items.map((it) => `<div class="i"><div>${e(it.name)}</div>${row(it.detail, it.total)}</div>`).join('')}${doc.items.length ? '<hr>' : ''}
${doc.totals.map((t) => row(t.label, t.value, t.strong)).join('')}<hr><div class="c">${e(doc.footer)}</div></body></html>`;
}

export const receiptFileName = (doc: ReceiptDocument) =>
  `chek-${doc.number.replace(/[^\p{L}\p{N}-]+/gu, '')}.png`;
