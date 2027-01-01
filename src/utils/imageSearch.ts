// Browser-only Wikimedia Commons photo search with strict relevance & photography filtering.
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
  /\.(svg|gif|tiff?|pdf|ogv|webm|djvu|webp|bmp|ico)$/i;

const EXCLUDED_TITLE_RE =
  /\b(logo|icon|flag|coat of arms|emblem|seal|map|diagram|chart|graph|signature|stamp|coin|banknote|currency|poster|flyer|brochure|text|screenshot|locator|vector|plan|floorplan|blueprint|route|munic|symbol|watermark|collage|infographic|schema|banner|newspaper|headline|magazine|scan|document|manuscript|book\s+cover|plate|plaque|grave|cemetery|tomb|memorial|sign|street\s+sign|road\s+sign|receipt|invoice|census|cartoon|comic|drawing|sketch|engraving|etching|illustration|clipart|painting|portrait|headshot|selfie|conference|meeting|parliament|politician|mayor|minister|wiki|cropped|annotated|radar|satellite|archival|monochrome|geograph|museum\s+case|exhibit|bus\s+stop|parking\s+lot|garbage|trash)\b/i;

const EXCLUDED_DESC_RE =
  /\b(map|locator|coat of arms|emblem|logo|diagram|chart|graph|stamp|banknote|coin|engraving|etching|lithograph|woodcut|painting|illustration|drawing|sketch|newspaper|advertisement|book page|document|manuscript|census|grave|cemetery|memorial plaque|press conference|politician|government)\b/i;

const HISTORICAL_YEAR_RE = /\b(18\d{2}|19[0-7]\d)\b/;

const GENERIC_QUERY_STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'your', 'our', 'more', 'less',
  'landmark', 'skyline', 'photo', 'photography', 'isolated', 'modern', 'architecture',
  'landscape', 'scenic', 'view', 'aesthetic', 'minimal', 'warm',
]);

// Expand abstract personal goals into concrete, visually photogenic search queries
const CONCEPT_EXPANSIONS: Array<{ test: RegExp; queries: string[] }> = [
  { test: /\b(debt|student\s*loan|loan|budget|savings?|wealth|invest|money|finance|reserve)\b/i, queries: ['modern house interior architecture', 'minimalist home office desk', 'architecture penthouse living room'] },
  { test: /\b(family|bonding|dinner|parents|sunday\s*table|friends)\b/i, queries: ['family dinner table meal', 'dinner table gathering food', 'outdoor picnic dinner'] },
  { test: /\b(gym|lift|lifting|strength|weights?|workout|muscle|fitness)\b/i, queries: ['gym barbell weights', 'fitness kettlebell gym', 'weightlifting gym training'] },
  { test: /\b(wellness|calm|mindful|meditation|yoga|sleep|rest|self\s*care)\b/i, queries: ['yoga morning sunrise', 'tea cup morning window', 'zen garden calm morning'] },
  { test: /\b(habit|routine|journal|reading|books?|study|focus|discipline)\b/i, queries: ['open book coffee desk', 'notebook fountain pen desk', 'minimalist wooden desk'] },
  { test: /\b(outdoor|hike|hiking|trail|trek|summit|climbing|camp|camping|sports?)\b/i, queries: ['mountain hiking trail landscape', 'alpine ridge hikers', 'mountain lake camping'] },
  { test: /\b(career|startup|launch|ship|side\s*project|promotion|job|work|office|coding)\b/i, queries: ['modern workspace laptop desk', 'architecture studio office', 'coffee laptop desk'] },
  { test: /\b(car|porsche|bmw|tesla|mercedes|ferrari|dream\s*car|drive)\b/i, queries: ['sports car scenic road', 'porsche coupe photography', 'classic car mountain road'] },
  { test: /\b(marathon|half\s*marathon|running|runner|5k|10k|sprint)\b/i, queries: ['city marathon runners bridge', 'trail running sunrise', 'track runner athletics'] },
  { test: /\b(home|house|apartment|loft|studio|interior|move)\b/i, queries: ['minimalist loft apartment interior', 'sunlit modern living room', 'scandinavian architecture interior'] },
  { test: /\b(alaska|denali|glacier|fjord)\b/i, queries: ['Alaska glacier fjord mountains', 'Denali Alaska mountains lake', 'Kenai Fjords Alaska'] },
];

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
 * Generates ranked search queries tuned to the target card format and expands
 * abstract life goals into concrete, photogenic subjects.
 */
export function buildSearchQueries(rawTitle: string, style?: CardStyleId): string[] {
  const base = cleanImageSearchQuery(rawTitle);
  if (base.length < 2) return [];

  const queries: string[] = [];
  const lower = base.toLowerCase();

  // Check if this is an abstract goal phrase (e.g. "Student Loan", "Family Bonding")
  const matchedConcept = CONCEPT_EXPANSIONS.find((entry) => entry.test.test(lower));

  if (style === 'boarding' && !/(city|skyline|view|landmark|architecture)/.test(lower)) {
    queries.push(`${base} landmark`, base, `${base} skyline`);
  } else if (style === 'bib' && !/(marathon|race|run|track|trail|cycling|gym|lift)/.test(lower)) {
    queries.push(`${base} marathon`, `${base} running`, base);
  } else if (style === 'cutout') {
    queries.push(`${base} isolated`, base, `${base} photo`);
  } else if (style === 'plaque') {
    queries.push(...(matchedConcept?.queries || []), `${base} modern architecture`, base);
  } else if (matchedConcept) {
    queries.push(...matchedConcept.queries, base);
  } else {
    queries.push(`${base} landscape`, base, `${base} photography`);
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
    size?: number;
    thumbwidth?: number;
    thumbheight?: number;
    extmetadata?: {
      ImageDescription?: { value?: string };
      Categories?: { value?: string };
    };
  }>;
}

interface WikiSearchResponse {
  query?: {
    pages?: Record<string, WikiPage>;
  };
}

function stripHtml(html?: string): string {
  if (!html) return '';
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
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
  if (HISTORICAL_YEAR_RE.test(titleNormalized)) return -1;

  const desc = stripHtml(info.extmetadata?.ImageDescription?.value);
  const categories = stripHtml(info.extmetadata?.Categories?.value);
  if (desc && EXCLUDED_DESC_RE.test(desc)) return -1;
  if (
    categories &&
    /\b(maps of|flags of|logos|diagrams|black and white photographs|historic photographs|paintings|drawings|illustrations|stamps|coins|documents|screenshots)\b/i.test(
      categories
    )
  ) {
    return -1;
  }

  const nativeW = info.width || info.thumbwidth || 0;
  const nativeH = info.height || info.thumbheight || 0;
  if (nativeW < 640 || nativeH < 420) return -1;
  if (info.size && info.size < 25000) return -1;

  const w = info.thumbwidth || nativeW;
  const h = info.thumbheight || nativeH;
  const ratio = w / h;
  if (ratio < 0.55 || ratio > 2.2) return -1;

  let score = 50 - (page.index || 0) * 2;

  // Style-aware aspect ratio scoring so photos fit their card naturally.
  if (style === 'boarding' || style === 'bib' || style === 'plaque') {
    if (ratio >= 1.2 && ratio <= 1.85) score += 20;
    else if (ratio >= 0.95 && ratio < 1.2) score += 8;
    else score -= 8;
  } else if (style === 'poster' || style === 'cutout') {
    if (ratio >= 0.72 && ratio <= 1.4) score += 18;
    else if (ratio > 1.4 && ratio <= 1.78) score += 8;
  } else {
    if (ratio >= 0.85 && ratio <= 1.55) score += 18;
    else if (ratio > 1.55 && ratio <= 1.85) score += 10;
  }

  // Resolution bonus for crisp Retina / Laptop HD exports.
  if (nativeW >= 1400 && nativeH >= 900) score += 16;
  else if (nativeW >= 1000 && nativeH >= 650) score += 9;

  if (mime === 'image/jpeg') score += 12;
  else if (style === 'cutout' && mime === 'image/png') score += 14;

  // Require real photographic / subject keywords in title or description.
  const lowerTitle = titleNormalized.toLowerCase();
  const haystack = `${lowerTitle} ${desc}`;
  if (/(sunset|sunrise|golden hour|view|skyline|mountain|fjord|glacier|lake|forest|coast|beach|trail|interior|desk|coffee|gym|dinner)/.test(haystack)) {
    score += 8;
  }
  if (/(featured picture|quality image)/.test(categories)) {
    score += 18;
  }

  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !GENERIC_QUERY_STOPWORDS.has(t));

  let tokenHits = 0;
  for (const token of tokens) {
    if (lowerTitle.includes(token)) {
      score += 14;
      tokenHits += 1;
    } else if (desc.includes(token) || categories.includes(token)) {
      score += 6;
      tokenHits += 1;
    }
  }

  // Strongly penalize zero-match random images returned by fuzzy search
  if (tokens.length > 0 && tokenHits === 0) {
    return -1;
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
  apiUrl.searchParams.set('gsrlimit', '28');
  if (offset > 0) {
    apiUrl.searchParams.set('gsroffset', String(offset));
  }
  const negativeTerms =
    '-map -logo -flag -diagram -stamp -coin -poster -document -chart -plaque -sign -engraving -painting -drawing -screenshot';
  apiUrl.searchParams.set('gsrsearch', `${query} filetype:bitmap ${negativeTerms}`);
  apiUrl.searchParams.set('prop', 'imageinfo');
  apiUrl.searchParams.set('iiprop', 'url|mime|size|extmetadata');
  apiUrl.searchParams.set('iiextmetadatafilter', 'ImageDescription|Categories');
  apiUrl.searchParams.set('iiurlwidth', '1280');
  apiUrl.searchParams.set('format', 'json');

  const response = await fetch(apiUrl.toString(), { signal });
  if (!response.ok) return [];

  const data = (await response.json()) as WikiSearchResponse;
  const pages = Object.values(data.query?.pages || {});
  if (pages.length === 0) return [];

  return pages
    .map((page) => ({ page, score: scorePhotoCandidate(page, query, style) }))
    .filter((entry) => entry.score >= 55)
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

  const rotatedQueries =
    attempt > 0 && queries.length > 1
      ? queries.map((_, i) => queries[(i + attempt) % queries.length])
      : queries;

  const triedUrls = new Set<string>(excludeUrls);
  const offsets = attempt > 2 ? [Math.min(56, (attempt - 1) * 14), 0] : [0, 28];

  for (const offset of offsets) {
    for (const query of rotatedQueries) {
      if (signal?.aborted) return null;
      const ranked = await fetchWikiCandidates(query, style, offset, signal);
      for (const candidate of ranked.slice(0, 14)) {
        const info = candidate.page.imageinfo?.[0];
        const imageUrl = info?.thumburl || info?.url;
        const cleanTitle = (candidate.page.title || query)
          .replace(/^File:/i, '')
          .replace(/\.[^.]+$/, '')
          .replace(/[_]+/g, ' ');
        if (!imageUrl || triedUrls.has(imageUrl)) continue;
        if (excludeTitles.has(cleanTitle.trim().toLowerCase())) continue;
        triedUrls.add(imageUrl);

        try {
          const imgRes = await fetch(imageUrl, { signal, mode: 'cors' });
          if (!imgRes.ok) continue;
          const blob = await imgRes.blob();
          if (!blob.type.startsWith('image/') || blob.size < 18000) continue;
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
