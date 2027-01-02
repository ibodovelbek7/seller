import React, { useState } from 'react';
import { useServerData } from '../../hooks/useServerData';
import { businessApi, type BusinessGroup, type BusinessPoint, type BusinessSelection } from '../../services/businessApi';
import { formatPeriodRange } from '../../utils/analyticsPeriod';
import { ErrorRetryBanner } from '../ApiStateNotice';
import { KpiRowSkeleton } from '../Skeleton';
import { DocumentsList } from './Documents';
import { Channels, StoresTable } from './Insights';
import { TrendChart } from './TrendChart';
import { Modal, softButton } from './ui';

/** Bitta mahsulot: dinamikasi, kanallari, do‘konlari va har bir chekda ishlatilgan tannarx. */
export const ProductDetail: React.FC<{
  selection: BusinessSelection;
  product: { product_id: number; store_id: number; name: string | null };
  onClose: () => void;
  onPoint: (point: BusinessPoint, selection: BusinessSelection) => void;
  onFixCost: () => void;
}> = ({ selection, product, onClose, onPoint, onFixCost }) => {
  const own: BusinessSelection = { ...selection, productId: product.product_id };
  const [group, setGroup] = useState<BusinessGroup>();
  const scope = JSON.stringify(own);
  const { data, error, reload } = useServerData(
    `${scope}|${group ?? ''}`,
    (signal) => businessApi.overview(own, group, signal),
    { errorText: 'Mahsulot tahlilini yuklab bo‘lmadi', scope }
  );
  return (
    <Modal
      title={product.name ?? 'Nomsiz mahsulot'}
      note={data ? formatPeriodRange(data.period.from, data.period.to) : undefined}
      onClose={onClose}
    >
      <div className="flex justify-end">
        <button type="button" className={softButton} onClick={onFixCost}>
          Tannarx tarixi va tuzatish
        </button>
      </div>
      {error && <ErrorRetryBanner message={error} onRetry={reload} />}
      {data ? (
        <>
          <TrendChart data={data} onGroup={setGroup} onOpen={(p) => onPoint(p, own)} />
          <div className={data.stores.length > 1 ? 'grid lg:grid-cols-2 gap-4' : ''}>
            <Channels data={data} />
            {data.stores.length > 1 && <StoresTable data={data} onStore={() => undefined} />}
          </div>
        </>
      ) : (
        !error && <KpiRowSkeleton count={4} />
      )}
      <div>
        <h4 className="text-sm font-bold mb-2">Shu mahsulot bor chek va buyurtmalar</h4>
        <DocumentsList selection={own} kind="all" totals />
      </div>
    </Modal>
  );
};
