import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { getReadableErrorMessage } from '../services/apiClient';
import { DebtorDto, debtsApi } from '../services/debtsApi';
import { confirmedDebtor } from '../utils/posDebtsHelpers';
import { useLatestRequest } from './useLatestRequest';

/**
 * The debtor of the current sale, always read from the server by its id and store.
 * It never falls back to another customer: without an answer there is no debtor.
 */
export function useSelectedDebtor() {
  const { selectedStoreId, posCheckoutDraft } = useApp();
  const id =
    !posCheckoutDraft.newDebtor && posCheckoutDraft.debtorStoreId === selectedStoreId
      ? posCheckoutDraft.debtorId
      : null;
  const [state, setState] = useState<{ key: string; debtor: DebtorDto | null; error: string | null }>({
    key: '',
    debtor: null,
    error: null,
  });
  const requests = useLatestRequest();
  const key = id ? `${selectedStoreId}:${id}` : '';

  const reload = useCallback(async () => {
    if (!id) {
      requests.cancel();
      return;
    }
    const { isLatest } = requests.start();
    setState({ key: '', debtor: null, error: null });
    try {
      const res = await debtsApi.getDebtorDetail(selectedStoreId, Number(id), { page: 1, limit: 1 });
      if (!isLatest()) return;
      const found = confirmedDebtor(id, res.debtor);
      setState({ key, debtor: found, error: found ? null : 'Tanlangan mijoz topilmadi' });
    } catch (err) {
      if (!isLatest()) return;
      setState({ key, debtor: null, error: getReadableErrorMessage(err, 'Tanlangan mijoz topilmadi') });
    }
  }, [id, key, selectedStoreId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const current = Boolean(key) && state.key === key;
  return {
    debtor: current ? state.debtor : null,
    error: current ? state.error : null,
    loading: Boolean(key) && !current,
    reload,
  };
}
