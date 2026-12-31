import type {
  CardStyleId,
  GoalBucket,
  GoalItem,
  GoalTileKind,
  NoteTint,
  PinColor,
} from '../types';
import { applyAutoLayout } from './boardLogic';

export const SAVED_PINS_STORAGE_KEY = 'arcboard_saved_pins_v1';
export const SAVED_PINS_COOKIE_KEY = 'arcboard_saved_pins_c1';
export const COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60; // 1 year
export const MAX_COOKIE_BYTES = 3600;
export const MAX_SAVED_PINS = 60;

export interface SavedPinRecord {
  id: string;
  title: string;
  date: string;
  bucket: GoalBucket;
  style: CardStyleId;
  tileKind?: GoalTileKind;
  cutoutMode?: 'full' | 'cutout';
  pinColor: PinColor;
  noteTint: NoteTint;
  subtitle?: string;
  metric?: string;
  reached: boolean;
  savedAt: number;
}

const VALID_STYLES = new Set<CardStyleId>([
  'cutout',
  'polaroid',
  'poster',
  'boarding',
  'bib',
  'plaque',
  'note',
]);

const VALID_BUCKETS = new Set<GoalBucket>([
  'travel',
  'fitness',
  'wealth',
  'discipline',
  'student',
  'career',
]);

const VALID_PIN_COLORS = new Set<PinColor>([
  'brass',
  'crimson',
  'obsidian',
  'cobalt',
  'emerald',
  'copper',
]);

const VALID_NOTE_TINTS = new Set<NoteTint>([
  'cream',
  'sage',
  'sand',
  'slate',
  'blush',
  'sky',
]);

function normalizePinKey(pin: { title: string; style: string; metric?: string }): string {
  return `${pin.title.trim().toLowerCase()}|${pin.style}|${(pin.metric || '').trim().toLowerCase()}`;
}

/**
 * Strip images, ephemera, and canvas coordinates so only durable text/style goal data is stored.
 */
export function toSavedPinRecord(goal: GoalItem, savedAt = Date.now()): SavedPinRecord {
  const record: SavedPinRecord = {
    id: goal.id,
    title: goal.title.trim().slice(0, 80),
    date: goal.date.trim().slice(0, 24),
    bucket: VALID_BUCKETS.has(goal.bucket) ? goal.bucket : 'discipline',
    style: VALID_STYLES.has(goal.style) ? goal.style : 'polaroid',
    pinColor: VALID_PIN_COLORS.has(goal.pinColor) ? goal.pinColor : 'obsidian',
    noteTint: VALID_NOTE_TINTS.has(goal.noteTint) ? goal.noteTint : 'cream',
    reached: Boolean(goal.reached),
    savedAt,
  };
  if (goal.tileKind === 'photo' || goal.tileKind === 'quote' || goal.tileKind === 'word') {
    record.tileKind = goal.tileKind;
  }
  if (goal.cutoutMode === 'full' || goal.cutoutMode === 'cutout') {
    record.cutoutMode = goal.cutoutMode;
  }
  if (goal.subtitle && goal.subtitle.trim()) {
    record.subtitle = goal.subtitle.trim().slice(0, 120);
  }
  if (goal.metric && goal.metric.trim()) {
    record.metric = goal.metric.trim().slice(0, 32);
  }
  return record;
}

export function isValidSavedPinRecord(value: unknown): value is SavedPinRecord {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<SavedPinRecord>;
  return (
    typeof v.id === 'string' &&
    typeof v.title === 'string' &&
    v.title.trim().length > 0 &&
    typeof v.date === 'string' &&
    typeof v.bucket === 'string' &&
    VALID_BUCKETS.has(v.bucket as GoalBucket) &&
    typeof v.style === 'string' &&
    VALID_STYLES.has(v.style as CardStyleId) &&
    typeof v.pinColor === 'string' &&
    VALID_PIN_COLORS.has(v.pinColor as PinColor) &&
    typeof v.noteTint === 'string' &&
    VALID_NOTE_TINTS.has(v.noteTint as NoteTint)
  );
}

/**
 * Merge newly edited goals into an existing saved-pins list without duplicating identical entries.
 * Most recently saved entries come first, capped at MAX_SAVED_PINS.
 */
export function mergeSavedPins(
  existing: SavedPinRecord[],
  goals: GoalItem[],
  now = Date.now()
): SavedPinRecord[] {
  const result: SavedPinRecord[] = [];
  const seenKeys = new Set<string>();
  const seenIds = new Set<string>();

  // Put new goals first so updated fields win and float to the top
  for (const goal of goals) {
    if (!goal.title.trim()) continue;
    const rec = toSavedPinRecord(goal, now);
    const key = normalizePinKey(rec);
    if (!seenKeys.has(key) && !seenIds.has(rec.id)) {
      seenKeys.add(key);
      seenIds.add(rec.id);
      result.push(rec);
    }
  }

  for (const prev of existing) {
    if (!isValidSavedPinRecord(prev)) continue;
    const key = normalizePinKey(prev);
    if (!seenKeys.has(key) && !seenIds.has(prev.id)) {
      seenKeys.add(key);
      seenIds.add(prev.id);
      result.push(prev);
    }
  }

  return result.slice(0, MAX_SAVED_PINS);
}

/**
 * Compact encoding for the 1-year cookie mirror so even returning browsers with cleared
 * localStorage can recover saved text goals under the 4KB cookie limit.
 */
export function encodePinsForCookie(pins: SavedPinRecord[]): string | null {
  if (pins.length === 0) return '';
  // Try progressively fewer items if the full set exceeds safe cookie budget
  const compactRows = pins.map((p) => [
    p.id.slice(0, 24),
    p.title,
    p.date,
    p.bucket,
    p.style,
    p.pinColor,
    p.noteTint,
    p.metric || '',
    p.subtitle || '',
    p.tileKind || '',
    p.cutoutMode || '',
    p.reached ? 1 : 0,
    p.savedAt,
  ]);

  let count = Math.min(compactRows.length, 24);
  while (count > 0) {
    const encoded = encodeURIComponent(JSON.stringify(compactRows.slice(0, count)));
    if (encoded.length <= MAX_COOKIE_BYTES) {
      return encoded;
    }
    count -= 1;
  }
  return null;
}

export function decodePinsFromCookie(rawCookieValue: string): SavedPinRecord[] {
  if (!rawCookieValue) return [];
  try {
    const parsed = JSON.parse(decodeURIComponent(rawCookieValue)) as unknown;
    if (!Array.isArray(parsed)) return [];
    const results: SavedPinRecord[] = [];
    for (const row of parsed) {
      if (!Array.isArray(row) || row.length < 7) continue;
      const [
        id,
        title,
        date,
        bucket,
        style,
        pinColor,
        noteTint,
        metric,
        subtitle,
        tileKind,
        cutoutMode,
        reached,
        savedAt,
      ] = row;
      const candidate: SavedPinRecord = {
        id: String(id || `pin-${results.length}`),
        title: String(title || '').trim(),
        date: String(date || '2027'),
        bucket: VALID_BUCKETS.has(bucket as GoalBucket) ? (bucket as GoalBucket) : 'discipline',
        style: VALID_STYLES.has(style as CardStyleId) ? (style as CardStyleId) : 'polaroid',
        pinColor: VALID_PIN_COLORS.has(pinColor as PinColor) ? (pinColor as PinColor) : 'obsidian',
        noteTint: VALID_NOTE_TINTS.has(noteTint as NoteTint) ? (noteTint as NoteTint) : 'cream',
        metric: metric ? String(metric) : undefined,
        subtitle: subtitle ? String(subtitle) : undefined,
        tileKind:
          tileKind === 'photo' || tileKind === 'quote' || tileKind === 'word'
            ? tileKind
            : undefined,
        cutoutMode: cutoutMode === 'full' || cutoutMode === 'cutout' ? cutoutMode : undefined,
        reached: Boolean(reached),
        savedAt: typeof savedAt === 'number' ? savedAt : Date.now(),
      };
      if (isValidSavedPinRecord(candidate)) {
        results.push(candidate);
      }
    }
    return results.slice(0, MAX_SAVED_PINS);
  } catch {
    return [];
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return trimmed.slice(prefix.length);
    }
  }
  return null;
}

export function loadSavedPins(): SavedPinRecord[] {
  // Primary: durable localStorage (no expiration, generous capacity)
  try {
    const raw = window.localStorage.getItem(SAVED_PINS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(isValidSavedPinRecord).slice(0, MAX_SAVED_PINS);
        if (valid.length > 0) return valid;
      }
    }
  } catch {
    // Fallback to cookie below
  }

  // Secondary: 1-year cookie backup
  try {
    const cookieVal = readCookie(SAVED_PINS_COOKIE_KEY);
    if (cookieVal) {
      return decodePinsFromCookie(cookieVal);
    }
  } catch {
    // Ignore cookie access issues
  }

  return [];
}

export function persistSavedPins(pins: SavedPinRecord[]): void {
  const safePins = pins.filter(isValidSavedPinRecord).slice(0, MAX_SAVED_PINS);
  try {
    if (safePins.length === 0) {
      window.localStorage.removeItem(SAVED_PINS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SAVED_PINS_STORAGE_KEY, JSON.stringify(safePins));
    }
  } catch {
    // Ignore quota errors
  }

  try {
    if (safePins.length === 0) {
      document.cookie = `${SAVED_PINS_COOKIE_KEY}=; Max-Age=0; Path=/; SameSite=Lax`;
    } else {
      const encoded = encodePinsForCookie(safePins);
      if (encoded !== null) {
        document.cookie = `${SAVED_PINS_COOKIE_KEY}=${encoded}; Max-Age=${COOKIE_MAX_AGE_SECONDS}; Path=/; SameSite=Lax`;
      }
    }
  } catch {
    // Ignore cookie errors
  }
}

export function clearSavedPinsStorage(): void {
  persistSavedPins([]);
}

/**
 * Turn saved pin records back into live GoalItems with fresh balanced placements.
 */
export function savedPinsToGoals(records: SavedPinRecord[], seed = 0): GoalItem[] {
  const items: GoalItem[] = records.map((rec, idx) => ({
    id: `restored-${Date.now()}-${idx}-${rec.id.slice(0, 8)}`,
    title: rec.title,
    date: rec.date,
    bucket: rec.bucket,
    style: rec.style,
    tileKind: rec.tileKind,
    cutoutMode: rec.cutoutMode,
    pinColor: rec.pinColor,
    noteTint: rec.noteTint,
    subtitle: rec.subtitle,
    metric: rec.metric,
    reached: rec.reached,
    mobile: { x: 50, y: 50, rotation: 0, scale: 1, zIndex: idx + 1 },
    laptop: { x: 50, y: 50, rotation: 0, scale: 1, zIndex: idx + 1 },
  }));
  return applyAutoLayout(items, 'both', seed);
}
