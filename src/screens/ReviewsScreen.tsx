import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';

type ReviewFilter = 'all' | 'unreplied' | '5star' | 'low';

export const ReviewsScreen: React.FC = () => {
  const { stores, selectedStoreId, reviews, replyToReview } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const storeReviews = useMemo(
    () => reviews.filter((r) => r.storeId === store.id),
    [reviews, store.id]
  );

  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [activeReplyId, setActiveReplyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return storeReviews.filter((r) => {
      if (filter === 'unreplied') return !r.reply;
      if (filter === '5star') return r.rating === 5;
      if (filter === 'low') return r.rating <= 3;
      return true;
    });
  }, [storeReviews, filter]);

  const distribution = useMemo(() => {
    return [5, 4, 3, 2, 1].map((star) => {
      const count = storeReviews.filter((r) => r.rating === star).length;
      const pct = storeReviews.length > 0 ? Math.round((count / storeReviews.length) * 100) : 0;
      return { star, count, pct };
    });
  }, [storeReviews]);

  const handleSendReply = (reviewId: string) => {
    const text = (replyDrafts[reviewId] || '').trim();
    if (!text) return;
    replyToReview(reviewId, text);
    setActiveReplyId(null);
  };

  return (
    <AppShell
      mode="stack"
      title="Mijozlar Sharhlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
          ★ {store.rating}
        </span>
      }
    >
      <div className="flex flex-col gap-5 pb-8">
        {/* Rating Overview Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-4 text-center md:border-r border-surface-container dark:border-slate-800 md:pr-4 space-y-1">
            <div className="text-xs font-semibold text-outline">{store.name}</div>
            <div className="text-4xl font-bold text-on-surface dark:text-white tabular-nums">
              {store.rating}
            </div>
            <div className="text-amber-500 text-lg tracking-widest">★★★★★</div>
            <div className="text-xs text-outline">Jami {store.reviewCount} ta baholash</div>
          </div>

          <div className="md:col-span-8 space-y-2">
            {distribution.map((row) => (
              <div key={row.star} className="flex items-center gap-3 text-xs">
                <span className="w-8 font-bold text-right tabular-nums">{row.star} ★</span>
                <div className="flex-1 h-2 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-8 text-outline tabular-nums">{row.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: `Barchasi (${storeReviews.length})` },
              {
                id: 'unreplied',
                label: `Javobsiz (${storeReviews.filter((r) => !r.reply).length})`,
              },
              { id: '5star', label: '5 yulduzli' },
              { id: 'low', label: 'Diqqat talab (≤3★)' },
            ] as { id: ReviewFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant border border-surface-container dark:border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Reviews List */}
        <div className="space-y-3">
          {filtered.map((rev) => (
            <div
              key={rev.id}
              className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-on-surface dark:text-white">
                      {rev.author}
                    </span>
                    <span className="text-xs font-mono text-primary font-semibold">
                      {rev.orderNumber}
                    </span>
                  </div>
                  <div className="text-[11px] text-outline mt-0.5">{rev.dateLabel}</div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 text-xs font-bold">
                  {'★'.repeat(rev.rating)}
                </span>
              </div>

              <p className="text-sm text-on-surface dark:text-slate-200 leading-relaxed">
                {rev.comment}
              </p>

              <div className="text-[11px] text-outline bg-surface-container-low dark:bg-slate-800 px-3 py-1.5 rounded-lg">
                Buyurtma: {rev.itemsPurchased}
              </div>

              {rev.reply ? (
                <div className="p-3 rounded-xl bg-secondary-container/40 dark:bg-emerald-950/30 border-l-4 border-primary space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-primary">
                    <span>Do‘kon javobi</span>
                    <span className="text-outline font-normal">{rev.replyDateLabel}</span>
                  </div>
                  <p className="text-xs text-on-surface dark:text-slate-200">{rev.reply}</p>
                </div>
              ) : activeReplyId === rev.id ? (
                <div className="space-y-2 pt-1">
                  <textarea
                    rows={2}
                    value={replyDrafts[rev.id] || ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                    }
                    placeholder="Mijozga samimiy javob yozing..."
                    className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveReplyId(null)}
                      className="h-9 px-3 rounded-lg bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                    >
                      Bekor qilish
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSendReply(rev.id)}
                      className="h-9 px-4 rounded-lg bg-primary text-on-primary text-xs font-bold cursor-pointer"
                    >
                      Javob yuborish
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveReplyId(rev.id)}
                    className="px-3 py-1.5 rounded-xl bg-surface-container dark:bg-slate-800 hover:bg-surface-container-high text-xs font-semibold text-primary flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">reply</span>
                    <span>Javob yozish</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
};
