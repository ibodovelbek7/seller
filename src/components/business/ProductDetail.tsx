import React, { useState } from 'react';
import { useServerData } from '../../hooks/useServerData';
import { businessApi, type BusinessGroup, type BusinessPoint, type BusinessProduct, type BusinessSelection } from '../../services/businessApi';
import { formatPeriodRange } from '../../utils/analyticsPeriod';
import { money } from '../../utils/business';
import { formatQuantityWithUnit } from '../../utils/orderItems';
import { ErrorRetryBanner } from '../ApiStateNotice';
import { KpiRowSkeleton } from '../Skeleton';
import { DocumentsList } from './Documents';
import { Channels, StoresTable } from './Insights';
import { TrendChart } from './TrendChart';
import { Modal, muted, softButton, tone } from './ui';

/** Kanal va narx farqi: qatorlar yig‘indisi mahsulotning umumiy summasiga teng. */
const Parts: React.FC<{ good: BusinessProduct }> = ({ good }) => (
  <div className="text-xs">
    <h4 className="text-sm font-bold">Kanal va sotuv narxi bo‘yicha</h4>
    <p className={`mb-2 ${muted}`}>
      {good.cards.length > 1 && `${good.cards.length} ta do‘kon kartochkasi bitta mahsulot deb hisoblandi. `}
      {good.remaining_quantity !== null && `Ombor qoldig‘i: ${formatQuantityWithUnit(good.remaining_quantity, good.sale_unit)}, bir marta sanalgan.`}
    </p>
    <div className="overflow-x-auto">
      <table className="w-full tabular-nums whitespace-nowrap">
        <thead className={muted}>
          <tr>
            {['Kanal', 'Narx', 'Sotilgan', 'Qaytgan', 'Sof miqdor', 'Sof savdo', 'Tannarx', 'Komissiya', 'Foyda'].map((h, i) => (
              <th key={h} className={`py-1 font-medium ${i ? 'text-right pl-3' : 'text-left'}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-container dark:divide-slate-800">
          {good.breakdown.map((b) => (
            <tr key={`${b.product_id}-${b.channel}-${b.sale_price}`}>
              <td className="py-1.5">
                {b.channel === 'pos' ? 'POS kassa' : 'Onlayn'}
                {good.cards.length > 1 && ` (#${b.product_id})`}
              </td>
              <td className="pl-3 text-right">{b.sale_price === null ? 'noma’lum' : money(b.sale_price)}</td>
              <td className="pl-3 text-right">{formatQuantityWithUnit(b.sold_quantity, good.sale_unit)}</td>
              <td className="pl-3 text-right">{b.returned_quantity ? formatQuantityWithUnit(b.returned_quantity, good.sale_unit) : '—'}</td>
              <td className="pl-3 text-right">{formatQuantityWithUnit(b.quantity, good.sale_unit)}</td>
              <td className="pl-3 text-right">{money(b.net_sales)}</td>
              <td className="pl-3 text-right">{money(b.cogs)}</td>
              <td className="pl-3 text-right">{b.commission ? money(b.commission) : '—'}</td>
              <td className={`pl-3 text-right ${tone(b.product_profit)}`}>{money(b.product_profit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

/** Bitta mahsulot: dinamikasi, kanallari, do‘konlari va har bir chekda ishlatilgan tannarx. */
export const ProductDetail: React.FC<{
  selection: BusinessSelection;
  product: { product_id: number; store_id: number; name: string | null };
  onClose: () => void;
  onPoint: (point: BusinessPoint, selection: BusinessSelection) => void;
  onFixCost: (card: { product_id: number; name: string | null }) => void;
}> = ({ selection, product, onClose, onPoint, onFixCost }) => {
  const own: BusinessSelection = { ...selection, productId: product.product_id };
  const [group, setGroup] = useState<BusinessGroup>();
  const scope = JSON.stringify(own);
  const { data, error, reload } = useServerData(
    `${scope}|${group ?? ''}`,
    (signal) => businessApi.overview(own, group, signal),
    { errorText: 'Mahsulot tahlilini yuklab bo‘lmadi', scope }
  );
  const { data: goods } = useServerData(
    `goods|${scope}`,
    (signal) => businessApi.products(own, { status: 'all', sort: 'revenue', order: 'desc', page: 1, limit: 1 }, signal),
    { errorText: 'Mahsulot tafsilotini yuklab bo‘lmadi', scope }
  );
  const good = goods?.items[0];
  const cards = good?.cards ?? [{ product_id: product.product_id, name: product.name, price: 0 }];
  return (
    <Modal
      title={product.name ?? 'Nomsiz mahsulot'}
      note={data ? formatPeriodRange(data.period.from, data.period.to) : undefined}
      onClose={onClose}
    >
      <div className="flex flex-wrap justify-end gap-2">
        {cards.map((c) => (
          <button key={c.product_id} type="button" className={softButton} onClick={() => onFixCost(c)}>
            Tannarx tarixi va tuzatish{cards.length > 1 && ` (#${c.product_id}, ${money(c.price)})`}
          </button>
        ))}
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
      {good && good.breakdown.length > 0 && <Parts good={good} />}
      <div>
        <h4 className="text-sm font-bold mb-2">Shu mahsulot bor chek va buyurtmalar</h4>
        <DocumentsList selection={own} kind="all" totals />
      </div>
    </Modal>
  );
};
