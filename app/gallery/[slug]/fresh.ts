'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';

/**
 * Signed photo links live 1–2 hours from when the page was made (lib/storage/types.ts), so a gallery
 * left open (over lunch, overnight) would end up with broken thumbnails and expired downloads.
 * After 45 minutes the links count as stale, and the page asks the server for fresh ones
 * (router.refresh() re-renders the gallery with new links; favourites, filters and the open viewer
 * are kept). That happens when the tab is shown again, every minute while it's visible, and when
 * a photo fails to load. Refreshes are at least 20 s apart.
 */
const STALE_MS = 45 * 60 * 1000;
const MIN_GAP_MS = 20 * 1000;

export type FreshLinks = {
  /** True once the links on the page are old enough that they may stop working soon. */
  stale: () => boolean;
  /** Ask the server for fresh links (debounced). */
  refresh: () => void;
  /** For <img onError>: a photo that fails to load with stale links gets fresh ones. */
  onImgError: () => void;
};

/** `links` is the object holding the current signed links (the gallery view): a new one resets the clock. */
export function useFreshLinks(links: unknown): FreshLinks {
  const router = useRouter();
  const at = useRef(0);
  const last = useRef(0);

  useEffect(() => {
    at.current = Date.now();
  }, [links]);

  const stale = useCallback(() => at.current > 0 && Date.now() - at.current > STALE_MS, []);
  const refresh = useCallback(() => {
    if (Date.now() - last.current < MIN_GAP_MS) return;
    last.current = Date.now();
    router.refresh();
  }, [router]);
  const onImgError = useCallback(() => {
    if (stale()) refresh();
  }, [stale, refresh]);

  useEffect(() => {
    const check = () => {
      if (document.visibilityState === 'visible' && stale()) refresh();
    };
    const timer = window.setInterval(check, 60 * 1000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check); // back/forward cache
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
  }, [stale, refresh]);

  return { stale, refresh, onImgError };
}

/**
 * Click handler for a single-photo download link. While the page's links are fresh the link works
 * as is; once they are stale, a fresh link for that photo is fetched from the downloads API first,
 * so an expired link is never handed out. If that fails, the page reloads (with fresh links).
 */
export function freshDownload(fresh: FreshLinks, downloadsUrl: string, photoId: string, size: 'web' | 'original') {
  return async (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!fresh.stale()) return;
    e.preventDefault();
    fresh.refresh();
    try {
      const r = await fetch(downloadsUrl, { cache: 'no-store' });
      if (!r.ok) throw new Error(String(r.status));
      const url = ((await r.json()) as { links?: Record<string, { web?: string; original?: string }> }).links?.[photoId]?.[size];
      if (!url) throw new Error('no link');
      window.location.assign(url); // served as an attachment: downloads, the page stays
    } catch {
      window.location.reload();
    }
  };
}
