'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { GalleryPhoto, GalleryView } from '@/lib/gallery/view';
import { formatBytes, planEntries, splitParts, zipName, type ZipEntry, type ZipQuality } from '@/lib/gallery/zip-plan';
import { canStreamToDisk, linkSource, partLimit, pickSaveFile, saveBlob, zipStream, type Progress } from './zip';

type Scope = { key: string; label: string; photos: GalleryPhoto[]; folders: boolean };
type Job = {
  label: string;
  quality: ZipQuality;
  status: 'running' | 'ready' | 'done' | 'error' | 'cancelled';
  mode: 'stream' | 'parts';
  parts: ZipEntry[][];
  part: number; // index of the part being built / ready
  blob?: Blob;
  error?: string;
};

const bytesOf = (ps: GalleryPhoto[], q: ZipQuality) => ps.reduce((n, p) => n + (q === 'web' ? p.download.webBytes : p.download.originalBytes), 0);

/** Shown only when the viewer may download (view.downloads is 'web' or 'full'). `downloadsUrl` refreshes links. */
export default function DownloadAll({ view, downloadsUrl, favs, currentSet }: { view: GalleryView; downloadsUrl: string; favs: Set<string>; currentSet: string | null }) {
  // Guests with a web-size link get only web size.
  const qualities: ZipQuality[] = view.downloads === 'full' ? ['original', 'web'] : ['web'];
  const [open, setOpen] = useState(false);
  const [quality, setQuality] = useState<ZipQuality>(qualities[0]);
  const [job, setJob] = useState<Job | null>(null);
  const [progress, setProgress] = useState<Progress>({ files: 0, totalFiles: 0, bytes: 0, totalBytes: 0 });
  const [streams, setStreams] = useState(true); // decided after mount (browser feature check)
  const wrap = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const prog = useRef(progress);
  const getUrl = useRef<ReturnType<typeof linkSource> | null>(null);
  const loadedAt = useRef(Date.now());
  // The page refreshes its signed links when they get old (./fresh.ts): a new view means new links.
  useEffect(() => {
    loadedAt.current = Date.now();
  }, [view]);

  useEffect(() => setStreams(canStreamToDisk()), []);

  const scopes = useMemo<Scope[]>(() => {
    const list: Scope[] = [{ key: 'all', label: 'Whole album', photos: view.photos, folders: view.sets.length > 1 }];
    for (const s of view.sets) list.push({ key: `set:${s}`, label: s, photos: view.photos.filter((p) => p.set === s), folders: false });
    const f = view.photos.filter((p) => favs.has(p.id));
    if (f.length) list.push({ key: 'favs', label: 'Favourites', photos: f, folders: false });
    return list;
  }, [view, favs]);

  // Close the menu on outside click / Esc.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // While working: show progress a few times a second, and warn before leaving the page.
  const working = job?.status === 'running';
  useEffect(() => {
    if (!working) return;
    const t = setInterval(() => setProgress({ ...prog.current }), 250);
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => {
      clearInterval(t);
      window.removeEventListener('beforeunload', warn);
      setProgress({ ...prog.current });
    };
  }, [working]);

  const onBytes = (n: number, fileDone: boolean) => {
    prog.current.bytes += n;
    if (fileDone) prog.current.files++;
  };

  const fail = (e: unknown) => {
    const cancelled = (e as Error)?.name === 'AbortError' || abort.current?.signal.aborted;
    setJob((j) => j && { ...j, status: cancelled ? 'cancelled' : 'error', error: cancelled ? undefined : (e as Error).message || 'Download failed.' });
  };

  const buildPart = async (j: Job, index: number) => {
    const ctl = (abort.current = new AbortController());
    setJob({ ...j, status: 'running', part: index, blob: undefined });
    try {
      const blob = await new Response(zipStream(j.parts[index], j.quality, getUrl.current!, ctl.signal, onBytes)).blob();
      setJob({ ...j, status: 'ready', part: index, blob });
    } catch (e) {
      fail(e);
    }
  };

  // Click handler: nothing may be awaited before the save dialog opens.
  const start = async (scope: Scope) => {
    setOpen(false);
    const q = quality;
    const entries = planEntries(
      scope.photos.map((p) => ({ id: p.id, set: p.set, name: p.name, webBytes: p.download.webBytes, originalBytes: p.download.originalBytes })),
      q,
      scope.folders,
    );
    const initial = Object.fromEntries(view.photos.map((p) => [p.id, { web: p.download.web, original: p.download.original }]));
    getUrl.current = linkSource(downloadsUrl, initial, loadedAt.current);
    prog.current = { files: 0, totalFiles: entries.length, bytes: 0, totalBytes: entries.reduce((n, e) => n + e.bytes, 0) };
    setProgress({ ...prog.current });
    const label = scope.label;

    if (canStreamToDisk()) {
      const handle = await pickSaveFile(zipName(view.title, label === 'Whole album' ? view.title : label, q));
      if (!handle) return;
      const ctl = (abort.current = new AbortController());
      setJob({ label, quality: q, status: 'running', mode: 'stream', parts: [entries], part: 0 });
      try {
        const out = await handle.createWritable();
        await zipStream(entries, q, getUrl.current, ctl.signal, onBytes).pipeTo(out, { signal: ctl.signal });
        setJob((j) => j && { ...j, status: 'done' });
      } catch (e) {
        fail(e);
      }
      return;
    }
    await buildPart({ label, quality: q, status: 'running', mode: 'parts', parts: splitParts(entries, partLimit()), part: 0 }, 0);
  };

  const saveReady = () => {
    if (!job?.blob) return;
    const of = job.parts.length;
    saveBlob(job.blob, zipName(view.title, job.label === 'Whole album' ? view.title : job.label, job.quality, { n: job.part + 1, of }));
    if (job.part + 1 < of) buildPart(job, job.part + 1);
    else setJob({ ...job, blob: undefined, status: 'done' });
  };

  const pct = progress.totalBytes ? Math.min(1, progress.bytes / progress.totalBytes) : 0;
  const multi = job && job.parts.length > 1;

  return (
    <>
      <div className="gl-dlall" ref={wrap}>
        <button className={`gl-dl-btn${open ? ' on' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true" disabled={working || job?.status === 'ready'}>
          <i className="bx bx-download"></i>
          <span className="gl-dl-label">Download all</span>
          <i className="bx bx-chevron-down gl-dl-chev"></i>
        </button>
        {open && (
          <div className="gl-dl-menu" role="menu" aria-label="Download all">
            {qualities.length > 1 && (
              <div className="gl-dl-q" role="radiogroup" aria-label="Quality">
                {qualities.map((q) => (
                  <button key={q} role="radio" aria-checked={quality === q} className={quality === q ? 'on' : ''} onClick={() => setQuality(q)}>
                    {q === 'original' ? 'Full resolution' : 'Web size'}
                  </button>
                ))}
              </div>
            )}
            <p className="gl-dl-hint">{quality === 'original' ? 'The original files, for printing and keeping.' : 'Smaller JPEGs (up to 2400 px), for sharing and social media.'}</p>
            <div className="gl-dl-opts">
              {scopes.map((s) => (
                <button key={s.key} role="menuitem" className={s.key === `set:${currentSet}` ? 'here' : ''} onClick={() => start(s)} disabled={s.photos.length === 0}>
                  <span className="gl-dl-name">
                    {s.key === 'favs' && <i className="bx bxs-heart"></i>}
                    {s.label}
                    {s.key === `set:${currentSet}` && <em>this set</em>}
                  </span>
                  <span className="gl-dl-size">
                    {s.photos.length} photo{s.photos.length === 1 ? '' : 's'} · {formatBytes(bytesOf(s.photos, quality))}
                  </span>
                </button>
              ))}
            </div>
            <p className="gl-dl-foot">
              <i className="bx bx-info-circle"></i>
              {streams
                ? 'Saved as one .zip file. You choose where it goes.'
                : `Saved as .zip files, in parts of up to ${formatBytes(partLimit())} each.`}
            </p>
          </div>
        )}
      </div>

      {job && (
        <div className={`gl-job ${job.status}`} role="status" aria-live="polite">
          <div className="gl-job-head">
            <b>
              {job.status === 'done' ? 'Download complete' : job.status === 'error' ? 'Download stopped' : job.status === 'cancelled' ? 'Download cancelled' : job.label}
            </b>
            <span>{job.quality === 'web' ? 'Web size' : 'Full resolution'}</span>
          </div>
          {(job.status === 'running' || job.status === 'ready') && (
            <>
              <div className="gl-job-bar">
                <span style={{ transform: `scaleX(${pct})` }}></span>
              </div>
              <div className="gl-job-meta">
                {progress.files} of {progress.totalFiles} photo{progress.totalFiles === 1 ? '' : 's'} · {formatBytes(progress.bytes)} of {formatBytes(progress.totalBytes)}
                {multi && ` · part ${job.part + 1} of ${job.parts.length}`}
              </div>
            </>
          )}
          {job.status === 'running' && <p className="gl-job-note">Keep this page open until it finishes.</p>}
          {job.status === 'done' && <p className="gl-job-note">{progress.totalFiles === 1 ? 'The photo is saved.' : `All ${progress.totalFiles} photos are saved.`} Check your Downloads folder{job.mode === 'stream' ? ' (or wherever you chose to save it)' : ''}.</p>}
          {job.status === 'error' && <p className="gl-job-note err">{job.error}</p>}
          <div className="gl-job-acts">
            {job.status === 'ready' && (
              <button className="btn light sm" onClick={saveReady}>
                <i className="bx bx-download"></i>
                {multi ? `Save part ${job.part + 1} of ${job.parts.length}` : 'Save zip'} ({formatBytes(job.blob?.size ?? 0)})
              </button>
            )}
            {job.status === 'running' || job.status === 'ready' ? (
              <button className="btn ghost sm" onClick={() => (abort.current?.abort(), job.status === 'ready' && setJob({ ...job, blob: undefined, status: 'cancelled' }))}>
                Cancel
              </button>
            ) : (
              <button className="btn ghost sm" onClick={() => setJob(null)}>
                Close
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
