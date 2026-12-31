import { logEvent as gaLogEvent } from 'firebase/analytics';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import type { BoardThemeId } from '../types';
import {
  db,
  getFirebaseAnalytics,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase';

export type AnalyticsEventType =
  | 'page_view'
  | 'theme_change'
  | 'wizard_generate'
  | 'template_load'
  | 'download_phone'
  | 'download_laptop'
  | 'download_ig_story'
  | 'download_x_post'
  | 'download_pdf'
  | 'share_open';

type DeviceClass = 'desktop' | 'mobile' | 'tablet';

const SESSION_KEY = 'arcboard_sid_v1';
const VIEW_LOGGED_KEY = 'arcboard_pv_v1';

function makeSafeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
}

function getSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) return existing;
    const next = makeSafeId('s');
    sessionStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    return makeSafeId('s');
  }
}

function detectDevice(): DeviceClass {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function sanitizePath(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9/_-]/g, '').slice(0, 64);
  return cleaned || '/';
}

function sanitizeDetail(raw?: string): string {
  if (!raw) return '';
  return raw.replace(/[^a-zA-Z0-9 ._\-:+/]/g, '').trim().slice(0, 64);
}

export async function trackEvent(
  eventType: AnalyticsEventType,
  meta: { theme?: BoardThemeId; detail?: string } = {}
): Promise<void> {
  if (typeof window === 'undefined') return;

  if (eventType === 'page_view') {
    try {
      if (sessionStorage.getItem(VIEW_LOGGED_KEY) === '1') return;
      sessionStorage.setItem(VIEW_LOGGED_KEY, '1');
    } catch {
      // Proceed without sessionStorage dedupe
    }
    void testConnection();
  }

  const theme: BoardThemeId = meta.theme || 'drafting_white';
  const detail = sanitizeDetail(meta.detail);
  const path = sanitizePath(window.location.pathname || '/');
  const device = detectDevice();
  const sessionId = getSessionId();

  // Mirror to GA4 if a measurementId is configured
  getFirebaseAnalytics()
    .then((analytics) => {
      if (!analytics) return;
      if (eventType === 'page_view') {
        gaLogEvent(analytics, 'page_view', {
          page_path: path,
          page_title: document.title || 'ArcBoard',
        });
      } else {
        gaLogEvent(analytics, eventType, {
          theme,
          device,
          path,
          ...(detail ? { detail } : {}),
        });
      }
    })
    .catch(() => {
      // Ignore GA4 initialization issues in restricted environments
    });

  if (!db) return;

  const eventId = makeSafeId('ev');
  const eventPath = `site_events/${eventId}`;

  try {
    await setDoc(doc(db, 'site_events', eventId), {
      eventType,
      sessionId,
      theme,
      device,
      path,
      detail,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, eventPath);
  }
}
