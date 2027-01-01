import React from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ShiftReceipts, ShiftReport } from '../components/ShiftReport';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { useServerData } from '../hooks/useServerData';
import { posApi } from '../services/posApi';

export const PosShiftDetailScreen: React.FC = () => {
  const { stores, selectedStoreId, selectedPosShiftId, navigate } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const key = store?.id && selectedPosShiftId ? `shift|${store.id}|${selectedPosShiftId}` : null;
  const report = useServerData(key, (signal) => posApi.getShift(store!.id, selectedPosShiftId!, signal), {
    errorText: 'Smena hisobotini yuklab bo‘lmadi',
  });
  const shift = report.data;

  return (
    <AppShell mode="stack" title={selectedPosShiftId ? `Smena #${selectedPosShiftId}` : 'Smena hisoboti'}>
      <div className="flex flex-col gap-4 pb-20 lg:pb-12">
        {!key && (
          <button type="button" onClick={() => navigate('pos-shifts')} className="text-sm font-bold text-primary cursor-pointer">
            Smenalar ro‘yxatini ochish
          </button>
        )}
        {report.error && <ErrorRetryBanner message={report.error} onRetry={report.reload} />}
        {!shift ? (
          report.error || !key ? null : <ListRowSkeleton rows={4} />
        ) : (
          <ShiftReport shift={shift} />
        )}

        {key && shift && (
          <ShiftReceipts
            storeId={store!.id}
            title="Smenadagi savdolar"
            emptyText="Bu smenada savdo bo‘lmagan."
            filter={{ shift_id: shift.id }}
            filename={`smena-${shift.id}-savdolari`}
          />
        )}
      </div>
    </AppShell>
  );
};
