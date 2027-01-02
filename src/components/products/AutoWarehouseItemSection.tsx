import { PackPrice } from '../warehouse/PackPrice';
import React from 'react';
import { SafeImage } from '../SafeImage';
import { resolveMediaUrl } from '../../services/apiClient';
import type { WarehouseUnit } from '../../services/productsApi';
import type { LegacyWarehouseItemDto } from '../../services/warehouseApi';
import type { AutoWarehouseItemDraft } from '../../utils/productHelpers';
import { extractLocalizedText } from '../../utils/reportNormalizers';

interface AutoWarehouseItemSectionProps {
  draft: AutoWarehouseItemDraft;
  onChange: (next: AutoWarehouseItemDraft) => void;
  onUnitManualChange?: () => void;
  warehouseItems: LegacyWarehouseItemDto[];
  defaultNamePlaceholder: string;
  defaultImagePreviewUrl?: string | null;
  allowImageUpload?: boolean;
  isSetProduct?: boolean;
  compact?: boolean;
}

const WAREHOUSE_UNITS: ReadonlyArray<{ value: WarehouseUnit; label: string }> = [
  { value: 'dona', label: 'Dona' },
  { value: 'piece', label: 'Piece' },
  { value: 'kg', label: 'Kilogramm (kg)' },
  { value: 'liter', label: 'Litr (liter)' },
];

export const AutoWarehouseItemSection: React.FC<AutoWarehouseItemSectionProps> = ({
  draft,
  onChange,
  onUnitManualChange,
  warehouseItems,
  defaultNamePlaceholder,
  defaultImagePreviewUrl,
  allowImageUpload = false,
  isSetProduct = false,
  compact = false,
}) => {
  if (isSetProduct) {
    return (
      <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-outline-variant/40 dark:border-slate-800 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[19px] text-on-surface-variant dark:text-slate-400">
            inventory_2
          </span>
          <h3 className="text-sm font-bold text-on-surface dark:text-white">
            Ombor bilan avtomatik bog‘lash
          </h3>
        </div>
        <p className="text-xs text-on-surface-variant dark:text-slate-400">
          SET (kombo) mahsulotlari uchun avtomatik ombor elementi yaratilmaydi — tarkib guruhlari orqali boshqariladi.
        </p>
      </section>
    );
  }

  const numericQty = draft.quantity.trim() === '' ? 0 : Number(draft.quantity);
  const selectedExisting =
    draft.mode === 'existing' && draft.existingItemId
      ? warehouseItems.find((w) => String(w.id) === draft.existingItemId) || null
      : null;

  const resultingStock =
    draft.mode === 'existing'
      ? Number(selectedExisting?.current_quantity ?? 0) + (Number.isFinite(numericQty) ? numericQty : 0)
      : Number.isFinite(numericQty)
      ? numericQty
      : 0;

  const showZeroStockWarning =
    draft.enabled &&
    (draft.mode === 'auto' || Boolean(selectedExisting)) &&
    resultingStock <= 0;

  const effectivePreview =
    draft.customImagePreviewUrl ||
    defaultImagePreviewUrl ||
    (selectedExisting?.image_url ? resolveMediaUrl(selectedExisting.image_url) : null);

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (draft.customImagePreviewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(draft.customImagePreviewUrl);
    }
    onChange({
      ...draft,
      customImageFile: file,
      customImagePreviewUrl: URL.createObjectURL(file),
    });
    e.target.value = '';
  };

  const clearCustomImage = () => {
    if (draft.customImagePreviewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(draft.customImagePreviewUrl);
    }
    onChange({
      ...draft,
      customImageFile: null,
      customImagePreviewUrl: null,
    });
  };

  return (
    <section
      className={`bg-surface-container-lowest dark:bg-slate-900 rounded-2xl border border-outline-variant/40 dark:border-slate-800 ${
        compact ? 'p-3.5 space-y-3' : 'p-4 space-y-4'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-on-surface dark:text-white">
            Omborga ham qo‘shilsin
          </h2>
          <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
            Mahsulot bilan birga ombor elementi avtomatik yaratiladi (yoki mavjudi bog‘lanadi) va ingredient sifatida biriktiriladi.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={draft.enabled}
          aria-label="Omborga ham qo‘shilsin"
          onClick={() => onChange({ ...draft, enabled: !draft.enabled })}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
            draft.enabled ? 'bg-primary' : 'bg-surface-container-high dark:bg-slate-700'
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
              draft.enabled ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {draft.enabled && (
        <div className="space-y-3.5 pt-3 border-t border-outline-variant/30 dark:border-slate-800">
          {/* Mode selector when store already has warehouse items */}
          {warehouseItems.length > 0 && (
            <div className="inline-flex p-1 rounded-xl bg-surface-container-low dark:bg-slate-800 gap-1">
              <button
                type="button"
                onClick={() => onChange({ ...draft, mode: 'auto', existingItemId: '' })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  draft.mode === 'auto'
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-300'
                }`}
              >
                Avtomatik yaratish
              </button>
              <button
                type="button"
                onClick={() => onChange({ ...draft, mode: 'existing' })}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  draft.mode === 'existing'
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-300'
                }`}
              >
                Mavjud elementga bog‘lash
              </button>
            </div>
          )}

          {draft.mode === 'existing' ? (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-on-surface dark:text-slate-200 mb-1">
                  Ombor elementini tanlang *
                </label>
                <select
                  value={draft.existingItemId}
                  onChange={(e) => onChange({ ...draft, existingItemId: e.target.value })}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs sm:text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
                >
                  <option value="">Mavjud elementni tanlang...</option>
                  {warehouseItems.map((wi) => (
                    <option key={wi.id} value={String(wi.id)}>
                      {extractLocalizedText(wi.name, `Ombor #${wi.id}`)} — qoldiq:{' '}
                      {wi.current_quantity} {wi.unit || 'dona'}
                    </option>
                  ))}
                </select>
                {selectedExisting && (
                  <p className="mt-1.5 text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                    Mavjud qoldiq: {selectedExisting.current_quantity}{' '}
                    {selectedExisting.unit || 'dona'}
                    {selectedExisting.barcode ? ` · Shtrix-kod: ${selectedExisting.barcode}` : ''}
                    {' · '}Nomi va o‘lchov birligi saqlanib qoladi.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-on-surface dark:text-slate-200 mb-1">
                    Qo‘shiladigan miqdor
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.001"
                    value={draft.quantity}
                    onChange={(e) => onChange({ ...draft, quantity: e.target.value })}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-sm font-semibold tabular-nums text-on-surface dark:text-white focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-on-surface dark:text-slate-200 mb-1">
                    Yangi partiya tannarxi (ixtiyoriy)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={draft.price}
                    onChange={(e) => onChange({ ...draft, price: e.target.value })}
                    placeholder="Tannarx o‘zgarsa kiriting"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-sm font-semibold tabular-nums text-on-surface dark:text-white focus:outline-none focus:border-primary"
                  />
                  <PackPrice
                    unit={draft.unit === 'kg' ? 'kg' : draft.unit === 'liter' ? 'litr' : 'dona'}
                    onApply={(value) => onChange({ ...draft, price: String(value) })}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Name & Image row */}
              <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
                {allowImageUpload && (
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 shrink-0">
                      <SafeImage
                        src={effectivePreview}
                        alt={draft.name || defaultNamePlaceholder}
                        className="w-full h-full object-cover"
                        fallbackIcon="inventory_2"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-xs font-semibold text-primary hover:underline cursor-pointer">
                        <span>{draft.customImageFile ? 'Rasmni almashtirish' : 'Ombor rasmi'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleImageFileChange}
                        />
                      </label>
                      {draft.customImageFile ? (
                        <button
                          type="button"
                          onClick={clearCustomImage}
                          className="text-left text-[11px] font-semibold text-error hover:underline cursor-pointer"
                        >
                          Asosiy rasmga qaytarish
                        </button>
                      ) : (
                        <span className="text-[11px] text-on-surface-variant dark:text-slate-400">
                          Default: mahsulot rasmi
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <label className="block text-xs font-semibold text-on-surface dark:text-slate-200 mb-1">
                    Ombor elementi nomi (ixtiyoriy)
                  </label>
                  <input
                    type="text"
                    maxLength={255}
                    value={draft.name}
                    onChange={(e) => onChange({ ...draft, name: e.target.value })}
                    placeholder={defaultNamePlaceholder || 'Mahsulot nomidan avtomatik olinadi'}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs sm:text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* Quantity, Cost Price, Unit, Min Stock */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-on-surface dark:text-slate-200 mb-1">
                    Boshlang‘ich miqdor
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.001"
                    value={draft.quantity}
                    onChange={(e) => onChange({ ...draft, quantity: e.target.value })}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-sm font-semibold tabular-nums text-on-surface dark:text-white focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-on-surface dark:text-slate-200 mb-1">
                    Tannarx (1 birlik)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={draft.price}
                    onChange={(e) => onChange({ ...draft, price: e.target.value })}
                    placeholder="Noma’lum"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-sm font-semibold tabular-nums text-on-surface dark:text-white focus:outline-none focus:border-primary"
                  />
                  <PackPrice
                    unit={draft.unit === 'kg' ? 'kg' : draft.unit === 'liter' ? 'litr' : 'dona'}
                    onApply={(value) => onChange({ ...draft, price: String(value) })}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-on-surface dark:text-slate-200 mb-1">
                    O‘lchov birligi
                  </label>
                  <select
                    value={draft.unit}
                    onChange={(e) => {
                      onUnitManualChange?.();
                      onChange({ ...draft, unit: e.target.value as WarehouseUnit });
                    }}
                    className="w-full h-10 px-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs sm:text-sm font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary"
                  >
                    {WAREHOUSE_UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-on-surface dark:text-slate-200 mb-1">
                    Minimal qoldiq
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.001"
                    value={draft.minStock}
                    onChange={(e) => onChange({ ...draft, minStock: e.target.value })}
                    placeholder="0"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-sm font-semibold tabular-nums text-on-surface dark:text-white focus:outline-none focus:border-primary"
                  />
                </div>
              </div>
            </div>
          )}

          {showZeroStockWarning && (
            <div
              role="status"
              className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200"
            >
              <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                warning
              </span>
              <span>
                Miqdor 0 — mahsulot sotuvda (onlayn buyurtma va POS’da) «tugagan» ko‘rinadi, toki
                omborga kirim qilinmaguncha.
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
