import { CreateStoreButton } from '../components/CreateStoreButton';
import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { isProductLowStock, isProductOutOfStock } from '../utils/productAnalyticsHelpers';

type StoreFilterMode = 'all' | 'revenue' | 'rating' | 'orders';

export const StoresScreen: React.FC = () => {
  const { stores, storesLoading, products, navigate } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<StoreFilterMode>('all');
  const [onlyOpen, setOnlyOpen] = useState(false);

  const filteredStores = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    let list = stores.filter((s) => {
      if (onlyOpen && s.isPaused) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });

    if (filterMode === 'revenue') {
      list = [...list].sort((a, b) => b.todayRevenue - a.todayRevenue);
    } else if (filterMode === 'rating') {
      list = [...list].sort((a, b) => b.rating - a.rating);
    } else if (filterMode === 'orders') {
      list = [...list].sort((a, b) => b.todayOrdersCount - a.todayOrdersCount);
    }
    return list;
  }, [stores, searchQuery, filterMode, onlyOpen]);

  return (
    <AppShell mode="tab" title="Mening do‘konlarim" activeTab="stores">
      <div className="flex flex-col gap-4 pb-6">
        {/* Top Banner & Aggregate Status */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm flex items-center justify-between border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[22px]">store</span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-semibold text-outline dark:text-slate-400 uppercase tracking-wider">
                Filiallar boshqaruvi
              </span>
              <h2 className="text-base font-bold text-on-surface dark:text-white truncate">
                Mening do‘konlarim
              </h2>
            </div>
          </div>
          <div className="px-3 py-1 bg-surface-container-high dark:bg-slate-800 text-primary rounded-full shrink-0 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary" />
            <span className="text-[11px] font-semibold">Jami: {stores.length} ta do‘kon</span>
          </div>
        </div>

        <CreateStoreButton />

        {/* Search and Quick Filter Bar */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline pointer-events-none">
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Do‘kon nomi yoki manzil bo‘yicha..."
              className="w-full h-12 pl-10 pr-4 bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white rounded-xl text-sm placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all shadow-xs"
            />
          </div>
          <button
            type="button"
            aria-label="Faqat ochiq do‘konlar"
            onClick={() => setOnlyOpen((v) => !v)}
            className={`w-12 h-12 shrink-0 rounded-xl flex items-center justify-center transition-colors shadow-sm cursor-pointer ${
              onlyOpen
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-slate-200 hover:bg-surface-container-high'
            }`}
            title="Faqat ochiq do‘konlarni ko‘rsatish"
          >
            <span className="material-symbols-outlined text-[22px]">tune</span>
          </button>
        </div>

        {/* Horizontal Scrollable Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          {([
            { id: 'all', label: 'Barchasi' },
            { id: 'revenue', label: 'Eng ko‘p tushum' },
            { id: 'rating', label: 'Yuqori reyting' },
            { id: 'orders', label: 'Ko‘p buyurtma' },
          ] as { id: StoreFilterMode; label: string }[]).map((pill) => {
            const active = filterMode === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterMode(pill.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-high'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Store Cards List */}
        {filteredStores.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredStores.map((store) => {
              const storeProducts = products.filter((p) => p.storeId === store.id);
              const trackedLowCount = storeProducts.filter(
                (p) => isProductLowStock(p) || (p.isStockTracked && isProductOutOfStock(p))
              ).length;
              const lowCount = Math.max(store.lowStockCount ?? 0, trackedLowCount);
              const activeCount = storeProducts.filter((p) => p.isActive).length;

              return (
                <div
                  key={store.id}
                  onClick={() => navigate('store-detail', { storeId: store.id })}
                  className="group bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm hover:shadow-md transition-all duration-200 active:scale-[0.99] flex flex-col space-y-3 cursor-pointer border border-surface-container/60 dark:border-slate-800"
                >
                  {/* Top Image & Category Meta */}
                  <div className="relative w-full h-36 rounded-lg overflow-hidden bg-surface-container-high dark:bg-slate-800">
                    <SafeImage
                      src={store.coverImage}
                      alt={store.name}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      fallbackIcon={store.categoryIcon}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur-md text-[11px] text-on-surface font-medium flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px] text-secondary">
                          {store.categoryIcon}
                        </span>
                        {store.category}
                      </span>
                    </div>
                    <div className="absolute top-2.5 right-2.5">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold flex items-center gap-1 shadow-sm ${
                          store.isPaused
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-secondary-fixed text-on-secondary-fixed'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            store.isPaused ? 'bg-amber-600' : 'bg-primary'
                          }`}
                        />
                        {store.isPaused ? 'Pauzada' : 'Ochiq'}
                      </span>
                    </div>
                    <div className="absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between text-white">
                      <div className="flex items-center gap-1 bg-black/45 backdrop-blur-sm px-2 py-0.5 rounded">
                        <span className="material-symbols-outlined material-symbols-filled text-[15px] text-yellow-300">
                          star
                        </span>
                        <span className="text-xs font-semibold tabular-nums">{store.rating}</span>
                        <span className="text-[11px] text-white/80">({store.reviewCount} sharh)</span>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] font-semibold bg-black/45 backdrop-blur-sm px-2 py-0.5 rounded">
                        <span className="material-symbols-outlined text-[14px]">
                          {store.is247 ? 'all_inclusive' : 'schedule'}
                        </span>
                        <span>{store.hoursLabel}</span>
                      </div>
                    </div>
                  </div>

                  {/* Store Title & Location */}
                  <div className="flex items-start justify-between gap-2 pt-0.5">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-bold text-on-surface dark:text-white truncate">
                        {store.name}
                      </h3>
                      <p className="text-xs text-on-surface-variant dark:text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                        <span className="material-symbols-outlined text-[15px] text-outline shrink-0">
                          location_on
                        </span>
                        <span className="truncate">{store.address}</span>
                      </p>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center text-on-surface-variant shrink-0 group-hover:bg-primary group-hover:text-on-primary transition-colors">
                      <span className="material-symbols-outlined text-[20px]">chevron_right</span>
                    </div>
                  </div>

                  {/* Key Performance Metrics Grid */}
                  <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800/80">
                    <div className="flex flex-col">
                      <span className="text-[11px] text-outline dark:text-slate-400 truncate">
                        Bugungi tushum
                      </span>
                      <span className="text-xs text-primary font-bold truncate tabular-nums">
                        {formatSum(store.todayRevenue)} so‘m
                      </span>
                    </div>
                    <div className="flex flex-col border-l border-surface-container-high dark:border-slate-700 pl-2">
                      <span className="text-[11px] text-outline dark:text-slate-400 truncate">
                        Buyurtmalar
                      </span>
                      <span className="text-xs text-on-surface dark:text-white font-semibold tabular-nums">
                        {store.todayOrdersCount} ta
                      </span>
                    </div>
                    <div className="flex flex-col border-l border-surface-container-high dark:border-slate-700 pl-2">
                      <span className="text-[11px] text-outline dark:text-slate-400 truncate">
                        Faol tovarlar
                      </span>
                      <span className="text-xs text-on-surface dark:text-white font-semibold tabular-nums">
                        {activeCount > 0 ? activeCount : store.activeProductsCount ?? 0} ta
                      </span>
                      {lowCount > 0 && (
                        <span className="text-[10px] leading-tight text-error flex items-center gap-0.5 truncate mt-0.5">
                          <span className="material-symbols-outlined text-[11px]">warning</span>
                          {lowCount} ta kam
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center bg-surface-container-lowest dark:bg-slate-900 rounded-2xl">
            <div className="w-16 h-16 rounded-full bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-outline mb-3">
              <span className="material-symbols-outlined text-[32px]">storefront</span>
            </div>
            <h4 className="text-base font-bold text-on-surface dark:text-white">
              {storesLoading && stores.length === 0 ? 'Do‘konlar yuklanmoqda...' : 'Hech qanday do‘kon topilmadi'}
            </h4>
            <p className="text-xs text-on-surface-variant dark:text-slate-400 max-w-xs mt-1">
              {stores.length ? 'Qidiruv yoki filtrlarni o‘zgartiring.' : 'Do‘konlaringiz shu yerda ko‘rinadi.'}
            </p>
          </div>
        )}

        {/* Central Administration Note */}
        <div className="bg-surface-container-low dark:bg-slate-900 rounded-xl p-4 flex items-start gap-3 border border-surface-container dark:border-slate-800">
          <span className="material-symbols-outlined text-[20px] text-secondary shrink-0 mt-0.5">
            verified_user
          </span>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-semibold text-on-surface dark:text-white">
              Do‘konni tasdiqlash
            </span>
            <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
              Yangi do‘kon ma’lumotlarini OlibKel operatorlari tekshiradi. Tasdiqlangach, mahsulot qo‘shishingiz mumkin.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
};
