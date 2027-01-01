// Browser-only Wikimedia Commons photo search.
// Fetched photos are converted into ephemeral blob: object URLs in memory only.
// Nothing is uploaded to a server, database, or localStorage; refreshing clears them.

import type { CardStyleId } from '../types';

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
  /\b(logo|icon|flag|coat of arms|emblem|seal|map|diagram|chart|graph|signature|stamp|coin|banknote|poster|flyer|brochure|text|screenshot|locator|vector|plan|floorplan|route|munic|symbol|watermark|collage|infographic|schema|banner|newspaper|scan|document|manuscript|book\s+cover|plate)\b/i;

export function cleanImageSearchQuery(rawTitle: string): string {
  let q = rawTitle.trim().replace(/[^\p{L}\p{N}\s,&'-]/gu, ' ');
  q = q.replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 2; i += 1) {
    const next = q.replace(LEADING_FILLER_RE, '').trim();
    if (next === q || next.length < 2) break;
    q = next;
  }
  q = q.replace(TRAILING_FILLER_RE, '').trim();
  if (q.length < 2) return rawTitle.trim().slice(0, 60);
  return q.slice(0, 60);
}

/**
 * Generates ranked search queries tuned to the target card format so passes
 * fetch landmarks/skylines, race bibs fetch running photography, and cutouts
 * favor crisp, centered subjects.
 */
export function buildSearchQueries(rawTitle: string, style?: CardStyleId): string[] {
  const base = cleanImageSearchQuery(rawTitle);
  if (base.length < 2) return [];

  const queries: string[] = [];
  const lower = base.toLowerCase();

  if (style === 'boarding' && !/(city|skyline|view|landmark|architecture)/.test(lower)) {
    queries.push(`${base} landmark`, base, `${base} skyline`);
  } else if (style === 'bib' && !/(marathon|race|run|track|trail|cycling)/.test(lower)) {
    queries.push(`${base} marathon`, `${base} running`, base);
  } else if (style === 'cutout') {
    queries.push(`${base} isolated`, base, `${base} photo`);
  } else if (style === 'plaque') {
    queries.push(`${base} modern architecture`, base);
  } else {
    queries.push(base, `${base} photography`);
  }

  return Array.from(new Set(queries.map((q) => q.trim()).filter((q) => q.length >= 2)));
}

export interface WikiPage {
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

export function scorePhotoCandidate(
  page: WikiPage,
  query: string,
  style?: CardStyleId
): number {
  const info = page.imageinfo?.[0];
  const title = (page.title || '').replace(/^File:/i, '');
  if (!info?.thumburl && !info?.url) return -1;
  const mime = info.mime || '';
  if (mime !== 'image/jpeg' && mime !== 'image/png') return -1;
  const titleNormalized = title.replace(/[_-]+/g, ' ');
  if (EXCLUDED_NAME_RE.test(title) || EXCLUDED_TITLE_RE.test(titleNormalized)) return -1;

  const nativeW = info.width || info.thumbwidth || 0;
  const nativeH = info.height || info.thumbheight || 0;
  if (nativeW < 420 || nativeH < 300) return -1;

  const w = info.thumbwidth || nativeW;
  const h = info.thumbheight || nativeH;
  const ratio = w / h;
  if (ratio < 0.48 || ratio > 2.35) return -1;

  let score = 50 - (page.index || 0) * 2.5;

  // Style-aware aspect ratio scoring so photos fit their card naturally.
  if (style === 'boarding' || style === 'bib' || style === 'plaque') {
    if (ratio >= 1.2 && ratio <= 1.85) score += 20;
    else if (ratio >= 0.95 && ratio < 1.2) score += 8;
    else score -= 6;
  } else if (style === 'poster' || style === 'cutout') {
    if (ratio >= 0.7 && ratio <= 1.35) score += 18;
    else if (ratio > 1.35 && ratio <= 1.75) score += 8;
  } else {
    // Polaroid / Note balanced photo frame
    if (ratio >= 0.85 && ratio <= 1.45) score += 18;
    else if (ratio > 1.45 && ratio <= 1.85) score += 10;
  }

  // Resolution bonus for crisp Retina / Laptop HD exports.
  if (nativeW >= 1200 && nativeH >= 800) score += 14;
  else if (nativeW >= 800 && nativeH >= 600) score += 7;

  // Prefer JPEG photographs unless explicitly searching a cutout (clean PNGs can work well).
  if (mime === 'image/jpeg') score += 12;
  else if (style === 'cutout' && mime === 'image/png') score += 14;

  const lowerTitle = title.toLowerCase();
  if (/(dsc_|img_|photo|sunset|sunrise|view|skyline|street|mountain|beach|portrait)/.test(lowerTitle)) {
    score += 4;
  }

  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !['landmark', 'skyline', 'photo', 'photography', 'isolated', 'modern', 'architecture'].includes(t));
  for (const token of tokens) {
    if (lowerTitle.includes(token)) score += 12;
  }

  return score;
}

export function isEphemeralImageUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('blob:') || /^https?:\/\//i.test(url);
}

async function fetchWikiCandidates(
  query: string,
  style: CardStyleId | undefined,
  offset: number,
  signal?: AbortSignal
): Promise<Array<{ page: WikiPage; score: number }>> {
  const apiUrl = new URL('https://commons.wikimedia.org/w/api.php');
  apiUrl.searchParams.set('origin', '*');
  apiUrl.searchParams.set('action', 'query');
  apiUrl.searchParams.set('generator', 'search');
  apiUrl.searchParams.set('gsrnamespace', '6');
  apiUrl.searchParams.set('gsrlimit', '24');
  if (offset > 0) {
    apiUrl.searchParams.set('gsroffset', String(offset));
  }
  apiUrl.searchParams.set('gsrsearch', `${query} filetype:bitmap`);
  apiUrl.searchParams.set('prop', 'imageinfo');
  apiUrl.searchParams.set('iiprop', 'url|mime|size');
  apiUrl.searchParams.set('iiurlwidth', '1200');
  apiUrl.searchParams.set('format', 'json');

  const response = await fetch(apiUrl.toString(), { signal });
  if (!response.ok) return [];

  const data = (await response.json()) as WikiSearchResponse;
  const pages = Object.values(data.query?.pages || {});
  if (pages.length === 0) return [];

  return pages
    .map((page) => ({ page, score: scorePhotoCandidate(page, query, style) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);
}

export interface SearchPinPhotoOptions {
  style?: CardStyleId;
  excludeUrls?: string[];
  excludeTitles?: string[];
  attempt?: number;
  signal?: AbortSignal;
}

export async function searchPinPhoto(
  goalTitle: string,
  styleOrSignalOrOpts?: CardStyleId | AbortSignal | SearchPinPhotoOptions,
  maybeSignal?: AbortSignal
): Promise<ImageSearchResult | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;

  let style: CardStyleId | undefined;
  let signal: AbortSignal | undefined;
  let excludeUrls: Set<string>;
  let excludeTitles: Set<string>;
  let attempt = 0;

  if (typeof styleOrSignalOrOpts === 'string') {
    style = styleOrSignalOrOpts;
    signal = maybeSignal;
    excludeUrls = new Set();
    excludeTitles = new Set();
  } else if (styleOrSignalOrOpts && 'aborted' in styleOrSignalOrOpts) {
    signal = styleOrSignalOrOpts;
    excludeUrls = new Set();
    excludeTitles = new Set();
  } else if (styleOrSignalOrOpts) {
    style = styleOrSignalOrOpts.style;
    signal = styleOrSignalOrOpts.signal;
    excludeUrls = new Set(styleOrSignalOrOpts.excludeUrls || []);
    excludeTitles = new Set(
      (styleOrSignalOrOpts.excludeTitles || []).map((t) => t.trim().toLowerCase())
    );
    attempt = styleOrSignalOrOpts.attempt || 0;
  } else {
    excludeUrls = new Set();
    excludeTitles = new Set();
  }

  const queries = buildSearchQueries(goalTitle, style);
  if (queries.length === 0) return null;

  // Rotate query order slightly across repeated Auto Photo clicks for fresh variety
  const rotatedQueries =
    attempt > 0 && queries.length > 1
      ? queries.map((_, i) => queries[(i + attempt) % queries.length])
      : queries;

  const triedUrls = new Set<string>(excludeUrls);
  const offsets = attempt > 2 ? [Math.min(48, (attempt - 1) * 12), 0] : [0, 24];

  for (const offset of offsets) {
    for (const query of rotatedQueries) {
      if (signal?.aborted) return null;
      const ranked = await fetchWikiCandidates(query, style, offset, signal);
      for (const candidate of ranked.slice(0, 14)) {
        const info = candidate.page.imageinfo?.[0];
        const imageUrl = info?.thumburl || info?.url;
        const cleanTitle = (candidate.page.title || query)
          .replace(/^File:/i, '')
          .replace(/\.[^.]+$/, '');
        if (!imageUrl || triedUrls.has(imageUrl)) continue;
        if (excludeTitles.has(cleanTitle.trim().toLowerCase())) continue;
        triedUrls.add(imageUrl);

        try {
          const imgRes = await fetch(imageUrl, { signal, mode: 'cors' });
          if (!imgRes.ok) continue;
          const blob = await imgRes.blob();
          if (!blob.type.startsWith('image/')) continue;
          const objectUrl = URL.createObjectURL(blob);
          return {
            objectUrl,
            sourceTitle: cleanTitle,
          };
        } catch {
          if (signal?.aborted) return null;
        }
      }
    }
  }

  return null;
}
