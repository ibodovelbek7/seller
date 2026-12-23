import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatWorkingHoursSummary,
  joinApiUrl,
  mapWorkingHoursFromServer,
  mapWorkingHoursToServer,
  mergeTelegramBotState,
  resolveMediaUrlWithBase,
} from './apiMappers';
import type { TelegramBotState } from '../types';

test('resolveMediaUrlWithBase resolves relative paths against media host and preserves absolute/data URLs', () => {
  assert.equal(
    resolveMediaUrlWithBase('/uploads/stores/logo.png', 'https://taxi.olibkel.app/'),
    'https://taxi.olibkel.app/uploads/stores/logo.png'
  );
  assert.equal(
    resolveMediaUrlWithBase('media/product.jpg', 'https://taxi.olibkel.app'),
    'https://taxi.olibkel.app/media/product.jpg'
  );
  assert.equal(
    resolveMediaUrlWithBase('https://cdn.example.com/a.png', 'https://taxi.olibkel.app'),
    'https://cdn.example.com/a.png'
  );
  assert.equal(
    resolveMediaUrlWithBase('data:image/png;base64,AAA', 'https://taxi.olibkel.app'),
    'data:image/png;base64,AAA'
  );
  assert.equal(resolveMediaUrlWithBase(null, 'https://taxi.olibkel.app'), '');
});

test('mapWorkingHoursFromServer and mapWorkingHoursToServer round-trip 7 weekdays accurately', () => {
  const apiRows = [
    { id: 1, day_of_week: 0, opening_time: '08:30:00', closing_time: '21:00:00', is_closed: false },
    { id: 2, day_of_week: 6, opening_time: '10:00', closing_time: '18:00', is_closed: true },
  ];
  const mapped = mapWorkingHoursFromServer(apiRows);
  assert.equal(mapped.length, 7);
  assert.equal(mapped[0].key, 'mon');
  assert.equal(mapped[0].openTime, '08:30');
  assert.equal(mapped[0].closeTime, '21:00');
  assert.equal(mapped[0].isOpen, true);
  assert.equal(mapped[6].key, 'sun');
  assert.equal(mapped[6].isOpen, false);

  const payload = mapWorkingHoursToServer(mapped);
  assert.equal(payload.length, 7);
  assert.deepEqual(payload[0], {
    day_of_week: 0,
    opening_time: '08:30',
    closing_time: '21:00',
    is_closed: false,
  });
  assert.deepEqual(payload[6], {
    day_of_week: 6,
    opening_time: '10:00',
    closing_time: '18:00',
    is_closed: true,
  });
});

test('formatWorkingHoursSummary handles closed, 24/7, and normal schedules', () => {
  const closed = mapWorkingHoursFromServer(
    Array.from({ length: 7 }, (_, i) => ({
      day_of_week: i,
      opening_time: '09:00',
      closing_time: '22:00',
      is_closed: true,
    }))
  );
  assert.equal(formatWorkingHoursSummary(closed), 'Yopiq');

  const alwaysOpen = mapWorkingHoursFromServer(
    Array.from({ length: 7 }, (_, i) => ({
      day_of_week: i,
      opening_time: '00:00',
      closing_time: '23:59',
      is_closed: false,
    }))
  );
  assert.equal(formatWorkingHoursSummary(alwaysOpen), '24/7');
});

test('mergeTelegramBotState merges real backend status and link code cleanly', () => {
  const prev: TelegramBotState = {
    botUsername: '@OlibKelBot',
    botTitle: 'OlibKel Merchant Bot',
    linked: false,
    verificationCode: '',
    connectedUsername: '',
    expiresInSeconds: 300,
  };
  const next = mergeTelegramBotState(
    prev,
    { is_linked: true, telegram_username: 'seller_uz', bot_username: 'OlibKelNotifyBot' },
    { code: 'OBK-991', deep_link: 'https://t.me/OlibKelNotifyBot?start=OBK-991', expires_in: 600 }
  );
  assert.equal(next.linked, true);
  assert.equal(next.connectedUsername, '@seller_uz');
  assert.equal(next.botUsername, '@OlibKelNotifyBot');
  assert.equal(next.verificationCode, 'OBK-991');
  assert.equal(next.deepLink, 'https://t.me/OlibKelNotifyBot?start=OBK-991');
  assert.equal(next.expiresInSeconds, 600);
});

test('mergeTelegramBotState understands the status and code the backend sends today', () => {
  const prev: TelegramBotState = {
    botUsername: '@OlibKelBot',
    botTitle: 'OlibKel Merchant Bot',
    linked: false,
    verificationCode: '',
    connectedUsername: '',
    expiresInSeconds: 300,
  };
  assert.equal(mergeTelegramBotState(prev, { connected: true }).linked, true);
  const next = mergeTelegramBotState(
    prev,
    { connected: false },
    {
      code: 'OLK-1',
      expires_in_seconds: 900,
      bot_url: 'https://t.me/real_seller_bot',
      deep_link: 'https://t.me/real_seller_bot?start=link_OLK-1',
    }
  );
  assert.equal(next.linked, false);
  assert.equal(next.botUsername, '@real_seller_bot');
  assert.equal(next.deepLink, 'https://t.me/real_seller_bot?start=link_OLK-1');
});

test('joinApiUrl prevents duplicated /api/v1 and /api prefixes across all env shapes', () => {
  assert.equal(
    joinApiUrl('https://api.olibkel.app/api/v1', '/api/v1/auth/seller/login'),
    'https://api.olibkel.app/api/v1/auth/seller/login'
  );
  assert.equal(
    joinApiUrl('https://api.olibkel.app/api/v1/', '/api/v1/auth/seller/login'),
    'https://api.olibkel.app/api/v1/auth/seller/login'
  );
  assert.equal(
    joinApiUrl('https://api.olibkel.app/api', '/api/v1/auth/seller/login'),
    'https://api.olibkel.app/api/v1/auth/seller/login'
  );
  assert.equal(
    joinApiUrl('https://api.olibkel.app', '/api/v1/auth/seller/login'),
    'https://api.olibkel.app/api/v1/auth/seller/login'
  );
  assert.equal(
    joinApiUrl('', '/api/v1/auth/seller/login'),
    '/api/v1/auth/seller/login'
  );
});
