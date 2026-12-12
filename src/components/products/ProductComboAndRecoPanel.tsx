import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatSum } from '../../data/seedData';
import { getReadableErrorMessage, resolveMediaUrl } from '../../services/apiClient';
import {
  ProductModerationDetailDto,
  ProductRecommendationDto,
  SelectionGroupDto,
  productsApi,
} from '../../services/productsApi';
import { extractLocalizedText } from '../../utils/reportNormalizers';
import { getModerationBadgeMeta } from '../../utils/productHelpers';
import { SafeImage } from '../SafeImage';

interface ProductComboAndRecoPanelProps {
  storeId: string;
  productId: number;
  productType: 'normal' | 'set';
  moderationStatus?: string;
  rejectionReason?: string | null;
}

export const ProductComboAndRecoPanel: React.FC<ProductComboAndRecoPanelProps> = ({
  storeId,
  productId,
  productType,
  moderationStatus,
  rejectionReason,
}) => {
  const { products, showToast } = useApp();
  const storeProducts = products.filter(
    (p) => p.storeId === storeId && Number(p.id) !== productId && p.isActive
  );

  // Moderation detail
  const [modDetail, setModDetail] = useState<ProductModerationDetailDto | null>(null);

  // Recommendations ("Birga olinadi")
  const [recos, setRecos] = useState<ProductRecommendationDto[]>([]);
  const [recoLoading, setRecoLoading] = useState(false);
  const [selectedRecoProdId, setSelectedRecoProdId] = useState<string>('');
  const [recoBidirectional, setRecoBidirectional] = useState(false);
  const [recoBusy, setRecoBusy] = useState(false);

  // SET Selection Groups
  const [groups, setGroups] = useState<SelectionGroupDto[]>([]);
  const [groupsLoading, setGroupsLoading] = useState(false);
  const [newGroupNameUz, setNewGroupNameUz] = useState('');
  const [newGroupRequired, setNewGroupRequired] = useState(true);
  const [newGroupMin, setNewGroupMin] = useState(1);
  const [newGroupMax, setNewGroupMax] = useState(1);
  const [groupBusy, setGroupBusy] = useState(false);

  // Option creator per group
  const [optionTargetGroupId, setOptionTargetGroupId] = useState<number | null>(null);
  const [optionProdId, setOptionProdId] = useState<string>('');
  const [optionQty, setOptionQty] = useState(1);
  const [optionExtraPrice, setOptionExtraPrice] = useState(0);
  const [optionBusy, setOptionBusy] = useState(false);

  const loadPanels = useCallback(async () => {
    setRecoLoading(true);
    try {
      const list = await productsApi.getRecommendations(productId, 20);
      setRecos(Array.isArray(list) ? list : []);
    } catch {
      setRecos([]);
    } finally {
      setRecoLoading(false);
    }

    try {
      const mod = await productsApi.getModerationDetail(storeId, productId);
      setModDetail(mod);
    } catch {
      setModDetail(null);
    }

    if (productType === 'set') {
      setGroupsLoading(true);
      try {
        const g = await productsApi.getSelectionGroups(productId);
        setGroups(Array.isArray(g) ? g : []);
      } catch {
        setGroups([]);
      } finally {
        setGroupsLoading(false);
      }
    }
  }, [storeId, productId, productType]);

  useEffect(() => {
    void loadPanels();
  }, [loadPanels]);

  const handleAddReco = async () => {
    const targetId = Number(selectedRecoProdId);
    if (!targetId) {
      showToast('Tavsiya qilinadigan mahsulotni tanlang', 'error');
      return;
    }
    setRecoBusy(true);
    try {
      const created = await productsApi.addRecommendation(productId, {
        recommended_product_id: targetId,
        is_bidirectional: recoBidirectional,
      });
      setRecos((prev) => [...prev, created]);
      setSelectedRecoProdId('');
      showToast('Tavsiya mahsuloti qo‘shildi', 'check_circle');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Tavsiya qo‘shib bo‘lmadi'), 'error');
    } finally {
      setRecoBusy(false);
    }
  };

  const handleDeleteReco = async (recId: number) => {
    try {
      await productsApi.deleteRecommendation(productId, recId);
      setRecos((prev) => prev.filter((r) => r.id !== recId));
      showToast('Tavsiya o‘chirildi', 'delete');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Tavsiyani o‘chirib bo‘lmadi'), 'error');
    }
  };

  const handleCreateGroup = async () => {
    if (!newGroupNameUz.trim()) {
      showToast('Tanlov guruhi nomini kiriting', 'error');
      return;
    }
    if (newGroupMax < newGroupMin) {
      showToast('Maksimal tanlov minimaldan kichik bo‘lmasin', 'error');
      return;
    }
    setGroupBusy(true);
    try {
      const created = await productsApi.createSelectionGroup(productId, {
        name: { uz: newGroupNameUz.trim() },
        required: newGroupRequired,
        min_selection: Math.max(0, newGroupMin),
        max_selection: Math.max(newGroupMin, newGroupMax),
        display_order: groups.length,
      });
      setGroups((prev) => [...prev, { ...created, options: created.options || [] }]);
      setNewGroupNameUz('');
      showToast('Kombo tanlov guruhi qo‘shildi', 'check_circle');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Tanlov guruhi yaratib bo‘lmadi'), 'error');
    } finally {
      setGroupBusy(false);
    }
  };

  const handleDeleteGroup = async (groupId: number) => {
    try {
      await productsApi.deleteSelectionGroup(groupId);
      setGroups((prev) => prev.filter((g) => g.id !== groupId));
      showToast('Tanlov guruhi o‘chirildi', 'delete');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Guruhni o‘chirib bo‘lmadi'), 'error');
    }
  };

  const handleAddOption = async (groupId: number) => {
    const pid = Number(optionProdId);
    if (!pid) {
      showToast('Variant uchun mahsulotni tanlang', 'error');
      return;
    }
    setOptionBusy(true);
    try {
      const opt = await productsApi.addSelectionOption(groupId, {
        product_id: pid,
        quantity: Math.max(1, optionQty),
        extra_price: Math.max(0, optionExtraPrice),
      });
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId ? { ...g, options: [...(g.options || []), opt] } : g
        )
      );
      setOptionTargetGroupId(null);
      setOptionProdId('');
      setOptionQty(1);
      setOptionExtraPrice(0);
      showToast('Kombo varianti qo‘shildi', 'check_circle');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Variant qo‘shib bo‘lmadi'), 'error');
    } finally {
      setOptionBusy(false);
    }
  };

  const handleDeleteOption = async (groupId: number, optionId: number) => {
    try {
      await productsApi.deleteSelectionOption(optionId);
      setGroups((prev) =>
        prev.map((g) =>
          g.id === groupId
            ? { ...g, options: (g.options || []).filter((o) => o.id !== optionId) }
            : g
        )
      );
      showToast('Variant o‘chirildi', 'delete');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Variantni o‘chirib bo‘lmadi'), 'error');
    }
  };

  const badge = getModerationBadgeMeta(modDetail?.status || moderationStatus);
  const badgeClasses =
    badge.tone === 'emerald'
      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
      : badge.tone === 'amber'
      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
      : badge.tone === 'red'
      ? 'bg-error-container text-on-error-container'
      : 'bg-surface-container text-outline';

  return (
    <div className="space-y-4">
      {/* Moderation Status & Changes */}
      {(moderationStatus || modDetail) && (
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-3 border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">verified</span>
              <h2 className="text-base font-semibold text-on-surface dark:text-white">
                Moderatsiya holati
              </h2>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${badgeClasses}`}>
              {badge.label}
            </span>
          </div>

          {(modDetail?.rejection_reason || rejectionReason) && (
            <div className="p-3 rounded-xl bg-error-container/60 text-on-error-container text-xs font-medium">
              Rad etish sababi: {modDetail?.rejection_reason || rejectionReason}
            </div>
          )}

          {Array.isArray(modDetail?.changes) && modDetail.changes.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <div className="text-xs font-semibold text-outline dark:text-slate-400">
                Tekshiruvdagi o‘zgarishlar:
              </div>
              <div className="space-y-1">
                {modDetail.changes.map((c, idx) => {
                  const fmtVal = (val: unknown) =>
                    val === null || val === undefined
                      ? '—'
                      : typeof val === 'object'
                      ? extractLocalizedText(val, JSON.stringify(val))
                      : String(val);
                  return (
                    <div
                      key={`${c.field}-${idx}`}
                      className="flex items-center justify-between text-xs p-2 rounded-lg bg-surface-container-low dark:bg-slate-800"
                    >
                      <span className="font-semibold text-on-surface dark:text-slate-200">
                        {extractLocalizedText(c.label, c.field)}
                      </span>
                      <span className="text-outline truncate max-w-[60%]">
                        {fmtVal(c.before)} → {fmtVal(c.after)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* SET (Combo) Selection Groups */}
      {productType === 'set' && (
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-4 border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">bento</span>
              <div>
                <h2 className="text-base font-semibold text-on-surface dark:text-white">
                  SET (Kombo) tanlov guruhlari
                </h2>
                <p className="text-xs text-outline dark:text-slate-400">
                  Mijoz kombo ichida tanlaydigan ichimlik, sous yoki garnir guruhlari
                </p>
              </div>
            </div>
            {groupsLoading && <span className="text-xs text-primary font-semibold">Yuklanmoqda...</span>}
          </div>

          {groups.length > 0 && (
            <div className="space-y-3">
              {groups.map((grp) => (
                <div
                  key={grp.id}
                  className="rounded-xl border border-surface-container dark:border-slate-800 bg-surface-container-low/50 dark:bg-slate-800/50 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-on-surface dark:text-white">
                        {extractLocalizedText(grp.name, 'Guruh')}
                      </div>
                      <div className="text-[11px] text-outline dark:text-slate-400">
                        {grp.required ? 'Majburiy' : 'Ixtiyoriy'} · Min: {grp.min_selection} / Max:{' '}
                        {grp.max_selection}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setOptionTargetGroupId(optionTargetGroupId === grp.id ? null : grp.id)
                        }
                        className="h-8 px-2.5 rounded-lg bg-primary/10 text-primary text-xs font-bold cursor-pointer"
                      >
                        + Variant
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteGroup(grp.id)}
                        className="w-8 h-8 rounded-lg bg-error-container/60 text-error flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                      </button>
                    </div>
                  </div>

                  {/* Options inside group */}
                  {(grp.options || []).length > 0 && (
                    <div className="space-y-1.5">
                      {(grp.options || []).map((opt) => (
                        <div
                          key={opt.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <SafeImage
                              src={resolveMediaUrl(opt.image_url)}
                              alt={extractLocalizedText(opt.product_name, 'Variant')}
                              className="w-7 h-7 rounded object-cover bg-surface-container shrink-0"
                            />
                            <span className="font-semibold text-on-surface dark:text-white truncate">
                              {extractLocalizedText(opt.product_name, `Mahsulot #${opt.product_id}`)}
                            </span>
                            <span className="text-outline shrink-0">×{opt.quantity}</span>
                            {opt.extra_price > 0 && (
                              <span className="text-primary font-bold shrink-0">
                                +{formatSum(opt.extra_price)} so‘m
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleDeleteOption(grp.id, opt.id)}
                            className="text-error hover:underline shrink-0 cursor-pointer"
                          >
                            O‘chirish
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {optionTargetGroupId === grp.id && (
                    <div className="p-2.5 rounded-lg bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-700 grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <select
                        value={optionProdId}
                        onChange={(e) => setOptionProdId(e.target.value)}
                        className="sm:col-span-2 h-9 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-medium"
                      >
                        <option value="">Do‘kon mahsulotini tanlang...</option>
                        {storeProducts.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.name.uz} ({formatSum(sp.price)} so‘m)
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={1}
                        value={optionQty}
                        onChange={(e) => setOptionQty(Math.max(1, Number(e.target.value) || 1))}
                        placeholder="Soni"
                        className="h-9 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-semibold tabular-nums"
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={optionExtraPrice}
                          onChange={(e) => setOptionExtraPrice(Math.max(0, Number(e.target.value) || 0))}
                          placeholder="+Narx"
                          className="w-full h-9 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-semibold tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={optionBusy}
                          onClick={() => void handleAddOption(grp.id)}
                          className="h-9 px-3 rounded-lg bg-primary text-on-primary text-xs font-bold shrink-0 cursor-pointer"
                        >
                          Qo‘shish
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* New Group Form */}
          <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70 space-y-2.5">
            <div className="text-xs font-bold text-on-surface dark:text-white">
              Yangi tanlov guruhi qo‘shish
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                type="text"
                value={newGroupNameUz}
                onChange={(e) => setNewGroupNameUz(e.target.value)}
                placeholder="Masalan: Ichimlik tanlang"
                className="sm:col-span-2 h-9 px-3 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-xs"
              />
              <input
                type="number"
                min={0}
                value={newGroupMin}
                onChange={(e) => setNewGroupMin(Math.max(0, Number(e.target.value) || 0))}
                placeholder="Min"
                className="h-9 px-3 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-xs tabular-nums"
              />
              <input
                type="number"
                min={1}
                value={newGroupMax}
                onChange={(e) => setNewGroupMax(Math.max(1, Number(e.target.value) || 1))}
                placeholder="Max"
                className="h-9 px-3 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-xs tabular-nums"
              />
            </div>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs text-on-surface-variant dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newGroupRequired}
                  onChange={(e) => setNewGroupRequired(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
                <span>Majburiy tanlov</span>
              </label>
              <button
                type="button"
                disabled={groupBusy}
                onClick={() => void handleCreateGroup()}
                className="h-9 px-4 rounded-lg bg-primary text-on-primary text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {groupBusy ? 'Saqlanmoqda...' : '+ Guruh qo‘shish'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* "Birga olinadi" Recommendations */}
      <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-3 border border-surface-container/60 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">recommend</span>
            <div>
              <h2 className="text-base font-semibold text-on-surface dark:text-white">
                “Birga olinadi” tavsiyalari
              </h2>
              <p className="text-xs text-outline dark:text-slate-400">
                Ushbu mahsulot bilan birga taklif qilinadigan do‘kon mahsulotlari
              </p>
            </div>
          </div>
          {recoLoading && <span className="text-xs text-primary font-semibold">Yuklanmoqda...</span>}
        </div>

        {recos.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {recos.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <SafeImage
                    src={resolveMediaUrl(r.image_url)}
                    alt={extractLocalizedText(r.name, 'Tavsiya')}
                    className="w-9 h-9 rounded-lg object-cover bg-surface-container shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                      {extractLocalizedText(r.name, `Mahsulot #${r.recommended_product_id}`)}
                    </div>
                    {r.price != null && (
                      <div className="text-[11px] text-primary font-semibold tabular-nums">
                        {formatSum(r.price)} so‘m
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteReco(r.id)}
                  className="w-7 h-7 rounded-lg text-error hover:bg-error-container/50 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          <select
            value={selectedRecoProdId}
            onChange={(e) => setSelectedRecoProdId(e.target.value)}
            className="flex-1 h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-medium text-on-surface dark:text-white"
          >
            <option value="">Tavsiya mahsulotini tanlang...</option>
            {storeProducts.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name.uz} ({formatSum(sp.price)} so‘m)
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 text-xs text-on-surface-variant dark:text-slate-300 px-2 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={recoBidirectional}
              onChange={(e) => setRecoBidirectional(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            <span>Ikki tomonlama</span>
          </label>
          <button
            type="button"
            disabled={recoBusy || !selectedRecoProdId}
            onClick={() => void handleAddReco()}
            className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 cursor-pointer shrink-0"
          >
            {recoBusy ? 'Qo‘shilmoqda...' : 'Qo‘shish'}
          </button>
        </div>
      </section>
    </div>
  );
};
