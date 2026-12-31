import React, { useCallback, useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateTime } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { storesApi, type StoreReviewsResponseDto } from '../services/storesApi';
import { percentShares } from '../utils/percentShares';

type ReviewFilter = 'all' | 'unreplied' | '5star' | 'low';
type ReviewDto = StoreReviewsResponseDto['items'][number];

const PAGE_LIMIT = 50;

function reviewQuery(filter: ReviewFilter) {
  if (filter === 'unreplied') return { has_reply: 'unreplied' as const };
  if (filter === '5star') return { rating: '5' as const };
  // Past baholar birinchi keladi, yuqorilari ekranda kesiladi.
  if (filter === 'low') return { sort: 'lowest_rating' as const };
  return {};
}

export const ReviewsScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeId = store?.id;

  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [summary, setSummary] = useState<StoreReviewsResponseDto['summary'] | null>(null);
  const [items, setItems] = useState<ReviewDto[] | null>(null);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [activeReplyId, setActiveReplyId] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    setPage(1);
    setItems(null);
  }, [storeId, filter]);

  useEffect(() => {
    if (!storeId) return;
    let active = true;
    setError(null);
    storesApi
      .getStoreReviews(storeId, { ...reviewQuery(filter), page, limit: PAGE_LIMIT })
      .then((res) => {
        if (!active) return;
        setSummary(res.summary);
        setItems((prev) => (page === 1 || !prev ? res.items : [...prev, ...res.items]));
        setHasNext(res.pagination.has_next);
      })
      .catch((err) => {
        if (active) setError(getReadableErrorMessage(err, 'Sharhlarni yuklab bo‘lmadi'));
      });
    return () => {
      active = false;
    };
  }, [storeId, filter, page, attempt]);

  if (!store) {
    return (
      <AppShell mode="stack" title="Mijozlar sharhlari">
        <EmptyStateCard
          icon="storefront"
          title="Do‘kon topilmadi"
          description="Sharhlarni ko‘rish uchun do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  const isLow = filter === 'low';
  const visible = (items ?? []).filter((r) => !isLow || r.rating <= 3);
  const canLoadMore = hasNext && (!isLow || visible.length === (items ?? []).length);
  const total = summary?.total_reviews ?? 0;
  const average = summary?.average_rating ?? store.rating;
  const starCounts = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: summary?.distribution[String(star)] ?? 0,
  }));
  const starShares = percentShares(starCounts.map((row) => row.count));
  const distribution = starCounts.map((row, i) => ({ ...row, pct: starShares[i] }));

  const handleSendReply = async (reviewId: number) => {
    const text = (replyDrafts[reviewId] || '').trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const reply = await storesApi.replyToReview(store.id, reviewId, text);
      setItems((prev) => (prev ?? []).map((r) => (r.id === reviewId ? { ...r, reply } : r)));
      setSummary((prev) => prev && { ...prev, unreplied_count: Math.max(0, prev.unreplied_count - 1) });
      setActiveReplyId(null);
      showToast('Sharhga javob yuborildi', 'reply');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Javob yuborib bo‘lmadi'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Mijozlar sharhlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
          ★ {average.toFixed(1)}
        </span>
      }
    >
      <div className="flex flex-col gap-5 pb-8">
        {/* Rating Overview Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-4 text-center md:border-r border-surface-container dark:border-slate-800 md:pr-4 space-y-1">
            <div className="text-xs font-semibold text-outline">{store.name}</div>
            <div className="text-4xl font-bold text-on-surface dark:text-white tabular-nums">
              {average.toFixed(1)}
            </div>
            <div className="text-amber-500 text-lg tracking-widest">
              {'★'.repeat(Math.round(average))}
              {'☆'.repeat(5 - Math.round(average))}
            </div>
            <div className="text-xs text-outline">Jami {summary ? total : store.reviewCount} ta baholash</div>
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
              { id: 'all', label: `Barchasi (${total})` },
              {
                id: 'unreplied',
                label: `Javobsiz (${summary?.unreplied_count ?? 0})`,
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
        {error && <ErrorRetryBanner message={error} onRetry={retry} />}
        {!items && !error && <ListRowSkeleton rows={4} />}
        {items && visible.length === 0 && !error && (
          <EmptyStateCard
            icon="reviews"
            title={filter === 'all' ? 'Hali sharh yo‘q' : 'Bu filtr bo‘yicha sharh yo‘q'}
            description="Mijozlar buyurtmani baholaganda sharhlar shu yerda chiqadi."
          />
        )}
        <div className="space-y-3">
          {visible.map((rev) => (
            <div
              key={rev.id}
              className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-on-surface dark:text-white">
                      {rev.customer?.full_name || 'Mijoz'}
                    </span>
                    <span className="text-xs font-mono text-primary font-semibold">
                      {rev.order_number}
                    </span>
                  </div>
                  <div className="text-[11px] text-outline mt-0.5">{formatDateTime(rev.created_at)}</div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-600 text-xs font-bold">
                  {'★'.repeat(rev.rating)}
                </span>
              </div>

              <p className="text-sm text-on-surface dark:text-slate-200 leading-relaxed">
                {rev.comment || <span className="text-outline">Izohsiz baho</span>}
              </p>

              {rev.reply ? (
                <div className="p-3 rounded-xl bg-secondary-container/40 dark:bg-emerald-950/30 border-l-4 border-primary space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-bold text-primary">
                    <span>Do‘kon javobi</span>
                    <span className="text-outline font-normal">{formatDateTime(rev.reply.replied_at)}</span>
                  </div>
                  <p className="text-xs text-on-surface dark:text-slate-200">{rev.reply.text}</p>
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
                      disabled={sending}
                      onClick={() => void handleSendReply(rev.id)}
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
        {canLoadMore && (
          <button
            type="button"
            onClick={() => setPage((n) => n + 1)}
            className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
          >
            Yana ko‘rsatish
          </button>
        )}
      </div>
    </AppShell>
  );
};
