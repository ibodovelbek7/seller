import React, { useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { BusinessFilters } from '../components/business/BusinessFilters';
import { CostCorrection } from '../components/business/CostCorrection';
import { DetailModal, type DetailRequest } from '../components/business/Documents';
import {
  Attention,
  AttentionModal,
  Channels,
  CostGaps,
  DaysAndHours,
  ProfitAndCash,
  Rankings,
  StoresTable,
} from '../components/business/Insights';
import { KpiCards } from '../components/business/KpiCards';
import { ProductDetail } from '../components/business/ProductDetail';
import { ProductsTable, type ListStart } from '../components/business/ProductsTable';
import { Returns } from '../components/business/Returns';
import { TrendChart } from '../components/business/TrendChart';
import { Block } from '../components/business/ui';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { useServerData } from '../hooks/useServerData';
import {
  businessApi,
  type AttentionItem,
  type BusinessGroup,
  type BusinessSelection,
  type CardKey,
} from '../services/businessApi';
import { formatPeriodRange } from '../utils/analyticsPeriod';
import { CARD_LABELS, isReady, TIME_LABELS, WEEKDAY_NAMES, pointTitle, readSelection, writeSelection } from '../utils/business';

interface ProductRef {
  product_id: number;
  store_id: number;
  name: string | null;
}

/** Ko‘rsatkich bosilganda uning ortidagi ro‘yxat. */
const CARD_DETAIL: Record<CardKey, { tab: DetailRequest['tab']; list?: ListStart }> = {
  gross_sales: { tab: 'all' },
  discounts: { tab: 'all' },
  refunds: { tab: 'refunds' },
  net_sales: { tab: 'all' },
  cogs: { tab: 'products', list: { sort: 'cogs' } },
  commission: { tab: 'orders' },
  product_profit: { tab: 'products', list: { sort: 'profit' } },
  product_margin_percent: { tab: 'products', list: { sort: 'margin' } },
  operating_expenses: { tab: 'expenses' },
  payroll: { tab: 'expenses' },
  net_profit: { tab: 'all' },
  net_margin_percent: { tab: 'all' },
  transactions: { tab: 'all' },
  average_check: { tab: 'all' },
  cost_coverage_percent: { tab: 'uncosted' },
};

export const GlobalAnalyticsScreen: React.FC = () => {
  const { stores, storesLoading, storesError, refreshStores, navigate } = useApp();
  const onlyStore = stores.length === 1 ? stores[0].id : null;
  const [saved, setSaved] = useState<BusinessSelection>(
    () => readSelection(() => sessionStorage) ?? { storeId: 'all', period: 'month', channel: 'all' }
  );
  const known = saved.storeId === 'all' || stores.some((s) => s.id === saved.storeId);
  const selection: BusinessSelection = { ...saved, storeId: onlyStore ?? (known ? saved.storeId : 'all') };
  const [group, setGroup] = useState<BusinessGroup>();
  const [detail, setDetail] = useState<DetailRequest | null>(null);
  const [product, setProduct] = useState<{ ref: ProductRef; selection: BusinessSelection } | null>(null);
  const [fix, setFix] = useState<(ProductRef & { from: string; to: string }) | null>(null);
  const [allWarnings, setAllWarnings] = useState(false);
  const [list, setList] = useState<{ start: ListStart; n: number }>({ start: {}, n: 0 });

  useEffect(() => writeSelection(() => sessionStorage, saved), [saved]);

  const scope = JSON.stringify(selection);
  const { data, error, isLoading, reload } = useServerData(
    isReady(selection) && stores.length ? `${scope}|${group ?? ''}` : null,
    (signal) => businessApi.overview(selection, group, signal),
    { errorText: 'Biznes tahlilini yuklab bo‘lmadi', scope }
  );

  const change = (next: BusinessSelection) => {
    setSaved(next);
    setGroup(undefined);
  };
  const range = data ? formatPeriodRange(data.period.from, data.period.to) : '';
  const openList = (tab: DetailRequest['tab'], title: string, start?: ListStart, over: Partial<BusinessSelection> = {}) =>
    setDetail({ title, note: range, selection: { ...selection, ...over }, tab, list: start });
  const openDay = (from: string, to: string, title: string, base = selection) =>
    setDetail({
      title,
      note: formatPeriodRange(from, to),
      selection: { ...base, period: 'custom', from, to },
      tab: 'all',
    });
  const openProduct = (ref: ProductRef, base = selection) => setProduct({ ref, selection: base });
  const showProducts = (start: ListStart) => {
    setList((now) => ({ start, n: now.n + 1 }));
    document.getElementById('business-products')?.scrollIntoView({ behavior: 'smooth' });
  };

  const openAttention = (item: AttentionItem) => {
    setAllWarnings(false);
    const only = item.product_id ? { productId: item.product_id } : {};
    if (item.target === 'heatmap') {
      document.getElementById('business-heatmap')?.scrollIntoView({ behavior: 'smooth' });
    } else if (item.target === 'missing_cost') {
      openList('uncosted', item.title);
    } else if (item.target === 'loss' || item.target === 'refunds') {
      openList(item.target, item.title, undefined, only);
    } else if (item.target === 'barcode') {
      showProducts({ search: item.barcode ?? '' });
    } else if (item.product_id && item.store_id) {
      openProduct({
        product_id: item.product_id,
        store_id: item.store_id,
        name: item.title.split(': ').slice(1).join(': ') || item.title,
      });
    } else {
      showProducts({ status: item.target === 'slow' ? 'slow' : 'low_stock' });
    }
  };

  const fixFrom = (i: AttentionItem) =>
    setFix({
      product_id: i.product_id!,
      store_id: i.store_id!,
      name: i.title.split(': ').slice(1).join(': '),
      from: i.from,
      to: i.to,
    });

  return (
    <AppShell mode="stack" title="Biznes tahlili" subtitle="Savdo, foyda, xarajat va mahsulotlar bitta hisobda" activeTab="dashboard">
      <div className="space-y-5 min-w-0">
        {!stores.length && storesLoading ? (
          <div role="status" aria-label="Do‘konlar yuklanmoqda" className="space-y-5">
            <KpiRowSkeleton count={4} />
            <ListRowSkeleton rows={4} />
          </div>
        ) : !stores.length && storesError ? (
          <ErrorRetryBanner message={storesError} onRetry={refreshStores} />
        ) : !stores.length ? (
          <EmptyStateCard
            icon="storefront"
            title="Do‘kon topilmadi"
            description="Tahlil do‘kon ochilgandan keyin ko‘rinadi."
            actionLabel="Do‘konlar ro‘yxati"
            onAction={() => navigate('stores')}
          />
        ) : (
          <>
            <BusinessFilters
              value={selection}
              onChange={change}
              stores={stores.map((s) => ({ id: s.id, name: s.name }))}
              data={data}
            />
            {error && <ErrorRetryBanner message={error} onRetry={reload} />}
            {isLoading && !data && (
              <>
                <KpiRowSkeleton count={4} />
                <ListRowSkeleton rows={4} />
              </>
            )}
            {data && (
              <div className={`space-y-5 min-w-0 ${isLoading ? 'opacity-70' : ''}`}>
                <KpiCards
                  data={data}
                  onOpen={(key) => openList(CARD_DETAIL[key].tab, CARD_LABELS[key].label, CARD_DETAIL[key].list)}
                />
                <CostGaps
                  data={data}
                  onProducts={() => showProducts({ status: 'missing_cost', sort: 'uncosted' })}
                  onDocuments={() => openList('uncosted', 'Tannarxsiz savdolar')}
                  onProduct={openProduct}
                />
                <TrendChart data={data} onGroup={setGroup} onOpen={(p) => openDay(p.from, p.to, pointTitle(p, data.group))} />
                <Attention data={data} onOpen={openAttention} onFixCost={fixFrom} onAll={() => setAllWarnings(true)} />
                <div className="grid xl:grid-cols-2 gap-5 items-start">
                  <Rankings data={data} onProduct={openProduct} />
                  <div className="space-y-5 min-w-0">
                    <DaysAndHours
                      data={data}
                      onDay={(d) => openDay(d, d, pointTitle({ from: d, to: d }, 'day'))}
                      onCell={(c, basis) =>
                        setDetail({
                          title: `${WEEKDAY_NAMES[c.weekday]}, ${c.hour}:00–${c.hour + 1}:00`,
                          note: `${range}, ${TIME_LABELS[basis].toLowerCase()}`,
                          selection,
                          tab: 'all',
                          time: { basis, weekday: c.weekday, hour: c.hour },
                        })
                      }
                    />
                    <Channels data={data} />
                  </div>
                </div>
                {data.stores.length > 1 && (
                  <StoresTable data={data} onStore={(id) => change({ ...selection, storeId: String(id), categoryId: undefined, staffId: undefined })} />
                )}
                <Returns
                  selection={selection}
                  range={range}
                  onOpen={(p) => openList('refunds', `Qaytarilgan: ${p.name ?? 'Nomsiz mahsulot'}`, undefined, { productId: p.product_id })}
                />
                <ProfitAndCash data={data} storeId={selection.storeId} onExpenses={() => openList('expenses', 'Xarajat va ish haqi')} />
                <Block id="business-products" title="Mahsulotlar" note={`${range}. Qator bosilsa mahsulotning to‘liq tarixi ochiladi`}>
                  <ProductsTable key={list.n} selection={selection} start={list.start} onProduct={openProduct} />
                </Block>
              </div>
            )}
          </>
        )}
      </div>

      {product && (
        <ProductDetail
          key={product.ref.product_id}
          selection={product.selection}
          product={product.ref}
          onClose={() => setProduct(null)}
          onPoint={(p, base) => openDay(p.from, p.to, `${product.ref.name ?? ''}, ${pointTitle(p, 'week')}`, base)}
          onFixCost={(card) => data && setFix({ ...product.ref, product_id: card.product_id, name: card.name ?? product.ref.name, from: data.period.from, to: data.period.to })}
        />
      )}
      {allWarnings && (
        <AttentionModal
          selection={selection}
          note={range}
          onClose={() => setAllWarnings(false)}
          onOpen={openAttention}
          onFixCost={(i) => {
            setAllWarnings(false);
            fixFrom(i);
          }}
        />
      )}
      {detail && (
        <DetailModal
          key={`${detail.title}${detail.note}`}
          request={detail}
          expenses={Boolean(data?.expenses_included) && !detail.selection.productId}
          onClose={() => setDetail(null)}
          onProduct={(p) => {
            setDetail(null);
            openProduct(p, detail.selection);
          }}
        />
      )}
      {fix && (
        <CostCorrection
          storeId={fix.store_id}
          productId={fix.product_id}
          name={fix.name}
          from={fix.from}
          to={fix.to}
          onClose={() => setFix(null)}
          onChanged={reload}
        />
      )}
    </AppShell>
  );
};
