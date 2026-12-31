import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildBlurCaption,
  buildRevealCalendarIcs,
  getDestructiveDownscaleSize,
  getRevealCountdown,
} from './blurExporter';

test('getDestructiveDownscaleSize destroys text legibility across all blur styles', () => {
  for (const style of ['smear', 'frosted', 'pixel'] as const) {
    const sq = getDestructiveDownscaleSize(1080, 1080, style);
    const story = getDestructiveDownscaleSize(1080, 1920, style);
    assert.ok(sq.width <= 32, `${style} square width ${sq.width} must stay aggressively downscaled`);
    assert.ok(story.height > story.width, `${style} 9:16 buffer should keep portrait aspect`);
  }
});

test('buildBlurCaption outputs exact requested phrasing', () => {
  assert.equal(
    buildBlurCaption('2027', '2027-12-31'),
    'My 2027 board. Reveal on Dec 31.'
  );
  assert.equal(
    buildBlurCaption('2028', '2028-06-15'),
    'My 2028 board. Reveal on Jun 15.'
  );
});

test('getRevealCountdown handles future, today, and past reveal dates in UTC', () => {
  const ref = new Date(Date.UTC(2026, 11, 31));
  assert.equal(getRevealCountdown('2026-12-31', ref).isRevealDay, true);
  assert.equal(getRevealCountdown('2027-12-31', ref).daysLeft, 365);
  assert.equal(getRevealCountdown('2027-01-01', ref).label, '1 day until reveal');
  assert.equal(getRevealCountdown('2026-12-28', ref).isPastReveal, true);
});

test('buildRevealCalendarIcs generates valid RFC-5545 reminder event', () => {
  const ics = buildRevealCalendarIcs({
    title: 'LOCK IN',
    year: '2027',
    revealDate: '2027-12-31',
  });
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('BEGIN:VEVENT'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20271231'));
  assert.ok(ics.includes('DTEND;VALUE=DATE:20280101'));
  assert.ok(ics.includes('Reveal my 2027 ArcBoard'));
  assert.ok(ics.includes('END:VCALENDAR'));
});
