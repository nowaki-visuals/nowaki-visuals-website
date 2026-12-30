import type { VariantName } from '../images/process.ts';

export type Album = {
  id: string;
  slug: string;
  title: string;
  /** Event date, YYYY-MM-DD */
  date: string;
  /** e.g. Wedding, Corporate, Sport */
  category: string;
  /** Photo sets in display order, e.g. ["Ceremony", "Portraits", "Reception"] */
  sets: string[];
  coverPhotoId?: string;
  /** Last day clients and guests can download (Melbourne date), YYYY-MM-DD. Admins can always download. */
  downloadsUntil: string;
  createdAt: string;
};

export type StoredVariant = { key: string; width: number; height: number; bytes: number; contentType: string };

export type Photo = {
  id: string;
  albumId: string;
  set: string;
  /** Original filename as uploaded (used for download names and ordering) */
  filename: string;
  width: number;
  height: number;
  original: { key: string; bytes: number; contentType: string };
  variants: Record<VariantName, StoredVariant>;
  blur: string;
  createdAt: string;
};

export const keys = {
  original: (albumId: string, photoId: string, ext: string) => `albums/${albumId}/original/${photoId}.${ext}`,
  variant: (albumId: string, photoId: string, name: VariantName, ext: string) => `albums/${albumId}/${name}/${photoId}.${ext}`,
};

export function slugify(s: string) {
  return (
    s
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/['’]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'album'
  );
}

/** Short random id, safe in URLs and storage keys. */
export function newId() {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
}
