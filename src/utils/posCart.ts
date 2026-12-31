import type { PosSyncProductDto } from '../services/posApi';
import type { PosReceiptItem } from '../types';

/** A product as the server has just described it; null stock stays null (not tracked). */
export const sellableFromDto = (item: PosSyncProductDto) => ({
  name: item.name,
  price: Number(item.price),
  sku: item.sku || undefined,
  unit: item.unit,
  step: item.quantity_step,
  min: item.min_quantity,
  stock: item.stock_qty,
  inStock: item.in_stock,
});

/** What the till knows about a product when it is put into the cart. */
export interface SellableProduct {
  id: string;
  name: string;
  price: number;
  sku?: string;
  unit: string;
  step: number;
  min: number;
  /** null: the product has no warehouse link, its stock is not tracked. */
  stock: number | null;
  inStock: boolean;
}

const milli = (value: number) => Math.round(value * 1000);
export const roundQty = (value: number) => milli(value) / 1000;

/** Rounded half up to a tiyin, exactly as the server does it. */
export function lineAmount(unitPrice: number, qty: number): number {
  return Math.floor((Math.round(unitPrice * 100) * milli(qty) + 500) / 1000) / 100;
}

export function cartTotals(cart: PosReceiptItem[], discount = 0) {
  const cents = cart.reduce((acc, item) => acc + Math.round(lineAmount(item.unitPrice, item.qty) * 100), 0);
  const subtotal = cents / 100;
  const applied = Math.min(subtotal, Math.max(0, Math.round(discount * 100) / 100));
  return { subtotal, discount: applied, total: Math.round((subtotal - applied) * 100) / 100 };
}

export function unitLabel(unit: string | null | undefined): string {
  const value = (unit || '').toLowerCase();
  if (value === 'kg') return 'kg';
  if (value === 'liter' || value === 'litr' || value === 'l') return 'litr';
  return 'dona';
}

export const isWeighed = (unit: string | null | undefined) => unitLabel(unit) !== 'dona';

export function quantityError(product: SellableProduct, qty: number): string | null {
  const label = unitLabel(product.unit);
  if (!product.inStock) return `${product.name}: sotuvda emas`;
  if (!Number.isFinite(qty) || qty <= 0) return 'Miqdor 0 dan katta bo‘lishi kerak';
  if (product.stock !== null) {
    if (product.stock <= 0) return `${product.name}: omborda tugagan`;
    if (milli(qty) > milli(product.stock)) {
      return `${product.name}: omborda faqat ${roundQty(product.stock)} ${label} bor`;
    }
  }
  if (label === 'dona' && milli(qty) % 1000 !== 0) return `${product.name}: dona butun son bo‘lishi kerak`;
  const step = Math.max(1, milli(product.step || 1));
  const min = Math.max(1, milli(product.min || 1));
  if (milli(qty) < min || (milli(qty) - min) % step !== 0) {
    return `${product.name}: eng kami ${min / 1000} ${label}, qadami ${step / 1000} ${label}`;
  }
  return null;
}

/** The single way a quantity gets into the cart: buttons, scanner, search and typing all end up here. */
export function setCartQuantity(
  cart: PosReceiptItem[],
  product: SellableProduct,
  requested: number
): { cart: PosReceiptItem[]; error: string | null } {
  const qty = roundQty(requested);
  const error = quantityError(product, qty);
  if (error) return { cart, error };
  const line: PosReceiptItem = {
    productId: product.id,
    name: product.name,
    qty,
    unitPrice: product.price,
    sku: product.sku,
    unit: product.unit,
    step: product.step,
    min: product.min,
    stock: product.stock,
  };
  const exists = cart.some((item) => item.productId === product.id);
  return {
    cart: exists
      ? cart.map((item) => (item.productId === product.id ? { ...item, ...line } : item))
      : [...cart, line],
    error: null,
  };
}

/** One press of "+" or one scan: the smallest sellable amount first, then one step at a time. */
export function nextQuantity(current: number | undefined, product: Pick<SellableProduct, 'step' | 'min'>) {
  return current ? roundQty(current + (product.step || 1)) : product.min || 1;
}

/** One press of "-"; 0 removes the line. */
export function previousQuantity(current: number, product: Pick<SellableProduct, 'step' | 'min'>) {
  const next = roundQty(current - (product.step || 1));
  return milli(next) < milli(product.min || 1) ? 0 : next;
}
