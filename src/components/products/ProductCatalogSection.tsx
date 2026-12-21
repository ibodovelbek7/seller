import { BarcodeCamera } from '../BarcodeCamera';
import React, { useEffect, useMemo, useState } from 'react';
import { getReadableErrorMessage } from '../../services/apiClient';
import {
  AttributeDefinitionDto,
  AvailabilityModeDto,
  CategoryDto,
  CommissionOverrideTypeDto,
  MenuCategoryDto,
  ProductTypeDto,
  SaleUnitDto,
  SizeCategoryDto,
  TemperatureRequirementDto,
  productsApi,
} from '../../services/productsApi';
import { LegacyWarehouseItemDto } from '../../services/warehouseApi';
import {
  buildCategoryTreeIndex,
  categoryHasChildren,
  filterCategoriesForSearch,
  getCategoryAncestorPath,
  getCategoryDisplayName,
  getLevelCategories,
} from '../../utils/categoryTreeHelpers';
import {
  ProductIngredientDraft,
  ProductVariationDraft,
  filterAttributeDefinitionsForCategory,
} from '../../utils/productHelpers';
import { extractLocalizedText } from '../../utils/reportNormalizers';

interface ProductCatalogSectionProps {
  isRestaurant: boolean;
  categories: CategoryDto[];
  menuCategories: MenuCategoryDto[];
  attributeDefinitions: AttributeDefinitionDto[];
  onAttributeDefinitionsChange: (next: AttributeDefinitionDto[]) => void;
  warehouseItems: LegacyWarehouseItemDto[];
  categoryId: number | null;
  onCategoryIdChange: (id: number | null) => void;
  menuCategoryId: number | null;
  onMenuCategoryIdChange: (id: number | null) => void;
  saleUnit: SaleUnitDto;
  onSaleUnitChange: (unit: SaleUnitDto) => void;
  quantityStep: number;
  onQuantityStepChange: (step: number) => void;
  minQuantity: number;
  onMinQuantityChange: (min: number) => void;
  unitLabel: string;
  onUnitLabelChange: (val: string) => void;
  weight: string;
  onWeightChange: (val: string) => void;
  barcode: string;
  onBarcodeChange: (val: string) => void;
  mxikCode: string;
  onMxikCodeChange: (val: string) => void;
  prepTime: string;
  onPrepTimeChange: (val: string) => void;
  productType: ProductTypeDto;
  onProductTypeChange: (val: ProductTypeDto) => void;
  temperatureRequirement: TemperatureRequirementDto;
  onTemperatureRequirementChange: (val: TemperatureRequirementDto) => void;
  sizeCategory: SizeCategoryDto;
  onSizeCategoryChange: (val: SizeCategoryDto) => void;
  isFragile: boolean;
  onIsFragileChange: (val: boolean) => void;
  requiresDrinkHolder: boolean;
  onRequiresDrinkHolderChange: (val: boolean) => void;
  maxDeliveryTime: string;
  onMaxDeliveryTimeChange: (val: string) => void;
  availabilityMode: AvailabilityModeDto;
  onAvailabilityModeChange: (val: AvailabilityModeDto) => void;
  preorderLeadTime: string;
  onPreorderLeadTimeChange: (val: string) => void;
  availableFrom: string;
  onAvailableFromChange: (val: string) => void;
  availabilityNoteUz: string;
  onAvailabilityNoteUzChange: (val: string) => void;
  commissionType: CommissionOverrideTypeDto;
  onCommissionTypeChange: (val: CommissionOverrideTypeDto) => void;
  commissionValue: string;
  onCommissionValueChange: (val: string) => void;
  selectedAttributeTermIds: number[];
  onSelectedAttributeTermIdsChange: (ids: number[]) => void;
  ingredients: ProductIngredientDraft[];
  onIngredientsChange: (next: ProductIngredientDraft[]) => void;
  variations: ProductVariationDraft[];
  onVariationsChange: (next: ProductVariationDraft[]) => void;
  onToggleVariationActive?: (variationId: number, nextActive: boolean) => Promise<void>;
  onLookupBarcode?: (barcode: string) => void;
  barcodeLookingUp?: boolean;
  autoWarehouseEnabled?: boolean;
  showToast: (msg: string, icon?: string) => void;
}

export const ProductCatalogSection: React.FC<ProductCatalogSectionProps> = ({
  isRestaurant,
  categories,
  menuCategories,
  attributeDefinitions,
  onAttributeDefinitionsChange,
  warehouseItems,
  categoryId,
  onCategoryIdChange,
  menuCategoryId,
  onMenuCategoryIdChange,
  saleUnit,
  onSaleUnitChange,
  quantityStep,
  onQuantityStepChange,
  minQuantity,
  onMinQuantityChange,
  unitLabel,
  onUnitLabelChange,
  weight,
  onWeightChange,
  barcode,
  onBarcodeChange,
  mxikCode,
  onMxikCodeChange,
  prepTime,
  onPrepTimeChange,
  productType,
  onProductTypeChange,
  temperatureRequirement,
  onTemperatureRequirementChange,
  sizeCategory,
  onSizeCategoryChange,
  isFragile,
  onIsFragileChange,
  requiresDrinkHolder,
  onRequiresDrinkHolderChange,
  maxDeliveryTime,
  onMaxDeliveryTimeChange,
  availabilityMode,
  onAvailabilityModeChange,
  preorderLeadTime,
  onPreorderLeadTimeChange,
  availableFrom,
  onAvailableFromChange,
  availabilityNoteUz,
  onAvailabilityNoteUzChange,
  commissionType,
  onCommissionTypeChange,
  commissionValue,
  onCommissionValueChange,
  selectedAttributeTermIds,
  onSelectedAttributeTermIdsChange,
  ingredients,
  onIngredientsChange,
  variations,
  onVariationsChange,
  onToggleVariationActive,
  onLookupBarcode,
  barcodeLookingUp,
  autoWarehouseEnabled = false,
  showToast,
}) => {
  const [cameraOpen, setCameraOpen] = useState(false);
  const [catSearch, setCatSearch] = useState('');
  const [extraCategories, setExtraCategories] = useState<CategoryDto[]>([]);
  const [browseParentIds, setBrowseParentIds] = useState<number[]>([]);
  const [drillActive, setDrillActive] = useState(false);
  const [loadingChildrenForId, setLoadingChildrenForId] = useState<number | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Quick term creation per definition
  const [newTermTargetDefId, setNewTermTargetDefId] = useState<number | null>(null);
  const [newTermNameUz, setNewTermNameUz] = useState('');
  const [creatingTerm, setCreatingTerm] = useState(false);

  // Ingredient adder
  const [selectedWarehouseId, setSelectedWarehouseId] = useState('');
  const [ingredientQty, setIngredientQty] = useState('1');

  const allCategories = useMemo(
    () => [...(Array.isArray(categories) ? categories : []), ...extraCategories],
    [categories, extraCategories]
  );

  const categoryTree = useMemo(() => buildCategoryTreeIndex(allCategories), [allCategories]);

  useEffect(() => {
    if (categoryId !== null) {
      setDrillActive(false);
    }
  }, [categoryId]);

  // If categoryId is set (e.g. EditProduct or barcode match) and missing from local list, fetch it
  useEffect(() => {
    if (!categoryId || categoryTree.byId.has(categoryId)) return;
    let cancelled = false;
    productsApi
      .getCategoryById(categoryId)
      .then((cat) => {
        if (!cancelled && cat?.id) {
          setExtraCategories((prev) =>
            prev.some((x) => x.id === cat.id) ? prev : [...prev, cat]
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [categoryId, categoryTree.byId]);

  const selectedCategory = useMemo(
    () => (categoryId ? categoryTree.byId.get(categoryId) ?? null : null),
    [categoryId, categoryTree.byId]
  );

  const selectedAncestorPath = useMemo(
    () => getCategoryAncestorPath(categoryId, categoryTree.byId),
    [categoryId, categoryTree.byId]
  );

  const activeParentId =
    browseParentIds.length > 0 ? browseParentIds[browseParentIds.length - 1] : null;

  const activeLevelItems = useMemo(
    () => getLevelCategories(activeParentId, categoryTree),
    [activeParentId, categoryTree]
  );

  const searchResults = useMemo(
    () => filterCategoriesForSearch(allCategories, catSearch),
    [allCategories, catSearch]
  );

  const browseBreadcrumbs = useMemo(
    () =>
      browseParentIds
        .map((id) => categoryTree.byId.get(id))
        .filter((c): c is CategoryDto => Boolean(c)),
    [browseParentIds, categoryTree.byId]
  );

  const isSelectingLeaf = Boolean(selectedCategory && !drillActive);

  const handleResetCategoryBrowse = () => {
    setBrowseParentIds([]);
    setDrillActive(true);
    setCatSearch('');
    onCategoryIdChange(null);
  };

  const handleJumpToParentLevel = (targetIndex: number) => {
    setBrowseParentIds((prev) => prev.slice(0, targetIndex + 1));
    setDrillActive(true);
    setCatSearch('');
    onCategoryIdChange(null);
  };

  const handleSelectCategoryNode = async (cat: CategoryDto) => {
    const localChildren = getLevelCategories(cat.id, categoryTree);
    const hasLocalChildren = localChildren.length > 0;

    if (hasLocalChildren) {
      const pathNodes = getCategoryAncestorPath(cat.id, categoryTree.byId);
      setBrowseParentIds(pathNodes.length > 0 ? pathNodes.map((n) => n.id) : [...browseParentIds, cat.id]);
      setDrillActive(true);
      setCatSearch('');
      if (categoryId !== null) onCategoryIdChange(null);
      return;
    }

    if (categoryHasChildren(cat, categoryTree.childrenByParentId) && cat.slug) {
      setLoadingChildrenForId(cat.id);
      try {
        const treeRes = await productsApi.getCategoryTreeNode(cat.slug);
        const normalizedChildren = (treeRes.children || []).map((child) => ({
          ...child,
          parent_id: child.parent_id ?? cat.id,
        }));
        const hydratedNodes: CategoryDto[] = [
          ...(treeRes.ancestors || []),
          treeRes.category || cat,
          ...normalizedChildren,
        ];
        setExtraCategories((prev) => {
          const map = new Map<number, CategoryDto>();
          prev.forEach((p) => map.set(p.id, p));
          hydratedNodes.forEach((n) => {
            if (n && n.id) map.set(n.id, { ...(map.get(n.id) || {}), ...n });
          });
          return Array.from(map.values());
        });

        if (normalizedChildren.length > 0) {
          const pathIds = [
            ...(treeRes.ancestors || []).map((a) => a.id),
            (treeRes.category || cat).id,
          ];
          setBrowseParentIds(pathIds);
          setDrillActive(true);
          setCatSearch('');
          if (categoryId !== null) onCategoryIdChange(null);
          return;
        }
      } catch {
        // Fall back to selecting this node as leaf if tree fetch fails
      } finally {
        setLoadingChildrenForId(null);
      }
    }

    // Leaf category without children -> select as final category_id
    const fullPath = getCategoryAncestorPath(cat.id, categoryTree.byId);
    setBrowseParentIds(fullPath.slice(0, -1).map((n) => n.id));
    setDrillActive(false);
    setCatSearch('');
    onCategoryIdChange(cat.id);
  };

  const productAttrDefs = useMemo(
    () => filterAttributeDefinitionsForCategory(attributeDefinitions, categoryId, 'product'),
    [attributeDefinitions, categoryId]
  );

  const variationAttrDefs = useMemo(
    () => filterAttributeDefinitionsForCategory(attributeDefinitions, categoryId, 'variation'),
    [attributeDefinitions, categoryId]
  );

  const toggleTermId = (termId: number) => {
    if (selectedAttributeTermIds.includes(termId)) {
      onSelectedAttributeTermIdsChange(selectedAttributeTermIds.filter((id) => id !== termId));
    } else {
      onSelectedAttributeTermIdsChange([...selectedAttributeTermIds, termId]);
    }
  };

  const handleCreateQuickTerm = async (defId: number) => {
    if (!newTermNameUz.trim()) return;
    setCreatingTerm(true);
    try {
      const created = await productsApi.createAttributeTerm({
        attribute_id: defId,
        name: { uz: newTermNameUz.trim() },
      });
      onAttributeDefinitionsChange(
        attributeDefinitions.map((d) =>
          d.id === defId
            ? {
                ...d,
                terms: [
                  ...(d.terms || []),
                  { ...created, is_active: true },
                ],
              }
            : d
        )
      );
      if (!selectedAttributeTermIds.includes(created.id)) {
        onSelectedAttributeTermIdsChange([...selectedAttributeTermIds, created.id]);
      }
      setNewTermNameUz('');
      setNewTermTargetDefId(null);
      showToast('Atribut qiymati qo‘shildi', 'check_circle');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Atribut qiymatini qo‘shib bo‘lmadi'), 'error');
    } finally {
      setCreatingTerm(false);
    }
  };

  const handleAddIngredient = () => {
    const wid = Number(selectedWarehouseId);
    const qty = Number(ingredientQty);
    if (!wid || !Number.isFinite(qty) || qty <= 0) {
      showToast('Ombor mahsuloti va musbat miqdorni kiriting', 'error');
      return;
    }
    const found = warehouseItems.find((w) => w.id === wid);
    const existing = ingredients.find((i) => i.warehouse_item_id === wid);
    if (existing) {
      onIngredientsChange(
        ingredients.map((i) =>
          i.warehouse_item_id === wid ? { ...i, quantity_required: qty } : i
        )
      );
    } else {
      onIngredientsChange([
        ...ingredients,
        {
          warehouse_item_id: wid,
          name: extractLocalizedText(found?.name, `Ombor #${wid}`),
          unit: found?.unit || 'dona',
          quantity_required: qty,
        },
      ]);
    }
    setSelectedWarehouseId('');
    setIngredientQty('1');
  };

  const handleAddVariation = () => {
    onVariationsChange([
      ...variations,
      {
        price: 0,
        discount: 0,
        sku: '',
        unit: 'g',
        is_active: true,
        attribute_terms: [],
      },
    ]);
  };

  return (
    <div className="space-y-4">
      {/* Category & Menu Category + Product Type */}
      <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-4 border border-surface-container/60 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 rounded-full bg-primary" />
            <h2 className="text-base font-bold text-on-surface dark:text-white">
              Kategoriya va tur
            </h2>
          </div>
          <div className="inline-flex rounded-xl bg-surface-container-low dark:bg-slate-800 p-1 gap-1">
            {(
              [
                { key: 'normal', label: 'Oddiy mahsulot' },
                { key: 'set', label: 'SET (Kombo)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => onProductTypeChange(opt.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  productType === opt.key
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-400'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {isRestaurant && (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface dark:text-slate-200 block">
              Menyu bo‘limi (Restoran uchun) <span className="text-error">*</span>
            </label>
            <select
              value={menuCategoryId ?? ''}
              onChange={(e) =>
                onMenuCategoryIdChange(e.target.value ? Number(e.target.value) : null)
              }
              className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white border border-surface-container dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="">Menyu bo‘limini tanlang...</option>
              {menuCategories.map((mc) => (
                <option key={mc.id} value={mc.id}>
                  {extractLocalizedText(mc.name, `Bo‘lim #${mc.id}`)}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-on-surface dark:text-slate-200">
              Katalog kategoriyasi {!isRestaurant && <span className="text-error">*</span>}
            </label>
            {allCategories.length > 6 && (
              <div className="relative">
                <span className="material-symbols-outlined text-[15px] text-outline absolute left-2.5 top-1/2 -translate-y-1/2">
                  search
                </span>
                <input
                  type="search"
                  value={catSearch}
                  onChange={(e) => {
                    setCatSearch(e.target.value);
                    if (e.target.value.trim()) setDrillActive(true);
                  }}
                  placeholder="Kategoriya qidirish..."
                  className="h-8 pl-8 pr-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs border border-surface-container dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            )}
          </div>

          {/* Breadcrumb path bar */}
          <div className="flex items-center gap-1 flex-wrap text-xs bg-surface-container-low/80 dark:bg-slate-800/70 px-3 py-2 rounded-xl border border-surface-container dark:border-slate-700/70">
            <button
              type="button"
              onClick={handleResetCategoryBrowse}
              className={`font-semibold transition-colors cursor-pointer ${
                !isSelectingLeaf && browseBreadcrumbs.length === 0
                  ? 'text-primary'
                  : 'text-on-surface-variant dark:text-slate-300 hover:text-primary'
              }`}
            >
              Barchasi
            </button>
            {(isSelectingLeaf ? selectedAncestorPath : browseBreadcrumbs).map((node, idx, arr) => {
              const isLast = idx === arr.length - 1;
              const nodeTitle = getCategoryDisplayName(node);
              return (
                <React.Fragment key={node.id}>
                  <span className="material-symbols-outlined text-[14px] text-outline">
                    chevron_right
                  </span>
                  {isSelectingLeaf && isLast ? (
                    <span className="font-bold text-primary">{nodeTitle}</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleJumpToParentLevel(idx)}
                      className={`font-semibold transition-colors cursor-pointer ${
                        isLast
                          ? 'text-primary'
                          : 'text-on-surface-variant dark:text-slate-300 hover:text-primary'
                      }`}
                    >
                      {nodeTitle}
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Confirmed Leaf Category Card */}
          {isSelectingLeaf && selectedCategory ? (
            <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="material-symbols-outlined text-[20px] text-primary shrink-0">
                  check_circle
                </span>
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-primary uppercase tracking-wider">
                    Tanlangan kategoriya
                  </div>
                  <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                    {selectedAncestorPath.length > 0
                      ? selectedAncestorPath.map((n) => getCategoryDisplayName(n)).join(' › ')
                      : selectedCategory.path_name || getCategoryDisplayName(selectedCategory)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const parentIds = selectedAncestorPath.slice(0, -1).map((n) => n.id);
                    setBrowseParentIds(parentIds);
                    setDrillActive(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-surface-container-lowest dark:bg-slate-800 text-xs font-semibold text-primary border border-primary/20 hover:bg-primary/5 cursor-pointer"
                >
                  O‘zgartirish
                </button>
              </div>
            </div>
          ) : (
            /* Hierarchical Drill-Down Level Browser */
            <div className="rounded-xl border border-surface-container dark:border-slate-700 bg-surface-container-low/40 dark:bg-slate-800/40 overflow-hidden">
              <div className="px-3 py-2 bg-surface-container-low dark:bg-slate-800 border-b border-surface-container dark:border-slate-700 flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-on-surface-variant dark:text-slate-300">
                  {catSearch.trim()
                    ? `Qidiruv natijalari (${searchResults.length})`
                    : browseBreadcrumbs.length === 0
                    ? '1-bosqich: Asosiy kategoriyani tanlang'
                    : `${browseBreadcrumbs.length + 1}-bosqich: "${getCategoryDisplayName(
                        browseBreadcrumbs[browseBreadcrumbs.length - 1]
                      )}" bo‘limlari`}
                </span>
                {browseBreadcrumbs.length > 0 && !catSearch.trim() && (
                  <button
                    type="button"
                    onClick={() =>
                      handleJumpToParentLevel(browseBreadcrumbs.length - 2)
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[14px]">arrow_back</span>
                    <span>Orqaga</span>
                  </button>
                )}
              </div>

              {(catSearch.trim() ? searchResults : activeLevelItems).length === 0 ? (
                <div className="p-4 text-center text-xs text-outline dark:text-slate-400">
                  {allCategories.length === 0
                    ? 'Kategoriyalar yuklanmoqda yoki topilmadi...'
                    : 'Mos kategoriya topilmadi'}
                </div>
              ) : (
                <div className="max-h-64 overflow-y-auto divide-y divide-surface-container/60 dark:divide-slate-700/60">
                  {(catSearch.trim() ? searchResults : activeLevelItems).map((cat) => {
                    const hasChildren = categoryHasChildren(
                      cat,
                      categoryTree.childrenByParentId
                    );
                    const childCount =
                      categoryTree.childrenByParentId.get(cat.id)?.length ??
                      cat.child_count ??
                      0;
                    const isLoadingThis = loadingChildrenForId === cat.id;
                    const displayTitle = getCategoryDisplayName(cat);

                    return (
                      <button
                        key={cat.id}
                        type="button"
                        disabled={loadingChildrenForId !== null}
                        onClick={() => void handleSelectCategoryNode(cat)}
                        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-surface-container-lowest dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`material-symbols-outlined text-[18px] shrink-0 ${
                              hasChildren ? 'text-amber-600' : 'text-primary'
                            }`}
                          >
                            {hasChildren ? 'folder' : 'label'}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-on-surface dark:text-white truncate">
                              {displayTitle}
                            </div>
                            {catSearch.trim() && cat.path_name && (
                              <div className="text-[11px] text-outline dark:text-slate-400 truncate">
                                {cat.path_name}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isLoadingThis ? (
                            <span className="material-symbols-outlined text-[16px] text-primary animate-spin">
                              progress_activity
                            </span>
                          ) : hasChildren ? (
                            <>
                              {childCount > 0 && (
                                <span className="text-[11px] font-semibold text-outline dark:text-slate-400">
                                  {childCount} ta
                                </span>
                              )}
                              <span className="material-symbols-outlined text-[18px] text-outline">
                                chevron_right
                              </span>
                            </>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[11px] font-bold">
                              Tanlash
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <p className="text-[11px] text-outline dark:text-slate-400">
            {activeParentId !== null && !isSelectingLeaf
              ? 'Ichki (child) bo‘limlardan oxirgisigacha kirib yakuniy kategoriyani tanlang.'
              : 'Avval asosiy kategoriyani, agar ichki bo‘limlari bo‘lsa oxirgi kategoriyagacha tanlab boring.'}
          </p>
        </div>

        {!isRestaurant && menuCategories.length > 0 && (
          <details className="text-xs">
            <summary className="cursor-pointer font-semibold text-primary">
              Qo‘shimcha menyu bo‘limini bog‘lash (ixtiyoriy)
            </summary>
            <div className="mt-2">
              <select
                value={menuCategoryId ?? ''}
                onChange={(e) =>
                  onMenuCategoryIdChange(e.target.value ? Number(e.target.value) : null)
                }
                className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs text-on-surface dark:text-white"
              >
                <option value="">Bog‘lanmagan</option>
                {menuCategories.map((mc) => (
                  <option key={mc.id} value={mc.id}>
                    {extractLocalizedText(mc.name, `Bo‘lim #${mc.id}`)}
                  </option>
                ))}
              </select>
            </div>
          </details>
        )}
      </section>

      {/* Sale Unit, Step, Min Qty & Barcode / MXIK */}
      <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-4 border border-surface-container/60 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="w-2 h-4 rounded-full bg-primary" />
          <h2 className="text-base font-bold text-on-surface dark:text-white">
            Sotuv birligi, shtrix-kod va MXIK
          </h2>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { key: 'piece', label: 'Dona (piece)' },
              { key: 'kg', label: 'Kilogramm (kg)' },
              { key: 'liter', label: 'Litr (liter)' },
            ] as const
          ).map((u) => (
            <button
              key={u.key}
              type="button"
              onClick={() => {
                onSaleUnitChange(u.key);
                if (u.key === 'piece') {
                  onQuantityStepChange(1);
                  onMinQuantityChange(Math.max(1, Math.round(minQuantity || 1)));
                } else {
                  if (quantityStep === 1) onQuantityStepChange(0.5);
                  if (minQuantity >= 1) onMinQuantityChange(0.5);
                }
              }}
              className={`h-10 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                saleUnit === u.key
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              {u.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="text-[11px] font-semibold text-outline block mb-1">
              Sotuv qadami
            </label>
            <input
              type="number"
              step={saleUnit === 'piece' ? 1 : 0.1}
              min={saleUnit === 'piece' ? 1 : 0.1}
              max={999}
              disabled={saleUnit === 'piece'}
              value={saleUnit === 'piece' ? 1 : quantityStep}
              onChange={(e) => onQuantityStepChange(Number(e.target.value) || 0.5)}
              className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold tabular-nums disabled:opacity-60"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-outline block mb-1">
              Minimal miqdor
            </label>
            <input
              type="number"
              step={saleUnit === 'piece' ? 1 : 0.1}
              min={saleUnit === 'piece' ? 1 : 0.1}
              max={999}
              value={minQuantity}
              onChange={(e) => onMinQuantityChange(Number(e.target.value) || 1)}
              className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold tabular-nums"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-outline block mb-1">
              Og‘irlik / hajm
            </label>
            <input
              type="number"
              min={0}
              step="any"
              value={weight}
              onChange={(e) => onWeightChange(e.target.value)}
              placeholder="250"
              className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-semibold tabular-nums"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-outline block mb-1">
              Tavsifiy birlik
            </label>
            <select
              value={unitLabel}
              onChange={(e) => onUnitLabelChange(e.target.value)}
              className="w-full h-10 px-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-semibold"
            >
              <option value="g">g</option>
              <option value="kg">kg</option>
              <option value="ml">ml</option>
              <option value="l">l</option>
              <option value="dona">dona</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-on-surface dark:text-slate-200 block mb-1">
              Shtrix-kod (Barcode)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                disabled={barcodeLookingUp}
                value={barcode}
                onChange={(e) => onBarcodeChange(e.target.value)}
                placeholder="4780000000017"
                className="min-w-0 flex-1 h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-mono"
              />
              <button type="button" aria-label="Shtrix-kodni skanerlash" disabled={barcodeLookingUp}
                onClick={() => setCameraOpen(true)} className="h-10 px-2 rounded-xl bg-primary text-on-primary">
                <span className="material-symbols-outlined">qr_code_scanner</span>
              </button>
              {cameraOpen && <BarcodeCamera onClose={() => setCameraOpen(false)} onCode={code => {
                onBarcodeChange(code);
                onLookupBarcode?.(code);
              }} />}
              {onLookupBarcode && (
                <button
                  type="button"
                  disabled={!barcode.trim() || barcodeLookingUp}
                  onClick={() => onLookupBarcode(barcode.trim())}
                  className="h-10 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {barcodeLookingUp ? 'Izlanmoqda...' : 'Masterdan topish'}
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-on-surface dark:text-slate-200 block mb-1">
              MXIK kodi (Soliq)
            </label>
            <input
              type="text"
              maxLength={255}
              value={mxikCode}
              onChange={(e) => onMxikCodeChange(e.target.value)}
              placeholder="07020000001000000"
              className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-mono"
            />
          </div>
        </div>
      </section>

      {/* Attributes */}
      {productAttrDefs.length > 0 && (
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-3 border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 rounded-full bg-primary" />
            <h2 className="text-base font-bold text-on-surface dark:text-white">
              Atributlar va xususiyatlar
            </h2>
          </div>

          <div className="space-y-3">
            {productAttrDefs.map((def) => {
              const defTitle = extractLocalizedText(def.label, def.name);
              return (
              <div
                key={def.id}
                className="p-3 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/60 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-on-surface dark:text-white">
                    {defTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewTermTargetDefId(newTermTargetDefId === def.id ? null : def.id);
                      setNewTermNameUz('');
                    }}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    + Yangi qiymat
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(def.terms || []).map((term) => {
                    const active = selectedAttributeTermIds.includes(term.id);
                    return (
                      <button
                        key={term.id}
                        type="button"
                        onClick={() => toggleTermId(term.id)}
                        className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-700'
                        }`}
                      >
                        {extractLocalizedText(term.name, `#${term.id}`)}
                      </button>
                    );
                  })}
                </div>

                {newTermTargetDefId === def.id && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={newTermNameUz}
                      onChange={(e) => setNewTermNameUz(e.target.value)}
                      placeholder={`${defTitle} qiymati...`}
                      className="flex-1 h-8 px-2.5 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-xs"
                    />
                    <button
                      type="button"
                      disabled={creatingTerm || !newTermNameUz.trim()}
                      onClick={() => void handleCreateQuickTerm(def.id)}
                      className="h-8 px-3 rounded-lg bg-primary text-on-primary text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Saqlash
                    </button>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Variations */}
      <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-3 border border-surface-container/60 dark:border-slate-800">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 rounded-full bg-primary" />
            <div>
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                Variatsiyalar (Hajm / Rang / Variant)
              </h2>
              <p className="text-xs text-outline dark:text-slate-400">
                Turli o‘lcham yoki variantlar uchun alohida narx belgilang
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAddVariation}
            className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 cursor-pointer shrink-0"
          >
            + Variatsiya
          </button>
        </div>

        {variations.length === 0 ? (
          <p className="text-xs text-outline dark:text-slate-400">
            Variatsiya qo‘shilmagan — mahsulot bitta asosiy narxda sotiladi.
          </p>
        ) : (
          <div className="space-y-3">
            {variations.map((v, idx) => (
              <div
                key={v.id ?? `new-${idx}`}
                className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70 space-y-2.5 border border-surface-container dark:border-slate-700"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-on-surface dark:text-white">
                    Variant #{idx + 1} {v.id ? `(ID: ${v.id})` : '(Yangi)'}
                  </span>
                  <div className="flex items-center gap-2">
                    {v.id && onToggleVariationActive && (
                      <button
                        type="button"
                        onClick={() => void onToggleVariationActive(v.id!, !(v.is_active ?? true))}
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold cursor-pointer ${
                          v.is_active !== false
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-surface-container text-outline'
                        }`}
                      >
                        {v.is_active !== false ? 'Faol' : 'Nofaol'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onVariationsChange(variations.filter((_, i) => i !== idx))}
                      className="text-xs text-error font-semibold hover:underline cursor-pointer"
                    >
                      O‘chirish
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-outline block mb-0.5">Narxi (so‘m)</label>
                    <input
                      type="number"
                      min={0}
                      value={v.price}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        onVariationsChange(
                          variations.map((item, i) => (i === idx ? { ...item, price: val } : item))
                        );
                      }}
                      className="w-full h-9 px-2.5 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-outline block mb-0.5">Chegirma (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={95}
                      value={v.discount ?? 0}
                      onChange={(e) => {
                        const val = Math.min(95, Math.max(0, Number(e.target.value) || 0));
                        onVariationsChange(
                          variations.map((item, i) =>
                            i === idx ? { ...item, discount: val } : item
                          )
                        );
                      }}
                      className="w-full h-9 px-2.5 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-xs font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-outline block mb-0.5">SKU</label>
                    <input
                      type="text"
                      value={v.sku ?? ''}
                      onChange={(e) =>
                        onVariationsChange(
                          variations.map((item, i) =>
                            i === idx ? { ...item, sku: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Ixtiyoriy"
                      className="w-full h-9 px-2.5 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>

                {variationAttrDefs.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-outline">
                      Variant atributlari (kamida 1 ta belgilang):
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {variationAttrDefs.flatMap((def) =>
                        (def.terms || []).map((term) => {
                          const selected = v.attribute_terms.includes(term.id);
                          return (
                            <button
                              key={`${def.id}-${term.id}`}
                              type="button"
                              onClick={() => {
                                const nextTerms = selected
                                  ? v.attribute_terms.filter((id) => id !== term.id)
                                  : [...v.attribute_terms, term.id];
                                onVariationsChange(
                                  variations.map((item, i) =>
                                    i === idx ? { ...item, attribute_terms: nextTerms } : item
                                  )
                                );
                              }}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                                selected
                                  ? 'bg-primary text-on-primary'
                                  : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant'
                              }`}
                            >
                              {extractLocalizedText(def.label, def.name)}:{' '}
                              {extractLocalizedText(term.name, `#${term.id}`)}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Warehouse Ingredients */}
      <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-3 border border-surface-container/60 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className="w-2 h-4 rounded-full bg-primary" />
          <div>
            <h2 className="text-base font-bold text-on-surface dark:text-white">
              Ombor tarkibi (Ingredientlar)
            </h2>
            <p className="text-xs text-outline dark:text-slate-400">
              Har bir sotuvda ombordan avtomatik yechiladigan xomashyo yoki tovar miqdori
            </p>
          </div>
        </div>

        {autoWarehouseEnabled && productType !== 'set' ? (
          <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70 text-xs text-on-surface-variant dark:text-slate-300">
            Yuqoridagi «Omborga ham qo‘shilsin» bo‘limi yoqilgan — mahsulot saqlanganda ombor
            elementi avtomatik bog‘lanadi. Bir nechta alohida xomashyo biriktirish uchun yuqoridagi
            avtomatik ombor tugmasini o‘chiring.
          </div>
        ) : (
          <>
            {ingredients.length > 0 && (
              <div className="space-y-1.5">
                {ingredients.map((ing) => (
                  <div
                    key={ing.warehouse_item_id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs"
                  >
                    <span className="font-semibold text-on-surface dark:text-white truncate">
                      {ing.name || `Ombor #${ing.warehouse_item_id}`}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-bold text-primary tabular-nums">
                        {ing.quantity_required} {ing.unit || ''}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onIngredientsChange(
                            ingredients.filter((x) => x.warehouse_item_id !== ing.warehouse_item_id)
                          )
                        }
                        className="text-error hover:underline cursor-pointer"
                      >
                        Olib tashlash
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {warehouseItems.length > 0 ? (
              <div className="flex flex-col sm:flex-row gap-2">
                <select
                  value={selectedWarehouseId}
                  onChange={(e) => setSelectedWarehouseId(e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs"
                >
                  <option value="">Ombor elementini tanlang...</option>
                  {warehouseItems.map((wi) => (
                    <option key={wi.id} value={wi.id}>
                      {extractLocalizedText(wi.name, `Ombor #${wi.id}`)} (qoldiq: {wi.current_quantity}{' '}
                      {wi.unit || ''})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="any"
                  min={0.001}
                  value={ingredientQty}
                  onChange={(e) => setIngredientQty(e.target.value)}
                  placeholder="Sarf miqdori"
                  className="w-28 h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleAddIngredient}
                  className="h-10 px-4 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 cursor-pointer shrink-0"
                >
                  + Qo‘shish
                </button>
              </div>
            ) : (
              <p className="text-xs text-outline dark:text-slate-400">
                Ombor elementlari topilmadi. Agar ombor bilan bog‘lanmasa mahsulot qoldig‘i cheksiz deb hisoblanadi.
              </p>
            )}
          </>
        )}
      </section>

      {/* Kitchen, Delivery & Commission Advanced Settings */}
      <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-3 border border-surface-container/60 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full flex items-center justify-between text-left cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 rounded-full bg-primary" />
            <div>
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                Yetkazish, mavjudlik va komissiya parametrlari
              </h2>
              <p className="text-xs text-outline dark:text-slate-400">
                Tayyorlash vaqti, harorat, o‘lcham, oldindan buyurtma va komissiya
              </p>
            </div>
          </div>
          <span className="material-symbols-outlined text-outline">
            {showAdvanced ? 'expand_less' : 'expand_more'}
          </span>
        </button>

        {showAdvanced && (
          <div className="space-y-4 pt-2 border-t border-surface-container dark:border-slate-800">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-outline block mb-1">
                  Tayyorlash vaqti (daq)
                </label>
                <input
                  type="number"
                  min={0}
                  value={prepTime}
                  onChange={(e) => onPrepTimeChange(e.target.value)}
                  placeholder="15"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-semibold tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-outline block mb-1">
                  Harorat talabi
                </label>
                <select
                  value={temperatureRequirement}
                  onChange={(e) =>
                    onTemperatureRequirementChange(e.target.value as TemperatureRequirementDto)
                  }
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm"
                >
                  <option value="ambient">Oddiy (ambient)</option>
                  <option value="hot">Issiq (hot)</option>
                  <option value="cold">Sovuq (cold)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-outline block mb-1">
                  O‘lcham toifasi
                </label>
                <select
                  value={sizeCategory}
                  onChange={(e) => onSizeCategoryChange(e.target.value as SizeCategoryDto)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm"
                >
                  <option value="small">Kichik (small)</option>
                  <option value="medium">O‘rtacha (medium)</option>
                  <option value="large">Katta (large)</option>
                  <option value="bulky">Katta hajmli (bulky)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 cursor-pointer text-xs font-semibold">
                <span>Mo‘rt mahsulot (is_fragile)</span>
                <input
                  type="checkbox"
                  checked={isFragile}
                  onChange={(e) => onIsFragileChange(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
              </label>

              <label className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 cursor-pointer text-xs font-semibold">
                <span>Stakan ushlagich kerak (requires_drink_holder)</span>
                <input
                  type="checkbox"
                  checked={requiresDrinkHolder}
                  onChange={(e) => onRequiresDrinkHolderChange(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-outline block mb-1">
                  Mavjudlik rejimi
                </label>
                <select
                  value={availabilityMode}
                  onChange={(e) =>
                    onAvailabilityModeChange(e.target.value as AvailabilityModeDto)
                  }
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm"
                >
                  <option value="ready">Tayyor (ready)</option>
                  <option value="preorder">Oldindan buyurtma (preorder)</option>
                  <option value="scheduled">Jadval bo‘yicha (scheduled)</option>
                  <option value="unavailable">Mavjud emas (unavailable)</option>
                </select>
              </div>

              {availabilityMode === 'preorder' && (
                <div>
                  <label className="text-xs font-semibold text-outline block mb-1">
                    Oldindan tayyorlash (soat)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={preorderLeadTime}
                    onChange={(e) => onPreorderLeadTimeChange(e.target.value)}
                    placeholder="2"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm tabular-nums"
                  />
                </div>
              )}

              {availabilityMode === 'scheduled' && (
                <div>
                  <label className="text-xs font-semibold text-outline block mb-1">
                    Qachondan ochiq (ISO sana-vaqt)
                  </label>
                  <input
                    type="datetime-local"
                    value={availableFrom}
                    onChange={(e) => onAvailableFromChange(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-outline block mb-1">
                  Max yetkazish vaqti (daq)
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxDeliveryTime}
                  onChange={(e) => onMaxDeliveryTimeChange(e.target.value)}
                  placeholder="45"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm tabular-nums"
                />
              </div>
            </div>

            {availabilityMode !== 'ready' && (
              <div>
                <label className="text-xs font-semibold text-outline block mb-1">
                  Mavjudlik izohi (O‘zbekcha)
                </label>
                <input
                  type="text"
                  value={availabilityNoteUz}
                  onChange={(e) => onAvailabilityNoteUzChange(e.target.value)}
                  placeholder="Masalan: Faqat dam olish kunlari"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-outline block mb-1">
                  Komissiya sozlamasi
                </label>
                <select
                  value={commissionType}
                  onChange={(e) =>
                    onCommissionTypeChange(e.target.value as CommissionOverrideTypeDto)
                  }
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm"
                >
                  <option value="inherit">Do‘konnikini meros olish (inherit)</option>
                  <option value="percent">Foiz (%) belgilash</option>
                  <option value="fixed">Fiks summa (so‘m)</option>
                </select>
              </div>
              {(commissionType === 'percent' || commissionType === 'fixed') && (
                <div>
                  <label className="text-xs font-semibold text-outline block mb-1">
                    {commissionType === 'percent' ? 'Komissiya (%)' : 'Komissiya (so‘m)'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={commissionType === 'percent' ? 100 : undefined}
                    step="any"
                    value={commissionValue}
                    onChange={(e) => onCommissionValueChange(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold tabular-nums"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
