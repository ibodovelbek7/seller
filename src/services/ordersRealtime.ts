import type { MqttClient } from 'mqtt';
import {
  credentialRenewDelayMs,
  nextReconnectDelayMs,
  parseStoreOrderEvent,
  StoreOrderEvent,
} from '../utils/liveOrders';
import { apiConfig } from './apiClient';
import { authApi } from './authApi';

const MQTT_WS_URL =
  (import.meta.env.VITE_MQTT_WS_URL as string | undefined)?.trim() || 'wss://mqtt.olibkel.app';

interface OrdersRealtimeOptions {
  storeIds: string[];
  onEvent: (event: StoreOrderEvent) => void;
  /** Har ulanishda true, uzilganda false. Ulanish yo‘q paytdagi xabarlar qayta kelmaydi. */
  onConnectionChange: (connected: boolean) => void;
}

/**
 * Do‘konlarning buyurtma kanaliga ulanadi va uzilsa o‘zi qayta ulanadi.
 * Kalit bir soat amal qiladi, shuning uchun har ulanishda yangisi olinadi.
 * Qaytgan funksiya ulanishni to‘xtatadi.
 */
export function connectOrdersRealtime(options: OrdersRealtimeOptions): () => void {
  let stopped = false;
  let client: MqttClient | null = null;
  let timer: number | undefined;
  let attempt = 0;

  const closeClient = () => {
    const old = client;
    client = null;
    old?.removeAllListeners();
    // Yopilayotgan ulanishning kech kelgan xatosi sahifani to‘xtatmasin.
    old?.on('error', () => {});
    old?.end(true);
  };

  const schedule = (delayMs: number) => {
    window.clearTimeout(timer);
    if (!stopped) timer = window.setTimeout(() => void connect(), delayMs);
  };

  const retry = () => {
    if (stopped) return;
    closeClient();
    options.onConnectionChange(false);
    schedule(nextReconnectDelayMs(attempt));
    attempt += 1;
  };

  const connect = async () => {
    try {
      const role = (apiConfig.getUserRole() || '').toUpperCase();
      const isStaff = role === 'STORE_STAFF' || role === 'WORKER';
      const [{ default: mqtt }, credential] = await Promise.all([
        import('mqtt'),
        authApi.getMqttToken(isStaff ? 'STORE_STAFF' : 'SELLER'),
      ]);
      if (stopped) return;
      closeClient();

      const current = mqtt.connect(MQTT_WS_URL, {
        username: credential.username,
        password: credential.password,
        clientId: `${credential.username}_web_${Math.random().toString(16).slice(2, 10)}`,
        clean: true,
        keepalive: 30,
        connectTimeout: 15_000,
        reconnectPeriod: 0,
      });
      client = current;

      current.on('connect', () => {
        const topics = options.storeIds.map((id) => `ei/commerce/store/${id}/orders`);
        current.subscribe(topics, { qos: 1 }, (err) => {
          if (stopped || client !== current) return;
          if (err) {
            retry();
            return;
          }
          attempt = 0;
          options.onConnectionChange(true);
          schedule(credentialRenewDelayMs(credential.expires_in));
        });
      });
      current.on('message', (_topic, payload) => {
        const event = parseStoreOrderEvent(payload.toString());
        if (event) options.onEvent(event);
      });
      current.on('error', () => client === current && retry());
      current.on('close', () => client === current && retry());
    } catch {
      retry();
    }
  };

  void connect();

  return () => {
    stopped = true;
    window.clearTimeout(timer);
    closeClient();
  };
}
