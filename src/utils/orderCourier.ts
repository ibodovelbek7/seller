import type { Order } from '../types';

type CourierOrder = Pick<Order, 'status' | 'courierName' | 'courierEta' | 'courierNotFound'>;

/** Kuryer holatining matni buyurtma holatiga bog‘liq: yakunlangan buyurtmada "biriktiriladi" chiqmasin. */
export function courierState(order: CourierOrder): { title: string; text: string; notFound: boolean } {
  const name = order.courierName;
  if (order.status === 'delivered') {
    return { title: name || 'Yetkazilgan', text: 'Buyurtma mijozga yetkazilgan', notFound: false };
  }
  if (order.status === 'cancelled') {
    return { title: name || 'Kuryer kerak emas', text: 'Buyurtma bekor qilingan', notFound: false };
  }
  if (order.courierNotFound) {
    return {
      title: 'Kuryer topilmadi',
      text: 'Tizim kuryerni qayta qidiradi. O‘zingiz ham qayta chaqirishingiz yoki mijoz bilan kelishishingiz mumkin.',
      notFound: true,
    };
  }
  if (name) return { title: name, text: order.courierEta || 'Kuryer biriktirilgan', notFound: false };
  if (order.status === 'pending') {
    return { title: 'Hali chaqirilmagan', text: 'Buyurtma qabul qilingandan so‘ng kuryer qidiriladi', notFound: false };
  }
  return { title: 'Kuryer qidirilmoqda', text: order.courierEta || 'Kuryer topilishi bilan shu yerda chiqadi', notFound: false };
}

/** Yulduzchali yoki bo‘sh raqamga qo‘ng‘iroq qilib bo‘lmaydi. */
export function dialablePhone(...phones: (string | null | undefined)[]): string | null {
  for (const phone of phones) {
    if (!phone || phone.includes('*') || phone.includes('•')) continue;
    const digits = phone.replace(/\D/g, '');
    if (digits.length >= 9) return digits.length === 9 ? `+998${digits}` : `+${digits}`;
  }
  return null;
}
