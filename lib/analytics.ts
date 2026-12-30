// Browser-only helpers: in-app page history, so an enquiry email can say which page it came from.
// Nothing here is sent anywhere except with the enquiry itself (no analytics, no trackers).

/** Paths visited in this tab via in-app (client-side) navigation, oldest first. */
const visited: string[] = [];

export function recordVisit(path: string) {
  if (visited[visited.length - 1] !== path) visited.push(path);
  if (visited.length > 20) visited.shift();
}

/**
 * The page the visitor came from before `current`, like document.referrer but also
 * correct after client-side navigation (where document.referrer never changes).
 */
export function previousPath(current: string): string | null {
  for (let i = visited.length - 1; i >= 0; i--) if (visited[i] !== current) return visited[i];
  return null;
}

/** Short page name for enquiry emails: "/" → "home", "/album-detail" → "album-detail". */
export function pageName(path: string): string {
  const last = path.split('?')[0].split('#')[0].replace(/\/+$/, '').split('/').pop() || '';
  return last.replace(/\.html$/, '') || 'home';
}
