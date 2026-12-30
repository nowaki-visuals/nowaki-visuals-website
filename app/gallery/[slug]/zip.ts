// Builds "Download all" zips in the visitor's browser: each photo is fetched from storage and
// written straight into the zip, so nothing heavy runs on the server.
//
// Two ways of saving, depending on the browser:
//   - Chrome / Edge on a computer: the visitor picks where to save, and the zip streams to disk.
//     Any size works, memory use stays small.
//   - Other browsers (Safari, Firefox, phones): the zip is built in memory and saved when ready,
//     so big albums are split into parts (1 GB on computers, 300 MB on phones).
import { makeZip } from 'client-zip';
import type { DownloadLinks } from '@/lib/gallery/view';
import type { ZipEntry, ZipQuality } from '@/lib/gallery/zip-plan';

export type Progress = { files: number; totalFiles: number; bytes: number; totalBytes: number };

type SaveHandle = { createWritable(): Promise<WritableStream<Uint8Array>> };
type PickerWindow = Window & {
  showSaveFilePicker?: (o: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<SaveHandle>;
};

export function canStreamToDisk() {
  return typeof window !== 'undefined' && typeof (window as PickerWindow).showSaveFilePicker === 'function' && !matchMedia('(pointer: coarse)').matches;
}

export function partLimit() {
  // Test hook: browser checks set a tiny limit to exercise multi-part downloads on a small album.
  const override = (window as Window & { __nowakiPartLimit?: number }).__nowakiPartLimit;
  if (override) return override;
  return matchMedia('(pointer: coarse)').matches ? 300 * 1024 ** 2 : 1024 ** 3;
}

/** Must be called straight from the click (browsers only open the save dialog for a user action). */
export async function pickSaveFile(name: string): Promise<SaveHandle | null> {
  try {
    return await (window as PickerWindow).showSaveFilePicker!({ suggestedName: name, types: [{ description: 'Zip file', accept: { 'application/zip': ['.zip'] } }] });
  } catch (e) {
    if ((e as Error).name === 'AbortError') return null; // visitor closed the dialog
    throw e;
  }
}

/**
 * Signed links expire, and a big download can outlast them: ask the server for fresh ones
 * when the current set is older than 30 minutes. `url` is the gallery's downloads API.
 */
export function linkSource(url: string, initial: Record<string, DownloadLinks>, initialAt: number) {
  let links = initial;
  let at = initialAt;
  return async (id: string, quality: ZipQuality, signal: AbortSignal) => {
    if (Date.now() - at > 30 * 60 * 1000 || !links[id]) {
      const r = await fetch(url, { signal, cache: 'no-store' });
      if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error || 'Could not refresh download links. Reload the page and try again.');
      links = (await r.json()).links;
      at = Date.now();
    }
    const l = links[id];
    if (!l) throw new Error('A photo was removed from the album while downloading.');
    const link = quality === 'web' ? l.web : l.original;
    if (!link) throw new Error('This download isn’t available.');
    return link;
  };
}

type GetUrl = (id: string, quality: ZipQuality, signal: AbortSignal) => Promise<string>;

/** Zip stream for these entries, fetching one photo at a time (keeps memory and connections low). */
export function zipStream(entries: ZipEntry[], quality: ZipQuality, getUrl: GetUrl, signal: AbortSignal, onBytes: (n: number, fileDone: boolean) => void) {
  async function* files() {
    for (const e of entries) {
      signal.throwIfAborted();
      const r = await fetch(await getUrl(e.id, quality, signal), { signal });
      if (!r.ok || !r.body) throw new Error(`Could not download ${e.path} (${r.status}).`);
      const counted = r.body.pipeThrough(
        new TransformStream<Uint8Array, Uint8Array>({
          transform(chunk, ctl) {
            onBytes(chunk.byteLength, false);
            ctl.enqueue(chunk);
          },
          flush() {
            onBytes(0, true);
          },
        }),
      );
      yield { name: e.path, input: counted, lastModified: new Date() };
    }
  }
  return makeZip(files());
}

/** Save a finished in-memory zip. Called from a click so every browser allows the download. */
export function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
