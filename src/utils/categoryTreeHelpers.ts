import type { CategoryDto } from '../services/productsApi';
import { extractLocalizedText } from './reportNormalizers';

export interface CategoryTreeIndex {
  byId: Map<number, CategoryDto>;
  childrenByParentId: Map<number | null, CategoryDto[]>;
  roots: CategoryDto[];
}

export function getCategoryDisplayName(cat: CategoryDto, fallbackPrefix = 'Kategoriya'): string {
  return (
    extractLocalizedText(cat.raw_name ?? cat.name, '') ||
    extractLocalizedText(cat.name, '') ||
    `${fallbackPrefix} #${cat.id}`
  );
}

export function buildCategoryTreeIndex(categories: CategoryDto[]): CategoryTreeIndex {
  const byId = new Map<number, CategoryDto>();
  for (const raw of Array.isArray(categories) ? categories : []) {
    if (!raw || typeof raw.id !== 'number' || raw.id <= 0) continue;
    const prev = byId.get(raw.id);
    // Prefer richer node metadata if duplicate IDs arrive from flat + tree endpoints
    byId.set(raw.id, prev ? { ...prev, ...raw } : raw);
  }

  const childrenByParentId = new Map<number | null, CategoryDto[]>();
  const allNodes = Array.from(byId.values());

  for (const node of allNodes) {
    const parentKey =
      node.parent_id !== undefined && node.parent_id !== null && node.parent_id > 0
        ? node.parent_id
        : null;
    const bucket = childrenByParentId.get(parentKey) ?? [];
    bucket.push(node);
    childrenByParentId.set(parentKey, bucket);
  }

  const sortBucket = (items: CategoryDto[]) =>
    items.sort((a, b) =>
      getCategoryDisplayName(a).localeCompare(getCategoryDisplayName(b), 'uz')
    );

  childrenByParentId.forEach((bucket) => sortBucket(bucket));

  // Root nodes are parent_id === null, plus fallback top-level nodes whose parent isn't in byId
  const explicitRoots = childrenByParentId.get(null) ?? [];
  let roots = explicitRoots;
  if (explicitRoots.length === 0 && allNodes.length > 0) {
    roots = sortBucket(
      allNodes.filter(
        (n) => n.parent_id === null || n.parent_id === undefined || !byId.has(n.parent_id)
      )
    );
  }

  return {
    byId,
    childrenByParentId,
    roots,
  };
}

export function categoryHasChildren(
  cat: CategoryDto,
  childrenByParentId: Map<number | null, CategoryDto[]>
): boolean {
  const localChildren = childrenByParentId.get(cat.id);
  if (localChildren && localChildren.length > 0) return true;
  if (cat.is_has_child === true) return true;
  if (typeof cat.child_count === 'number' && cat.child_count > 0) return true;
  return false;
}

export function getCategoryAncestorPath(
  categoryId: number | null | undefined,
  byId: Map<number, CategoryDto>
): CategoryDto[] {
  if (!categoryId || !byId.has(categoryId)) return [];
  const path: CategoryDto[] = [];
  const visited = new Set<number>();
  let current: CategoryDto | undefined = byId.get(categoryId);
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    path.unshift(current);
    if (
      current.parent_id !== undefined &&
      current.parent_id !== null &&
      current.parent_id > 0 &&
      byId.has(current.parent_id)
    ) {
      current = byId.get(current.parent_id);
    } else {
      break;
    }
  }
  return path;
}

export function getLevelCategories(
  parentId: number | null,
  tree: CategoryTreeIndex
): CategoryDto[] {
  if (parentId === null) {
    return tree.roots;
  }
  return tree.childrenByParentId.get(parentId) ?? [];
}

export function filterCategoriesForSearch(
  categories: CategoryDto[],
  query: string
): CategoryDto[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return categories
    .filter((cat) => {
      const name = getCategoryDisplayName(cat).toLowerCase();
      const path = (cat.path_name || '').toLowerCase();
      return name.includes(q) || path.includes(q);
    })
    .slice(0, 40);
}
