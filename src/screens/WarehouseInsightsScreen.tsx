import { useLatestRequest } from '../hooks/useLatestRequest';
import React, { useCallback, useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { warehouseApi } from '../services/warehouseApi';
import { normalizeWarehouseInsights, WarehouseItemInsights } from '../utils/reportNormalizers';

export const WarehouseInsightsScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    warehouseItems,
    selectedWarehouseItemId,
    navigate,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeItems = store ? warehouseItems.filter((w) => w.storeId === store.id) : [];
  const activeItem =
    storeItems.find((w) => w.id === selectedWarehouseItemId) || storeItems[0] || null;

  const [selectedItemId, setSelectedItemId] = useState<string>(activeItem?.id ?? '');
  const [insights, setInsights] = useState<WarehouseItemInsights | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedWarehouseItemId) {
      setSelectedItemId(selectedWarehouseItemId);
    } else if (!selectedItemId && storeItems[0]) {
      setSelectedItemId(storeItems[0].id);
    }
  }, [selectedWarehouseItemId, storeItems, selectedItemId]);

  const currentWarehouseItem = storeItems.find((w) => w.id === selectedItemId) || activeItem;

  const requests = useLatestRequest();
  const loadInsights = useCallback(async () => {
    if (!store || !currentWarehouseItem) {
      setLoading(false);
      requests.cancel();
      return;
    }
    const { isLatest } = requests.start();
    setLoading(true);
    setError(null);
    try {
      const raw = await warehouseApi.getItemInsights(store.id, currentWarehouseItem.id);
      if (!isLatest()) return;
      setInsights(
        normalizeWarehouseInsights(raw, {
          id: currentWarehouseItem.id,
          name: currentWarehouseItem.name,
          unit: currentWarehouseItem.unit,
        })
      );
    } catch (err) {
      if (!isLatest()) return;
      setError(getReadableErrorMessage(err, 'Ombor mahsuloti tahlilini yuklab bo‘lmadi'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [store, currentWarehouseItem]);

  useEffect(() => {
    setInsights(null);
    void loadInsights();
  }, [loadInsights]);

  if (!store) {
    return (
      <AppShell mode="stack" title="Ombor tahlili" subtitle="Do‘kon tanlanmagan">
        <EmptyStateCard
          icon="inventory_2"
          title="Do‘kon topilmadi"
          description="Ombor tahlilini ko‘rish uchun avval do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  if (!currentWarehouseItem) {
    return (
      <AppShell mode="stack" title="Ombor tahlili" subtitle={store.name}>
        <EmptyStateCard
          icon="warehouse"
          title="Ombor mahsuloti topilmadi"
          description="Avval omborga mahsulot qo‘shing yoki mavjud mahsulotni tanlang."
          actionLabel="Omborga o‘tish"
          onAction={() => navigate('warehouse', { storeId: store.id })}
        />
      </AppShell>
    );
  }

  const minStock = currentWarehouseItem.minQuantity;
  const isLowStock =
    insights !== null && insights.currentQuantity !== null && insights.currentQuantity <= minStock;

  return (
    <AppShell
      mode="stack"
      title="Ombor mahsuloti tahlili"
      subtitle={`${store.name} • ${currentWarehouseItem.name}`}
      rightAction={
        <button
          type="button"
          onClick={() =>
            navigate('warehouse-intake', {
              storeId: store.id,
              warehouseItemId: currentWarehouseItem.id,
            })
          }
          className="h-9 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary-container cursor-pointer inline-flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[16px]">add_box</span>
          <span>Kirim qilish</span>
        </button>
      }
    >
      <div className="space-y-5">
        {/* Item Switcher */}
        {storeItems.length > 1 && (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3 border border-surface-container/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <label
              htmlFor="warehouse-insight-item"
              className="text-xs font-semibold text-on-surface-variant dark:text-slate-400"
            >
              Ombor mahsulotini tanlang
            </label>
            <select
              id="warehouse-insight-item"
              value={currentWarehouseItem.id}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary"
            >
              {storeItems.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.name} ({it.quantity} {it.unit})
                </option>
              ))}
            </select>
          </div>
        )}

        {error && <ErrorRetryBanner message={error} onRetry={loadInsights} />}

        {loading && !insights ? (
          <div className="space-y-4">
            <KpiRowSkeleton count={4} />
            <ListRowSkeleton rows={3} />
          </div>
        ) : insights ? (
          <>
            {/* Status Banner */}
            {isLowStock && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-200 text-xs font-semibold">
                  <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400">
                    warning
                  </span>
                  <span>
                    Qoldiq minimal me’yordan past ({insights.currentQuantity} / {minStock}{' '}
                    {insights.unit}). Yangi kirim rejalashtirish tavsiya etiladi.
                  </span>
                </div>
              </div>
            )}

            {/* KPI Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Joriy qoldiq
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {insights.currentQuantity !== null
                    ? `${insights.currentQuantity} ${insights.unit}`
                    : `${currentWarehouseItem.quantity} ${currentWarehouseItem.unit}`}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  Minimal chegara: {minStock}{' '}
                  {insights.unit}
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  O‘rtacha tannarx
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {insights.averageCost !== null ? formatSum(insights.averageCost) : '—'}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  {insights.lastCost !== null
                    ? `Oxirgi kirim: ${formatSum(insights.lastCost)}`
                    : `1 ${insights.unit} uchun`}
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Ombor qiymati
                </div>
                <div className="mt-2 text-xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {insights.stockValue !== null ? formatSum(insights.stockValue) : '—'}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  Mavjud qoldiq bahosi
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Jami sotilgan
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {insights.totals ? `${insights.totals.soldQuantity} ${insights.unit}` : '—'}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  {insights.totals
                    ? `Hisobdan chiqarilgan: ${insights.totals.writtenOffQuantity} ${insights.unit}`
                    : 'Barcha davr uchun'}
                </div>
              </div>
            </section>

            {/* Extra Metrics */}
            {(insights.totals !== null || insights.extraMetrics.length > 0) && (
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {insights.totals &&
                  [
                    {
                      label: 'Jami kirim miqdori',
                      value: `${insights.totals.receivedQuantity} ${insights.unit}`,
                    },
                    { label: 'Jami kirim summasi', value: formatSum(insights.totals.receivedAmount) },
                    ...(insights.totals.addedManuallyQuantity > 0
                      ? [
                          {
                            label: 'Qo‘lda qo‘shilgan',
                            value: `${insights.totals.addedManuallyQuantity} ${insights.unit}`,
                          },
                        ]
                      : []),
                  ].map((m) => (
                    <div
                      key={m.label}
                      className="p-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/80 dark:border-slate-800"
                    >
                      <div className="text-[11px] text-on-surface-variant dark:text-slate-400">
                        {m.label}
                      </div>
                      <div className="mt-1 text-sm font-bold text-on-surface dark:text-white tabular-nums">
                        {m.value}
                      </div>
                    </div>
                  ))}
                {insights.extraMetrics.map((m) => (
                  <div
                    key={m.label}
                    className="p-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/80 dark:border-slate-800"
                  >
                    <div className="text-[11px] text-on-surface-variant dark:text-slate-400">
                      {m.label}
                    </div>
                    <div className="mt-1 text-sm font-bold text-on-surface dark:text-white truncate">
                      {m.value}
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Linked Products & Recent Movements */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  Bog‘langan sotuv mahsulotlari
                </h3>
                {insights.linkedProducts.length === 0 ? (
                  <div className="py-8 text-center text-xs text-on-surface-variant dark:text-slate-400">
                    Ushbu ombor xomashyosiga bog‘langan menyu mahsulotlari yo‘q.
                  </div>
                ) : (
                  <div className="divide-y divide-surface-container dark:divide-slate-800">
                    {insights.linkedProducts.map((p) => (
                      <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-on-surface dark:text-white truncate">
                            {p.name}
                          </div>
                          {p.requiredQty !== null && (
                            <div className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                              Sarf: {p.requiredQty} {insights.unit} / 1 dona
                              {p.portionsLeft !== null && ` • ${p.portionsLeft} donaga yetadi`}
                            </div>
                          )}
                        </div>
                        {p.costPerUnit !== null && (
                          <span className="text-xs font-bold text-on-surface dark:text-white tabular-nums shrink-0">
                            Tannarx: {formatSum(p.costPerUnit)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  So‘nggi harakatlar tarixi
                </h3>
                {insights.recentMovements.length === 0 ? (
                  <div className="py-8 text-center text-xs text-on-surface-variant dark:text-slate-400">
                    So‘nggi kirim yoki sarf harakatlari qayd etilmagan.
                  </div>
                ) : (
                  <div className="divide-y divide-surface-container dark:divide-slate-800">
                    {insights.recentMovements.map((mv) => (
                      <div key={mv.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-on-surface dark:text-white truncate">
                            {mv.label}
                          </div>
                          <div className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                            {mv.date}
                            {mv.note ? ` • ${mv.note}` : ''}
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div
                            className={`text-sm font-bold ${
                              mv.quantity >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {mv.quantity > 0 ? `+${mv.quantity}` : mv.quantity} {insights.unit}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        ) : (
          <EmptyStateCard
            icon="analytics"
            title="Tahlil ma’lumoti topilmadi"
            description="Ushbu ombor mahsuloti bo‘yicha statistika hali shakllanmagan."
          />
        )}
      </div>
    </AppShell>
  );
};
