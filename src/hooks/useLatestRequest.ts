import { useEffect, useState } from 'react';
import { LatestRequest } from '../utils/latestRequest';

/** Ekran yopilganda ham kutilayotgan javob bekor bo‘ladi. */
export function useLatestRequest(): LatestRequest {
  const [requests] = useState(() => new LatestRequest());
  useEffect(() => () => requests.cancel(), [requests]);
  return requests;
}
