import type { PaymentQrDto, PaymentQrProvider } from '../services/posApi';

export const PAYMENT_QR_PROVIDERS: { id: PaymentQrProvider; label: string }[] = [
  { id: 'click', label: 'Click' },
  { id: 'payme', label: 'Payme' },
  { id: 'uzum', label: 'Uzum Bank' },
  { id: 'other', label: 'Boshqa' },
];

export const PAYMENT_QR_MAX_BYTES = 10 * 1024 * 1024;

export const paymentQrLabel = (provider: PaymentQrProvider): string =>
  PAYMENT_QR_PROVIDERS.find((p) => p.id === provider)?.label ?? 'Boshqa';

/** The QR the cashier picked, or the first one uploaded; null when the store has none. */
export function activePaymentQr(
  items: PaymentQrDto[],
  picked: PaymentQrProvider | null
): PaymentQrDto | null {
  return items.find((q) => q.provider === picked) ?? items[0] ?? null;
}

/** Reads the code in a chosen picture, so a blurred or wrong photo is caught before customers see it. */
export async function pictureHasQr(file: File): Promise<boolean> {
  const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
  const host = document.createElement('div');
  host.id = `payment-qr-check-${Date.now()}`;
  host.style.cssText = 'position:fixed;left:-9999px;width:600px;height:600px';
  document.body.appendChild(host);
  try {
    const reader = new Html5Qrcode(host.id, {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      verbose: false,
    });
    await reader.scanFile(file, false);
    return true;
  } catch {
    return false;
  } finally {
    host.remove();
  }
}
