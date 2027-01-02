import type { CommerceOrderDetailDto } from '../services/ordersApi';

export interface OrderLine {
  id: string;
  name: string;
  quantityLabel: string;
  comment?: string;
  /** To‘plamda tanlangan mahsulotlar. */
  options?: string[];
  image?: string;
  /** Faqat buyurtma tafsiloti yuklanganda ma’lum: narx hech qachon taxmin qilinmaydi. */
  unitPrice?: number;
  lineTotal?: number;
}

const UNIT_LABELS: Record<string, string> = { piece: 'dona', kg: 'kg', liter: 'l' };

/** Kasr miqdorlar yig‘indisidagi 0.30000000000000004 xatosini tozalaydi. */
export function roundQuantity(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** 1.1 → "1.1", 2 → "2", 0.30000000000000004 → "0.3" */
export function formatQuantity(value: number | null | undefined): string {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? String(Math.round(number * 1000) / 1000) : '0';
}

/** 1.2 kg, 3 dona */
export function formatQuantityWithUnit(value: number | null | undefined, saleUnit?: string | null): string {
  return `${formatQuantity(value)} ${UNIT_LABELS[saleUnit || 'piece'] ?? saleUnit}`;
}

export function mapOrderLines(items: CommerceOrderDetailDto['items']): OrderLine[] {
  return items.map((item, index) => {
    const unit = item.sale_unit ? UNIT_LABELS[item.sale_unit] ?? item.sale_unit : '';
    const quantity = formatQuantity(item.quantity);
    return {
      id: String(item.id ?? index),
      name: item.item_name || item.product_name || 'Mahsulot',
      quantityLabel: unit ? `${quantity} ${unit}` : quantity,
      comment: item.comment?.trim() || undefined,
      options: item.selections?.map((option) => {
        const name = [option.product_name, option.variation_name].filter(Boolean).join(', ');
        return `${formatQuantity(option.quantity ?? 1)} × ${name || option.group_name || 'Mahsulot'}`;
      }),
      image: item.item_image_url || undefined,
      unitPrice: Number(item.price_snapshot),
      lineTotal: Number(item.total_item_amount),
    };
  });
}

/**
 * Ro‘yxatdagi "1× Nektar, 1 l, 1.1× Qanotchalar" matnini qatorlarga ajratadi.
 * Mahsulot nomida ham vergul bo‘lishi mumkin, shuning uchun faqat keyingi
 * "miqdor×" oldidagi vergul ajratuvchi hisoblanadi.
 */
export function parseItemsSummary(summary: string): OrderLine[] {
  return summary
    .split(/,\s+(?=\d+(?:\.\d+)?\s*×)/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, index) => {
      const match = part.match(/^(\d+(?:\.\d+)?)\s*×\s*(.+)$/s);
      return {
        id: `summary-${index}`,
        name: match ? match[2].trim() : part,
        quantityLabel: match ? formatQuantity(Number(match[1])) : '',
      };
    });
}
