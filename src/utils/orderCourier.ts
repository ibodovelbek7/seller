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

const TRIP_LABELS: Record<string, string> = {
  pending: 'Kuryer qidirilmoqda',
  no_driver: 'Kuryer topilmadi',
  accepted: 'Kuryer buyurtmani qabul qildi',
  driver_arriving: 'Kuryer do‘konga kelyapti',
  driver_arrived: 'Kuryer do‘konga yetib keldi',
  waiting: 'Kuryer kutmoqda',
  in_progress: 'Kuryer mijozga yo‘lda',
  completed: 'Yetkazib berildi',
  cancelled: 'Yetkazish bekor qilingan',
};

/** Yetkazish safarining holati; notanish holat xom kod bo‘lib ko‘rinmaydi. */
export function tripLabel(status: string | null | undefined): string | null {
  return TRIP_LABELS[(status ?? '').toLowerCase()] ?? null;
}

/** Oq Cobalt · 80A123BC */
export function courierCar(
  driver: { car_model?: string | null; car_color?: string | null; car_number?: string | null } | null | undefined
): string {
  const car = [driver?.car_color, driver?.car_model].filter(Boolean).join(' ');
  return [car, driver?.car_number].filter(Boolean).join(' · ');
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
