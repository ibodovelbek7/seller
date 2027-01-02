import React, { useState } from 'react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useServerData } from '../../hooks/useServerData';
import { businessApi, type BusinessSelection, type ReturnedProduct, type ReturnSort } from '../../services/businessApi';
import { money, percentText } from '../../utils/business';
import { formatQuantityWithUnit } from '../../utils/orderItems';
import { ErrorRetryBanner } from '../ApiStateNotice';
import { Pager } from '../Pager';
import { ListRowSkeleton } from '../Skeleton';
import { Block, chip, Empty, field, muted, ProductImage, usePage } from './ui';

const SORTS: Array<{ id: ReturnSort; label: string }> = [
  { id: 'percent', label: 'Eng yuqori foiz' },
  { id: 'amount', label: 'Eng katta summa' },
  { id: 'quantity', label: 'Eng ko‘p miqdor' },
];

/** Qaysi mahsulot ko‘p qaytadi: foiz va summa bo‘yicha ikki mustaqil ro‘yxat. */
export const Returns: React.FC<{
  selection: BusinessSelection;
  range: string;
  onOpen: (p: ReturnedProduct) => void;
}> = ({ selection, range, onOpen }) => {
  const [sort, setSort] = useState<ReturnSort>('percent');
  const [search, setSearch] = useState('');
  const term = useDebouncedValue(search.trim());
  const base = JSON.stringify(selection);
  const scope = [base, sort, term].join('|');
  const [page, setPage] = usePage(scope);
  const { data, error, isLoading, reload } = useServerData(
    `${scope}|${page}`,
    (signal) => businessApi.returns(selection, { sort, order: 'desc', search: term || undefined, page, limit: 10 }, signal),
    { errorText: 'Qaytarishlarni yuklab bo‘lmadi', scope: base }
  );
  return (
    <Block
      id="business-returns"
      title="Qaytarishlar tahlili"
      note={`${range}. Foiz = qaytgan miqdor ÷ qaytarishdan oldin sotilgan miqdor. Qator bosilsa qaytarilgan cheklar ochiladi`}
    >
      <div className="flex flex-wrap gap-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {SORTS.map((s) => (
            <button key={s.id} type="button" aria-pressed={sort === s.id} className={chip(sort === s.id)} onClick={() => setSort(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Nomi yoki shtrix-kod"
          aria-label="Qaytarilgan mahsulotni qidirish"
          className={`${field} flex-1 min-w-[160px]`}
        />
      </div>
      {error && <ErrorRetryBanner message={error} onRetry={reload} />}
      {!data && isLoading && <ListRowSkeleton rows={3} />}
      {data && !data.items.length && <Empty>{term ? 'Mos mahsulot topilmadi.' : 'Bu davrda qaytarish bo‘lmagan.'}</Empty>}
      {data && data.items.length > 0 && (
        <>
          <p className={`text-xs tabular-nums ${muted}`}>
            {data.totals.products_count} ta mahsulot, {data.totals.refunds_count} ta qaytarish, jami{' '}
            {money(data.totals.refunds)} so‘m
          </p>
          <div className={`overflow-x-auto ${isLoading ? 'opacity-60' : ''}`}>
            <table className="w-full text-xs tabular-nums whitespace-nowrap">
              <thead className={muted}>
                <tr>
                  {['Mahsulot', 'Foiz', 'Sotilgan', 'Shundan qaytgan', 'Sof miqdor', 'Davrda qaytgan', 'Qaytarilgan summa', 'Namuna'].map((h, i) => (
                    <th key={h} className={`py-2 font-medium ${i ? 'text-right pl-4' : 'text-left'}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container dark:divide-slate-800">
                {data.items.map((p) => (
                  <tr key={p.product_id} onClick={() => onOpen(p)} className="cursor-pointer hover:bg-surface-container-low dark:hover:bg-slate-800">
                    <td className="py-2 pr-2">
                      <button type="button" className="flex items-center gap-2 text-left cursor-pointer w-40 sm:w-64 whitespace-normal">
                        <ProductImage src={p.image_url} name={p.name} />
                        <span className="min-w-0">
                          <b className="block break-words">{p.name ?? 'Nomsiz mahsulot'}</b>
                          {p.barcode && <span className={`block text-[11px] ${muted}`}>{p.barcode}</span>}
                        </span>
                      </button>
                    </td>
                    <td className="text-right pl-4">
                      <b>{p.refund_percent === null ? '—' : percentText(p.refund_percent)}</b>
                    </td>
                    <td className="text-right pl-4">{formatQuantityWithUnit(p.sold_quantity, p.sale_unit)}</td>
                    <td className="text-right pl-4">
                      {formatQuantityWithUnit(p.returned_of_sold_quantity, p.sale_unit)}
                      {(p.full_returns > 0 || p.partial_returns > 0) && (
                        <span className={`block text-[11px] ${muted}`}>
                          {[p.full_returns && `${p.full_returns} ta to‘liq`, p.partial_returns && `${p.partial_returns} ta qisman`]
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      )}
                    </td>
                    <td className="text-right pl-4">{formatQuantityWithUnit(p.kept_quantity, p.sale_unit)}</td>
                    <td className="text-right pl-4">
                      {formatQuantityWithUnit(p.returned_quantity, p.sale_unit)}
                      {p.returned_from_earlier_sales > 0 && (
                        <span className={`block text-[11px] ${muted}`}>
                          {formatQuantityWithUnit(p.returned_from_earlier_sales, p.sale_unit)} oldingi savdodan
                        </span>
                      )}
                    </td>
                    <td className="text-right pl-4">
                      <b>{money(p.refunds)}</b>
                    </td>
                    <td className="text-right pl-4">
                      {p.sales_count} ta savdo
                      {p.small_sample && <span className="block text-[11px] text-amber-700 dark:text-amber-400">namuna kam</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <Pager info={data?.pagination} onPage={setPage} disabled={isLoading} />
    </Block>
  );
};
