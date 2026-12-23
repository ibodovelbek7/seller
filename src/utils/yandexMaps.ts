export interface GeoPoint {
  lat: number;
  lng: number;
}

type YMapEvent = { get(name: string): unknown };

export interface YMapInstance {
  events: { add(name: string, handler: (event: YMapEvent) => void): void };
  getCenter(): [number, number];
  setCenter(center: [number, number], zoom?: number): Promise<void>;
  destroy(): void;
}

interface YMapsApi {
  ready(resolve: () => void, reject: (reason: unknown) => void): void;
  Map: new (
    node: HTMLElement,
    state: { center: [number, number]; zoom: number; controls: string[] },
    options?: Record<string, unknown>
  ) => YMapInstance;
}

declare global {
  interface Window {
    ymaps?: YMapsApi;
  }
}

const API_KEY = (import.meta.env.VITE_YANDEX_MAPS_API_KEY as string | undefined)?.trim() || '';

let loading: Promise<YMapsApi> | null = null;

/** Loads Yandex Maps JS API 2.1 once; a failed load can be retried. */
export function loadYandexMaps(): Promise<YMapsApi> {
  loading ??= new Promise<YMapsApi>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = (reason: unknown) => {
      script.remove();
      loading = null;
      reject(reason);
    };
    script.src = `https://api-maps.yandex.ru/2.1/?${new URLSearchParams({ apikey: API_KEY, lang: 'ru_RU' })}`;
    script.async = true;
    script.onload = () => {
      const api = window.ymaps;
      if (api) api.ready(() => resolve(api), fail);
      else fail(new Error('Yandex Maps API is unavailable'));
    };
    script.onerror = () => fail(new Error('Yandex Maps API did not load'));
    document.head.appendChild(script);
  });
  return loading;
}

export function getCurrentPoint(): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation is unavailable'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 12000 }
    );
  });
}
