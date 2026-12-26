import type { StoreMediaDto } from '../services/storesApi';
import type { GalleryPhoto } from '../types';

export const MAX_STORE_PHOTOS = 15;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** Why a chosen file cannot be used, or null when it is fine. */
export function imageFileError(file: Pick<File, 'type' | 'size'>): string | null {
  if (file.type && !file.type.startsWith('image/')) return 'Faqat rasm tanlang';
  if (file.size > MAX_IMAGE_BYTES) return 'Rasm hajmi 10 MB dan oshmasligi kerak';
  return null;
}

/** The first picture is the main one, both here and on the server. */
export function toGalleryPhotos(media: StoreMediaDto[]): GalleryPhoto[] {
  return media.map((item, index) => ({
    id: String(item.id),
    url: item.url,
    label: item.media_type === 'video' ? 'Video' : index === 0 ? 'Asosiy rasm' : `Rasm #${index + 1}`,
    isCover: index === 0,
    status: item.moderation_status,
    rejectionReason: item.rejection_reason,
  }));
}

export function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

/** The logo in use and the newer one that waits for a decision, if any. */
export function splitLogos(media: {
  logo: StoreMediaDto | null;
  pending_logo?: StoreMediaDto | null;
}): { current: StoreMediaDto | null; waiting: StoreMediaDto | null } {
  const accepted = media.logo?.moderation_status === 'approved' ? media.logo : null;
  return { current: accepted, waiting: media.pending_logo ?? (accepted ? null : media.logo) };
}
