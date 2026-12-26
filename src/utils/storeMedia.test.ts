import assert from 'node:assert/strict';
import test from 'node:test';
import type { StoreMediaDto } from '../services/storesApi';
import { imageFileError, MAX_IMAGE_BYTES, moveItem, splitLogos, toGalleryPhotos } from './storeMedia';

const media = (id: number, extra: Partial<StoreMediaDto> = {}): StoreMediaDto => ({
  id,
  media_type: 'image',
  url: `https://cdn/${id}.webp`,
  is_logo: false,
  display_order: 0,
  moderation_status: 'approved',
  rejection_reason: null,
  ...extra,
});

test('the first picture is the main one', () => {
  assert.deepEqual(
    toGalleryPhotos([media(4), media(2)]).map((p) => [p.id, p.isCover]),
    [['4', true], ['2', false]]
  );
});

test('only images up to 10 MB are accepted', () => {
  assert.equal(imageFileError({ type: 'image/png', size: MAX_IMAGE_BYTES }), null);
  assert.equal(imageFileError({ type: '', size: 10 }), null);
  assert.ok(imageFileError({ type: 'application/pdf', size: 10 }));
  assert.ok(imageFileError({ type: 'image/png', size: MAX_IMAGE_BYTES + 1 }));
});

test('moving outside the list changes nothing', () => {
  assert.deepEqual(moveItem([1, 2, 3], 2, 0), [3, 1, 2]);
  assert.deepEqual(moveItem([1, 2, 3], 0, 3), [1, 2, 3]);
});

test('a waiting logo is shown beside the accepted one', () => {
  const accepted = media(1);
  const waiting = media(2, { moderation_status: 'pending' });
  assert.deepEqual(splitLogos({ logo: accepted, pending_logo: waiting }), { current: accepted, waiting });
  assert.deepEqual(splitLogos({ logo: accepted }), { current: accepted, waiting: null });
  assert.deepEqual(splitLogos({ logo: waiting }), { current: null, waiting });
  assert.deepEqual(splitLogos({ logo: null }), { current: null, waiting: null });
});
