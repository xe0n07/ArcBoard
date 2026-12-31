// Browser-only Wikimedia Commons photo search.
// Fetched photos are converted into ephemeral blob: object URLs in memory only.
// Nothing is uploaded to a server, database, or localStorage; refreshing clears them.

export interface ImageSearchResult {
  objectUrl: string;
  sourceTitle: string;
}

const LEADING_FILLER_RE =
  /^(?:(?:trip|travel|flight|fly|visit|explore|go|move|relocate|vacation|holiday|escape|run|do|buy|get|build|launch|start|ship|read|learn|save|pay\s+off|become|host|call|make|finish|complete)\s+(?:to|in|at|a|an|the|my|our|for|on)\s+|(?:visit|explore|see|travel|trip)\s+)/i;

const TRAILING_FILLER_RE =
  /\s+(?:in\s+202\d|by\s+202\d|202\d|trip|goal|plan|ticket|pass|flight|keys|deposit|reserve|fund|dream|challenge|routine|habit)$/i;

const EXCLUDED_NAME_RE =
  /\.(svg|gif|tiff?|pdf|ogv|webm|djvu|webp)$/i;

const EXCLUDED_TITLE_RE =
  /\b(logo|icon|flag|coat of arms|emblem|seal|map|diagram|chart|graph|signature|stamp|coin|banknote|poster|flyer|brochure|text|screenshot|locator|vector|plan|floorplan|route|munic|symbol)\b/i;

export function cleanImageSearchQuery(rawTitle: string): string {
  let q = rawTitle.trim().replace(/[^\p{L}\p{N}\s,&'-]/gu, ' ');
  q = q.replace(/\s+/g, ' ').trim();
  // Strip common goal action prefixes (up to two passes for e.g. "Go on a trip to Mumbai")
  for (let i = 0; i < 2; i += 1) {
    const next = q.replace(LEADING_FILLER_RE, '').trim();
    if (next === q || next.length < 2) break;
    q = next;
  }
  q = q.replace(TRAILING_FILLER_RE, '').trim();
  if (q.length < 2) return rawTitle.trim().slice(0, 60);
  return q.slice(0, 60);
}

interface WikiPage {
  title?: string;
  index?: number;
  imageinfo?: Array<{
    url?: string;
    thumburl?: string;
    mime?: string;
    width?: number;
    height?: number;
    thumbwidth?: number;
    thumbheight?: number;
  }>;
}

interface WikiSearchResponse {
  query?: {
    pages?: Record<string, WikiPage>;
  };
}

function scoreCandidate(page: WikiPage, query: string): number {
  const info = page.imageinfo?.[0];
  const title = (page.title || '').replace(/^File:/i, '');
  if (!info?.thumburl && !info?.url) return -1;
  const mime = info.mime || '';
  if (mime !== 'image/jpeg' && mime !== 'image/png') return -1;
  if (EXCLUDED_NAME_RE.test(title) || EXCLUDED_TITLE_RE.test(title)) return -1;

  const w = info.thumbwidth || info.width || 0;
  const h = info.thumbheight || info.height || 0;
  if (w < 300 || h < 220) return -1;

  const ratio = w / h;
  if (ratio < 0.5 || ratio > 2.3) return -1;

  let score = 50 - (page.index || 0) * 3;
  // Prefer crisp landscape / near-square photography
  if (ratio >= 1.15 && ratio <= 1.85) score += 16;
  else if (ratio >= 0.8 && ratio <= 1.15) score += 8;

  // Prefer JPEG photographs over flat PNG graphics
  if (mime === 'image/jpeg') score += 12;

  const lowerTitle = title.toLowerCase();
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  for (const token of tokens) {
    if (lowerTitle.includes(token)) score += 10;
  }

  return score;
}

export function isEphemeralImageUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('blob:') || /^https?:\/\//i.test(url);
}

export async function searchPinPhoto(
  goalTitle: string,
  signal?: AbortSignal
): Promise<ImageSearchResult | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  const query = cleanImageSearchQuery(goalTitle);
  if (query.length < 2) return null;

  const apiUrl = new URL('https://commons.wikimedia.org/w/api.php');
  apiUrl.searchParams.set('origin', '*');
  apiUrl.searchParams.set('action', 'query');
  apiUrl.searchParams.set('generator', 'search');
  apiUrl.searchParams.set('gsrnamespace', '6');
  apiUrl.searchParams.set('gsrlimit', '12');
  apiUrl.searchParams.set('gsrsearch', `${query} filetype:bitmap`);
  apiUrl.searchParams.set('prop', 'imageinfo');
  apiUrl.searchParams.set('iiprop', 'url|mime|size');
  apiUrl.searchParams.set('iiurlwidth', '800');
  apiUrl.searchParams.set('format', 'json');

  const response = await fetch(apiUrl.toString(), { signal });
  if (!response.ok) return null;

  const data = (await response.json()) as WikiSearchResponse;
  const pages = Object.values(data.query?.pages || {});
  if (pages.length === 0) return null;

  const ranked = pages
    .map((page) => ({ page, score: scoreCandidate(page, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  for (const candidate of ranked.slice(0, 3)) {
    const info = candidate.page.imageinfo?.[0];
    const imageUrl = info?.thumburl || info?.url;
    if (!imageUrl) continue;

    try {
      const imgRes = await fetch(imageUrl, { signal, mode: 'cors' });
      if (!imgRes.ok) continue;
      const blob = await imgRes.blob();
      if (!blob.type.startsWith('image/')) continue;
      const objectUrl = URL.createObjectURL(blob);
      return {
        objectUrl,
        sourceTitle: (candidate.page.title || query).replace(/^File:/i, '').replace(/\.[^.]+$/, ''),
      };
    } catch {
      if (signal?.aborted) return null;
      // Try next candidate if a specific thumbnail failed CORS
    }
  }

  return null;
}
