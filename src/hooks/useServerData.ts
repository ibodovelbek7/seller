import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiClientError, getReadableErrorMessage } from '../services/apiClient';
import { LatestRequest } from '../utils/latestRequest';

interface Answer<T> {
  key: string;
  scope: string;
  attempt: number;
  data: T | null;
  error: unknown;
}

/**
 * Server ma’lumotini `key` bo‘yicha yuklaydi. `key` o‘zgargan zahoti eski do‘kon yoki davr
 * raqamlari ko‘rinmaydi; kech kelgan eski javob esa tashlab yuboriladi.
 * `scope` bir xil qolsa (masalan, faqat sahifa almashsa) eski ma’lumot yangisi kelguncha turadi.
 */
export function useServerData<T>(
  key: string | null,
  load: (signal: AbortSignal) => Promise<T>,
  options: { errorText?: string; scope?: string } = {}
) {
  const scope = options.scope ?? key ?? '';
  const [answer, setAnswer] = useState<Answer<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [requests] = useState(() => new LatestRequest());
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (key === null) return;
    void requests.run((signal) => loadRef.current(signal), {
      ok: (data) => setAnswer({ key, scope, attempt, data, error: null }),
      fail: (error) =>
        setAnswer((prev) => ({
          key,
          scope,
          attempt,
          data: prev?.key === key ? prev.data : null,
          error,
        })),
    });
    return () => requests.cancel();
    // `scope` har doim `key` ichida.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt, requests]);

  const answered = key !== null && answer?.key === key && answer.attempt === attempt;
  const error = answered ? answer.error : null;
  return {
    data: key !== null && answer?.scope === scope ? answer.data : null,
    error: error ? getReadableErrorMessage(error, options.errorText) : null,
    errorStatus: error instanceof ApiClientError ? error.status : null,
    isLoading: key !== null && !answered,
    reload: useCallback(() => setAttempt((n) => n + 1), []),
  };
}
