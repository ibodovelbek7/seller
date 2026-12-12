import assert from 'node:assert/strict';
import test from 'node:test';
import type { CategoryDto } from '../services/productsApi';
import {
  buildCategoryTreeIndex,
  categoryHasChildren,
  filterCategoriesForSearch,
  getCategoryAncestorPath,
  getCategoryDisplayName,
  getLevelCategories,
} from './categoryTreeHelpers';

const SAMPLE_TREE: CategoryDto[] = [
  { id: 1, name: 'Oziq-ovqat', slug: 'oziq-ovqat', parent_id: null, is_has_child: true },
  { id: 2, name: 'Elektronika', slug: 'elektronika', parent_id: null, is_has_child: false },
  { id: 17, name: 'Ichimliklar', slug: 'ichimliklar', parent_id: 1, is_has_child: true },
  { id: 18, name: 'Shirinliklar', slug: 'shirinliklar', parent_id: 1, is_has_child: false },
  {
    id: 42,
    name: 'Gazli ichimliklar',
    path_name: 'Oziq-ovqat > Ichimliklar > Gazli ichimliklar',
    slug: 'gazli-ichimliklar',
    parent_id: 17,
    is_has_child: false,
  },
  {
    id: 43,
    name: 'Ichimlik suvi',
    path_name: 'Oziq-ovqat > Ichimliklar > Ichimlik suvi',
    slug: 'ichimlik-suvi',
    parent_id: 17,
    is_has_child: false,
  },
];

test('buildCategoryTreeIndex builds roots, children map, and detects parents vs leaves', () => {
  const tree = buildCategoryTreeIndex(SAMPLE_TREE);

  assert.deepEqual(
    tree.roots.map((c) => c.id),
    [2, 1] // Elektronika, Oziq-ovqat sorted alphabetically
  );
  assert.deepEqual(
    getLevelCategories(1, tree).map((c) => c.id),
    [17, 18]
  );
  assert.deepEqual(
    getLevelCategories(17, tree).map((c) => c.id),
    [42, 43]
  );

  assert.equal(categoryHasChildren(tree.byId.get(1)!, tree.childrenByParentId), true);
  assert.equal(categoryHasChildren(tree.byId.get(17)!, tree.childrenByParentId), true);
  assert.equal(categoryHasChildren(tree.byId.get(42)!, tree.childrenByParentId), false);
  assert.equal(categoryHasChildren(tree.byId.get(2)!, tree.childrenByParentId), false);
});

test('getCategoryAncestorPath builds full root-to-leaf path and guards against cycles', () => {
  const tree = buildCategoryTreeIndex(SAMPLE_TREE);
  const path = getCategoryAncestorPath(42, tree.byId);
  assert.deepEqual(
    path.map((c) => c.id),
    [1, 17, 42]
  );

  const cyclicTree = buildCategoryTreeIndex([
    { id: 10, name: 'A', parent_id: 11 },
    { id: 11, name: 'B', parent_id: 10 },
  ]);
  assert.equal(getCategoryAncestorPath(10, cyclicTree.byId).length, 2);
});

test('filterCategoriesForSearch matches localized name and path_name and falls back when roots lack parent_id=null', () => {
  const matches = filterCategoriesForSearch(SAMPLE_TREE, 'gazli');
  assert.equal(matches.length, 1);
  assert.equal(matches[0].id, 42);

  // Orphaned subset where parent_id=1 is absent from flat list
  const orphanTree = buildCategoryTreeIndex([
    { id: 17, name: { uz: 'Ichimliklar' }, parent_id: 1, is_has_child: true },
    { id: 42, name: 'Gazli ichimliklar', parent_id: 17, is_has_child: false },
  ]);
  assert.deepEqual(
    orphanTree.roots.map((c) => c.id),
    [17]
  );
  assert.equal(getCategoryDisplayName(orphanTree.roots[0]), 'Ichimliklar');
});
