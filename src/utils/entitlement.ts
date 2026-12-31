import type { BoardStyleId, BoardThemeId } from '../types';

export const STARTER_EXPORT_LIMIT = 2;
export const ALL_ACCESS_PRICE_USD = 2.99;

export const STARTER_BOARD_STYLES: ReadonlySet<BoardStyleId> = new Set<BoardStyleId>(['pinboard']);
export const STARTER_THEMES: ReadonlySet<BoardThemeId> = new Set<BoardThemeId>([
  'drafting_white',
  'blueprint_blue',
]);

export const EXPORTS_STORAGE_KEY = 'arcboard_exports_v1';
export const EXPORTS_COOKIE_KEY = 'arcboard_exports_c1';
const COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export interface EntitlementState {
  tier: 'starter' | 'all_access';
  unlockedStyles: BoardStyleId[];
  exportLimit: number | null; // null = unlimited
  email?: string;
  paymentId?: string;
  verifiedAt?: number;
}

export const DEFAULT_ENTITLEMENT: EntitlementState = {
  tier: 'starter',
  unlockedStyles: ['pinboard'],
  exportLimit: STARTER_EXPORT_LIMIT,
};

export interface ExportCheckResult {
  allowed: boolean;
  reason?: 'limit_reached' | 'locked_style' | 'locked_theme';
  exportsRemaining: number | 'unlimited';
  limit: number | null;
}

export function isStyleLocked(style: BoardStyleId, entitlement: EntitlementState): boolean {
  if (entitlement.tier === 'all_access') return false;
  if (STARTER_BOARD_STYLES.has(style)) return false;
  return !entitlement.unlockedStyles.includes(style);
}

export function isThemeLocked(
  theme: BoardThemeId,
  boardStyle: BoardStyleId,
  entitlement: EntitlementState
): boolean {
  if (boardStyle !== 'pinboard') return false;
  if (entitlement.tier === 'all_access') return false;
  return !STARTER_THEMES.has(theme);
}

export function checkExportAccess(params: {
  boardStyle: BoardStyleId;
  theme: BoardThemeId;
  entitlement: EntitlementState;
  downloadsUsed: number;
}): ExportCheckResult {
  const { boardStyle, theme, entitlement, downloadsUsed } = params;
  const safeUsed = Math.max(0, Math.floor(downloadsUsed));

  if (entitlement.tier === 'all_access' || entitlement.exportLimit === null) {
    return {
      allowed: true,
      exportsRemaining: 'unlimited',
      limit: null,
    };
  }

  const limit = entitlement.exportLimit;
  const remaining = Math.max(0, limit - safeUsed);

  if (isStyleLocked(boardStyle, entitlement)) {
    return {
      allowed: false,
      reason: 'locked_style',
      exportsRemaining: remaining,
      limit,
    };
  }

  if (isThemeLocked(theme, boardStyle, entitlement)) {
    return {
      allowed: false,
      reason: 'locked_theme',
      exportsRemaining: remaining,
      limit,
    };
  }

  if (safeUsed >= limit) {
    return {
      allowed: false,
      reason: 'limit_reached',
      exportsRemaining: 0,
      limit,
    };
  }

  return {
    allowed: true,
    exportsRemaining: remaining,
    limit,
  };
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      return trimmed.slice(prefix.length);
    }
  }
  return null;
}

export function loadDownloadsUsed(): number {
  let fromStorage = 0;
  let fromCookie = 0;
  try {
    const raw = window.localStorage.getItem(EXPORTS_STORAGE_KEY);
    if (raw) {
      const parsed = Number.parseInt(raw, 10);
      if (Number.isFinite(parsed) && parsed >= 0) fromStorage = parsed;
    }
  } catch {
    // Ignore storage issues
  }
  try {
    const rawCookie = readCookie(EXPORTS_COOKIE_KEY);
    if (rawCookie) {
      const parsed = Number.parseInt(rawCookie, 10);
      if (Number.isFinite(parsed) && parsed >= 0) fromCookie = parsed;
    }
  } catch {
    // Ignore cookie issues
  }
  return Math.max(fromStorage, fromCookie);
}

export function saveDownloadsUsed(count: number): void {
  const safe = Math.max(0, Math.floor(count));
  try {
    window.localStorage.setItem(EXPORTS_STORAGE_KEY, String(safe));
  } catch {
    // Ignore storage issues
  }
  try {
    document.cookie = `${EXPORTS_COOKIE_KEY}=${safe}; Max-Age=${COOKIE_MAX_AGE_SECONDS}; Path=/; SameSite=Lax`;
  } catch {
    // Ignore cookie issues
  }
}

export function isValidPaymentId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{6,80}$/.test(value.trim());
}
