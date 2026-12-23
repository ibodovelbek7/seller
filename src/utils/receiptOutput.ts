import { ReceiptDocument, receiptFileName, receiptToHtml, receiptToText } from './receiptDocument';

const WIDTH = 720;
const PAD = 48;
const FONT = '"Plus Jakarta Sans", Inter, Arial, sans-serif';

type Draw =
  | { kind: 'text'; text: string; font: string; height: number; align: 'left' | 'center'; color: string }
  | { kind: 'row'; left: string[]; right: string; font: string; height: number; color: string }
  | { kind: 'line'; height: number };

function wrap(ctx: CanvasRenderingContext2D, text: string, font: string, width: number): string[] {
  ctx.font = font;
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    let rest = word;
    const next = line ? `${line} ${rest}` : rest;
    if (ctx.measureText(next).width <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    // A single word wider than the paper is cut, not lost.
    while (ctx.measureText(rest).width > width) {
      let cut = rest.length - 1;
      while (cut > 1 && ctx.measureText(rest.slice(0, cut)).width > width) cut -= 1;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    line = rest;
  }
  if (line) lines.push(line);
  return lines;
}

export async function receiptToPng(doc: ReceiptDocument): Promise<File> {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Chek rasmini tayyorlab bo‘lmadi');
  const inner = WIDTH - PAD * 2;
  const ops: Draw[] = [];
  const text = (value: string, size: number, weight: number, color = '#111827', align: 'left' | 'center' = 'center') => {
    const font = `${weight} ${size}px ${FONT}`;
    wrap(ctx, value, font, inner).forEach((line) =>
      ops.push({ kind: 'text', text: line, font, height: Math.round(size * 1.4), align, color })
    );
  };
  const row = (left: string, right: string, size: number, weight: number, color = '#111827') => {
    const font = `${weight} ${size}px ${FONT}`;
    ctx.font = font;
    const leftLines = wrap(ctx, left, font, Math.max(160, inner - ctx.measureText(right).width - 24));
    ops.push({ kind: 'row', left: leftLines, right, font, height: Math.round(size * 1.45), color });
  };
  const line = () => ops.push({ kind: 'line', height: 36 });

  text(doc.storeName, 36, 800);
  if (doc.storeAddress) text(doc.storeAddress, 22, 400, '#4b5563');
  text(`Chek ${doc.number}`, 24, 700);
  line();
  doc.info.forEach(([label, value]) => {
    // Long names go under their label instead of squeezing it.
    ctx.font = `600 24px ${FONT}`;
    if (ctx.measureText(value).width > inner * 0.68) {
      text(`${label}:`, 24, 400, '#374151', 'left');
      text(value, 24, 600, '#111827', 'left');
    } else row(label, value, 24, 500, '#374151');
  });
  line();
  doc.items.forEach((it) => {
    text(it.name, 26, 700, '#111827', 'left');
    row(it.detail, it.total, 24, 500, '#374151');
  });
  if (doc.items.length > 0) line();
  doc.totals.forEach((t) => row(t.label, t.value, t.strong ? 34 : 24, t.strong ? 800 : 500));
  line();
  text(doc.footer, 24, 600, '#374151');

  const height = ops.reduce(
    (sum, op) => sum + (op.kind === 'row' ? op.height * op.left.length : op.height),
    PAD * 2
  );
  canvas.width = WIDTH;
  canvas.height = height;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.textBaseline = 'middle';
  let y = PAD;
  for (const op of ops) {
    if (op.kind === 'line') {
      ctx.strokeStyle = '#9ca3af';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(PAD, y + op.height / 2);
      ctx.lineTo(WIDTH - PAD, y + op.height / 2);
      ctx.stroke();
      y += op.height;
      continue;
    }
    ctx.font = op.font;
    ctx.fillStyle = op.color;
    if (op.kind === 'text') {
      ctx.textAlign = op.align;
      ctx.fillText(op.text, op.align === 'center' ? WIDTH / 2 : PAD, y + op.height / 2);
      y += op.height;
    } else {
      ctx.textAlign = 'right';
      ctx.fillText(op.right, WIDTH - PAD, y + op.height / 2);
      ctx.textAlign = 'left';
      op.left.forEach((part) => {
        ctx.fillText(part, PAD, y + op.height / 2);
        y += op.height;
      });
    }
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Chek rasmini tayyorlab bo‘lmadi');
  return new File([blob], receiptFileName(doc), { type: 'image/png' });
}

/** The device's own share sheet. False when this browser has none, so the caller shows its own options. */
export async function shareReceiptNatively(doc: ReceiptDocument): Promise<boolean> {
  if (!navigator.share) return false;
  const title = `Chek ${doc.number}`;
  try {
    const file = await receiptToPng(doc);
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title });
    else await navigator.share({ title, text: receiptToText(doc) });
    return true;
  } catch (err) {
    // Closing the share sheet is not a failure.
    return err instanceof DOMException && err.name === 'AbortError';
  }
}

export async function downloadReceiptPng(doc: ReceiptDocument): Promise<void> {
  const file = await receiptToPng(doc);
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function telegramShareUrl(doc: ReceiptDocument): string {
  return `https://t.me/share/url?url=${encodeURIComponent('https://olibkel.app')}&text=${encodeURIComponent(receiptToText(doc))}`;
}

/** Prints only the receipt, not the dashboard page around it. */
export function printReceiptInBrowser(doc: ReceiptDocument): void {
  const frame = document.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  frame.title = `Chek ${doc.number}`;
  frame.onload = () => {
    const win = frame.contentWindow;
    if (!win) return;
    win.onafterprint = () => window.setTimeout(() => frame.remove(), 500);
    win.focus();
    win.print();
  };
  frame.srcdoc = receiptToHtml(doc);
  document.body.appendChild(frame);
}
