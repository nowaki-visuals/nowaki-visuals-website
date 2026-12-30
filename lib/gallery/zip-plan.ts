// Planning for "Download all": which files go in the zip, under what names, split into how many parts.
// Pure functions (no browser APIs) so they can be unit-tested.

export type ZipQuality = 'original' | 'web';
export type PlanPhoto = { id: string; set: string; name: string; webBytes: number; originalBytes: number };
export type ZipEntry = { id: string; path: string; bytes: number };

/** Characters that aren't allowed in file names on Windows/macOS. */
export function safeFileName(s: string) {
  return (
    s
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[.\s]+|[.\s]+$/g, '') // no leading dots (hidden / "..") or trailing dots and spaces (Windows)
      .slice(0, 120)
      .trim() || 'photos'
  );
}

/**
 * Zip entries in gallery order. `folders`: put each set in its own folder (used for the whole album).
 * Web-size files are JPEGs; duplicate names within a folder get " (2)", " (3)"...
 */
export function planEntries(photos: PlanPhoto[], quality: ZipQuality, folders: boolean): ZipEntry[] {
  const used = new Set<string>();
  return photos.map((p) => {
    const dot = p.name.lastIndexOf('.');
    const stem = safeFileName(dot > 0 ? p.name.slice(0, dot) : p.name);
    const ext = quality === 'web' ? '.jpg' : dot > 0 ? p.name.slice(dot).toLowerCase() : '.jpg';
    const dir = folders ? `${safeFileName(p.set)}/` : '';
    let path = `${dir}${stem}${ext}`;
    for (let n = 2; used.has(path.toLowerCase()); n++) path = `${dir}${stem} (${n})${ext}`;
    used.add(path.toLowerCase());
    return { id: p.id, path, bytes: quality === 'web' ? p.webBytes : p.originalBytes };
  });
}

/** Split entries into parts of at most `limit` bytes (a single larger file gets a part of its own). */
export function splitParts(entries: ZipEntry[], limit: number): ZipEntry[][] {
  const parts: ZipEntry[][] = [];
  let cur: ZipEntry[] = [];
  let size = 0;
  for (const e of entries) {
    if (cur.length && size + e.bytes > limit) {
      parts.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(e);
    size += e.bytes;
  }
  if (cur.length) parts.push(cur);
  return parts;
}

export function zipName(album: string, label: string, quality: ZipQuality, part?: { n: number; of: number }) {
  const bits = [album, label === album ? '' : label].filter(Boolean).join(' - ');
  const q = quality === 'web' ? ' (web size)' : '';
  const p = part && part.of > 1 ? ` - part ${part.n} of ${part.of}` : '';
  return `${safeFileName(bits + q + p)}.zip`;
}

export function formatBytes(n: number) {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1)} GB`;
  if (n >= 1024 ** 2) return `${Math.max(1, Math.round(n / 1024 ** 2))} MB`;
  return `${Math.max(1, Math.round(n / 1024))} KB`;
}
